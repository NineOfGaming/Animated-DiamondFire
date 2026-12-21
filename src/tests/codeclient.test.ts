import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CodeClientSocket } from '../df/codeclient';
import { prepareCodeClientTemplate } from '../df/templatePayload';

class FakeSocket extends EventTarget {
  static readonly OPEN = 1;
  static instances: FakeSocket[] = [];
  readyState = 0;
  binaryType = 'blob';
  readonly sent: string[] = [];
  readonly listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  constructor(readonly url: string) {
    super();
    FakeSocket.instances.push(this);
  }
  override addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void {
    if (callback) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type)!.add(callback);
    }
    super.addEventListener(type, callback, options);
  }
  override removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ): void {
    if (callback) this.listeners.get(type)?.delete(callback);
    super.removeEventListener(type, callback, options);
  }
  send = vi.fn((command: string) => {
    if (this.readyState !== FakeSocket.OPEN) throw new Error('closed');
    this.sent.push(command);
  });
  open() {
    this.readyState = FakeSocket.OPEN;
    this.dispatchEvent(new Event('open'));
  }
  message(data: unknown) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
  close = vi.fn(() => {
    this.readyState = 3;
    this.dispatchEvent(new Event('close'));
  });
  listenerCount() {
    return [...this.listeners.values()].reduce((count, listeners) => count + listeners.size, 0);
  }
}

