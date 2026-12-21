// Transport adapted from animated-java-df/src/systems/df/codeclient.ts (AGPL-3.0-or-later).
import { localize } from '../lang';
const CODECLIENT_API_URL = 'ws://localhost:31375';

export interface CodeClientTransport {
  connect(signal?: AbortSignal): Promise<void>;
  sendGiveCommands(commands: readonly string[], signal?: AbortSignal): Promise<void>;
}

interface SocketOptions {
  url?: string;
  connectTimeoutMs?: number;
  postSendResponseWindowMs?: number;
  interGiveCommandDelayMs?: number;
}

class CodeClientError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'CodeClientError';
  }
}

function cancelled(): CodeClientError {
  return new CodeClientError(
    localize('error.df.codeclient.codeclient_export_cancelled_because_the_addon_unloaded'),
  );
}

function withAbort<T>(task: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return task;
  return new Promise((resolve, reject) => {
    const abort = () => {
      signal.removeEventListener('abort', abort);
      reject(cancelled());
    };
    signal.addEventListener('abort', abort, { once: true });
    task.then(
      (value) => {
        signal.removeEventListener('abort', abort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
    );
    if (signal.aborted) abort();
  });
}

function collectStrings(value: unknown, output: string[]): void {
  if (typeof value === 'string') output.push(value);
  else if (value && typeof value === 'object')
    for (const child of Object.values(value)) collectStrings(child, output);
}

async function messageTexts(data: unknown): Promise<string[]> {
  let raw: string;
  if (typeof data === 'string') raw = data;
  else if (data instanceof Blob) raw = await data.text();
  else if (data instanceof ArrayBuffer || ArrayBuffer.isView(data))
    raw = new TextDecoder().decode(data);
  else return [];
  const messages = [raw];
  try {
    collectStrings(JSON.parse(raw), messages);
  } catch {
    /* Plain text is a normal API response. */
  }
  return messages;
}

function responseError(messages: string[]): CodeClientError | undefined {
  for (const message of messages) {
    const normalized = message.trim().toLowerCase();
    if (
      normalized.includes('creative mode') &&
      (normalized.includes('not ') || normalized.includes('must be'))
    ) {
      return new CodeClientError(
        localize(
          'error.df.codeclient.codeclient_rejected_the_export_because_you_are_not_in_creative',
        ),
      );
    }
    if (normalized.includes('unauthed'))
      return new CodeClientError(
        localize(
          'error.df.codeclient.codeclient_rejected_the_export_due_to_missing_api_permissions_unauthed',
        ),
      );
    if (normalized.includes('invalid nbt'))
      return new CodeClientError(
        localize(
          'error.df.codeclient.codeclient_rejected_the_template_item_because_its_nbt_data_is',
        ),
      );
    if (normalized.includes('inventory full'))
      return new CodeClientError(
        localize(
          'error.df.codeclient.codeclient_could_not_deliver_the_template_because_your_inventory_is',
        ),
      );
  }
  return undefined;
}

export class CodeClientSocket implements CodeClientTransport {
  private socket: WebSocket | undefined;
  private connecting: Promise<WebSocket> | undefined;
  private sendQueue: Promise<void> = Promise.resolve();
  private readonly lifetime = new AbortController();
  private releaseSocket: (() => void) | undefined;
  private readonly options: Required<SocketOptions>;

  constructor(options: SocketOptions = {}) {
    this.options = {
      url: CODECLIENT_API_URL,
      connectTimeoutMs: 8000,
      postSendResponseWindowMs: 1500,
      interGiveCommandDelayMs: 50,
      ...options,
    };
  }

  async connect(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted || this.lifetime.signal.aborted) throw cancelled();
    await withAbort(this.getSocket(), signal);
    if (signal?.aborted || this.lifetime.signal.aborted) throw cancelled();
  }

  sendGiveCommands(commands: readonly string[], signal?: AbortSignal): Promise<void> {
    const batch = [...commands];
    const queued = this.sendQueue
      .catch(() => undefined)
      .then(() => this.sendImmediately(batch, signal));
    this.sendQueue = queued.catch(() => undefined);
    return queued;
  }

  private async sendImmediately(commands: string[], signal?: AbortSignal): Promise<void> {
    if (!commands.length) return;
    await this.connect(signal);
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN)
      throw new CodeClientError(
        localize('error.df.codeclient.codeclient_disconnected_before_template_delivery'),
      );
    await new Promise<void>((resolve, reject) => {
      let active = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const parseTasks: Promise<void>[] = [];
      const cleanup = () => {
        active = false;
        if (timer !== undefined) clearTimeout(timer);
        socket.removeEventListener('message', onMessage);
        socket.removeEventListener('close', onClose);
        socket.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
        this.lifetime.signal.removeEventListener('abort', onAbort);
      };
      const fail = (error: unknown) => {
        if (active) {
          cleanup();
          reject(error);
        }
      };
      const onClose = () =>
        fail(
          new CodeClientError(
            localize(
              'error.df.codeclient.codeclient_disconnected_during_export_some_template_items_may_already_have',
            ),
          ),
        );
      const onError = () =>
        fail(
          new CodeClientError(
            localize(
              'error.df.codeclient.codeclient_connection_failed_during_export_some_template_items_may_already',
            ),
          ),
        );
      const onAbort = () => fail(cancelled());
      const onMessage = (event: MessageEvent) => {
        parseTasks.push(
          messageTexts(event.data)
            .then((messages) => {
              const error = responseError(messages);
              if (error) fail(error);
            })
            .catch(fail),
        );
      };
      const sendNext = (index: number) => {
        if (!active) return;
        try {
          socket.send(commands[index]!);
        } catch (cause) {
          fail(
            new CodeClientError(
              localize('error.df.codeclient.failed_to_send_a_template_to_codeclient'),
              { cause },
            ),
          );
          return;
        }
        if (!active) return;
        if (index + 1 < commands.length)
          timer = setTimeout(() => sendNext(index + 1), this.options.interGiveCommandDelayMs);
        else
          timer = setTimeout(() => {
            void Promise.allSettled(parseTasks).then(() => {
              if (active) {
                cleanup();
                resolve();
              }
            });
          }, this.options.postSendResponseWindowMs);
      };
      socket.addEventListener('message', onMessage);
      socket.addEventListener('close', onClose);
      socket.addEventListener('error', onError);
      signal?.addEventListener('abort', onAbort, { once: true });
      this.lifetime.signal.addEventListener('abort', onAbort, { once: true });
      if (signal?.aborted || this.lifetime.signal.aborted) onAbort();
      else sendNext(0);
    });
  }

  private getSocket(): Promise<WebSocket> {
    if (this.lifetime.signal.aborted) return Promise.reject(cancelled());
    if (this.socket?.readyState === WebSocket.OPEN) return Promise.resolve(this.socket);
    if (this.connecting) return this.connecting;
    this.connecting = new Promise<WebSocket>((resolve, reject) => {
      const socket = new WebSocket(this.options.url);
      socket.binaryType = 'arraybuffer';
      let timer: ReturnType<typeof setTimeout> | undefined;
      const cleanup = () => {
        if (timer !== undefined) clearTimeout(timer);
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('error', onError);
        socket.removeEventListener('close', onClose);
        this.lifetime.signal.removeEventListener('abort', onAbort);
      };
      const fail = (error: Error) => {
        cleanup();
        try {
          socket.close();
        } catch {
          /* A broken socket must not prevent settling the connection attempt. */
        }
        reject(error);
      };
      const onOpen = () => {
        cleanup();
        this.socket = socket;
        const disconnected = () => {
          socket.removeEventListener('close', disconnected);
          if (this.socket === socket) {
            this.socket = undefined;
            this.releaseSocket = undefined;
          }
        };
        socket.addEventListener('close', disconnected);
        this.releaseSocket = () => {
          socket.removeEventListener('close', disconnected);
          try {
            socket.close();
          } catch {
            /* Disposal still releases the addon's references and listeners. */
          }
        };
        resolve(socket);
      };
      const onError = () =>
        fail(
          new CodeClientError(
            localize(
              'error.df.codeclient.could_not_connect_to_codeclient_start_minecraft_and_enable_the',
            ),
          ),
        );
      const onClose = () =>
        fail(
          new CodeClientError(
            localize(
              'error.df.codeclient.codeclient_closed_the_connection_before_export_could_start',
            ),
          ),
        );
      const onAbort = () => fail(cancelled());
      socket.addEventListener('open', onOpen);
      socket.addEventListener('error', onError);
      socket.addEventListener('close', onClose);
      this.lifetime.signal.addEventListener('abort', onAbort, { once: true });
      timer = setTimeout(
        () =>
          fail(
            new CodeClientError(
              localize(
                'error.df.codeclient.codeclient_connection_timed_out_start_minecraft_and_enable_the_codeclient',
              ),
            ),
          ),
        this.options.connectTimeoutMs,
      );
    }).finally(() => {
      this.connecting = undefined;
    });
    return this.connecting;
  }

  close(): void {
    this.lifetime.abort();
    this.releaseSocket?.();
    this.releaseSocket = undefined;
    this.socket = undefined;
  }
}