const clients: CodeClientSocket[] = [];
function client() {
  const value = new CodeClientSocket();
  clients.push(value);
  return value;
}
beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => {
  for (const value of clients.splice(0)) value.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('CodeClient item payload (fork-compatible give command)', () => {
  it('encodes the actual template with quoted names, Unicode and the expected Bukkit payload key', () => {
    const template = {
      blocks: [{ id: 'block', block: 'func', data: 'rig.init.Model', args: { items: [] } }],
    };
    const name = 'Model "quoted" \\ 雪';
    const prepared = prepareCodeClientTemplate(
      { template, templateName: name, displayName: name, description: 'First line\nSecond "line"' },
      (value) => gzipSync(value),
    );
    expect(prepared.giveCommand.startsWith('give ')).toBe(true);
    const item = JSON.parse(prepared.giveCommand.slice(5));
    expect(item.count).toBe(1);
    expect(item.components['minecraft:custom_name'][0].text).toBe(name);
    expect(item.components['minecraft:lore']).toHaveLength(2);
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    expect(payload.name).toBe(name);
    expect(JSON.parse(gunzipSync(Buffer.from(payload.code, 'base64')).toString())).toEqual(
      template,
    );
  });
});

describe('CodeClient transport (mocked socket, controlled timers)', () => {
  it('uses localhost, reuses the connection and sends a paced batch before waiting for error responses', async () => {
    const transport = client();
    const task = transport.sendGiveCommands(['give first', 'give second', 'give third']);
    await vi.advanceTimersByTimeAsync(0);
    const socket = FakeSocket.instances[0]!;
    expect(socket.url).toBe('ws://localhost:31375');
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(socket.sent).toEqual(['give first']);
    await vi.advanceTimersByTimeAsync(100);
    expect(socket.sent).toEqual(['give first', 'give second', 'give third']);
    await vi.advanceTimersByTimeAsync(1500);
    await task;
    const next = transport.sendGiveCommands(['give fourth']);
    await vi.advanceTimersByTimeAsync(1500);
    await next;
    expect(FakeSocket.instances).toHaveLength(1);
    transport.close();
    expect(socket.listenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ['not creative mode', 'creative mode'],
    [JSON.stringify({ error: 'unauthed' }), 'permissions'],
    ['invalid nbt', 'NBT'],
    ['inventory full', 'inventory is full'],
  ])('reports the API rejection %s and stops the remaining batch', async (message, error) => {
    const transport = client();
    const task = transport.sendGiveCommands(['give first', 'give second']);
    const rejected = expect(task).rejects.toThrow(error);
    await vi.advanceTimersByTimeAsync(0);
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    socket.message(message);
    await rejected;
    await vi.advanceTimersByTimeAsync(2000);
    expect(socket.sent).toEqual(['give first']);
    expect(vi.getTimerCount()).toBe(0);
    transport.close();
    expect(socket.listenerCount()).toBe(0);
  });

  it('times out a missing API and removes every connection listener and timer', async () => {
    const task = client().connect();
    const rejected = expect(task).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(8000);
    await rejected;
    expect(FakeSocket.instances[0]!.close).toHaveBeenCalled();
    expect(FakeSocket.instances[0]!.listenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects a connection failure and allows an explicit reconnect', async () => {
    const transport = client();
    const first = transport.connect();
    const rejected = expect(first).rejects.toThrow('enable the CodeClient API');
    FakeSocket.instances[0]!.dispatchEvent(new Event('error'));
    await rejected;
    const second = transport.connect();
    FakeSocket.instances[1]!.open();
    await second;
    transport.close();
    expect(FakeSocket.instances.every((socket) => socket.listenerCount() === 0)).toBe(true);
  });

  it.each(['connect', 'opened', 'batch'] as const)(
    'closes and settles pending %s work when unloaded',
    async (stage) => {
      const transport = client();
      const task =
        stage === 'connect'
          ? transport.connect()
          : transport.sendGiveCommands(['give first', 'give second']);
      const rejected = expect(task).rejects.toThrow('cancelled');
      await vi.advanceTimersByTimeAsync(0);
      const socket = FakeSocket.instances[0]!;
      if (stage !== 'connect') socket.open();
      if (stage === 'batch') await vi.advanceTimersByTimeAsync(0);
      transport.close();
      await rejected;
      await vi.advanceTimersByTimeAsync(2000);
      expect(socket.sent.length).toBe(stage === 'batch' ? 1 : 0);
      expect(socket.listenerCount()).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('settles pending connection work even if the socket close method throws', async () => {
    const transport = client();
    const task = transport.connect();
    const rejected = expect(task).rejects.toThrow('cancelled');
    const socket = FakeSocket.instances[0]!;
    socket.close.mockImplementationOnce(() => {
      throw new Error('broken close');
    });
    expect(() => transport.close()).not.toThrow();
    await rejected;
    expect(socket.listenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('aborts a single batch between items without sending subsequent commands', async () => {
    const abort = new AbortController();
    const transport = client();
    const task = transport.sendGiveCommands(['give first', 'give second'], abort.signal);
    const rejected = expect(task).rejects.toThrow('cancelled');
    await vi.advanceTimersByTimeAsync(0);
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    abort.abort();
    await rejected;
    await vi.advanceTimersByTimeAsync(2000);
    expect(socket.sent).toEqual(['give first']);
    transport.close();
    expect(socket.listenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reports disconnection during delivery and does not send the rest of the batch', async () => {
    const transport = client();
    const task = transport.sendGiveCommands(['give first', 'give second']);
    const rejected = expect(task).rejects.toThrow('disconnected');
    await vi.advanceTimersByTimeAsync(0);
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    socket.close();
    await rejected;
    await vi.advanceTimersByTimeAsync(2000);
    expect(socket.sent).toEqual(['give first']);
    expect(socket.listenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('serializes batches and lets a later batch run after an earlier rejection', async () => {
    const transport = client();
    const first = transport.sendGiveCommands(['give first']);
    const rejected = expect(first).rejects.toThrow('NBT');
    const second = transport.sendGiveCommands(['give second']);
    await vi.advanceTimersByTimeAsync(0);
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    socket.message('invalid nbt');
    await rejected;
    await vi.advanceTimersByTimeAsync(1500);
    await second;
    expect(socket.sent).toEqual(['give first', 'give second']);
  });
});
