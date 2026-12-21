type RGBColor = `#${string}`;
export type ColorSampler = (index: number, length: number) => RGBColor;

// Behaviour reference: https://docs.papermc.io/adventure/minimessage/format/#gradient
// MiniMessage's named pride palettes, expressed as RGB colour stops.
const PRIDE_PALETTES: Readonly<Record<string, string>> = {
  pride: 'e50000 ff8d00 ffee00 028121 004cff 770088',
  progress: 'ffffff ffafc7 73d7ee 613915 000000 e50000 ff8d00 ffee00 028121 004cff 770088',
  trans: '5bcffb f5abb9 ffffff f5abb9 5bcffb',
  bi: 'd60270 9b4f96 0038a8',
  pan: 'ff1c8d ffd700 1ab3ff',
  nb: 'fcf431 fcfcfc 9d59d2 282828',
  lesbian: 'd62800 ff9b56 ffffff d462a6 a40062',
  ace: '000000 a4a4a4 ffffff 810081',
  agender: '000000 bababa ffffff baf484 ffffff bababa 000000',
  demisexual: '000000 ffffff 6e0071 d3d3d3',
  genderqueer: 'b57fdd ffffff 49821e',
  genderfluid: 'fe76a2 ffffff bf12d7 000000 303cbe',
  intersex: 'ffd800 7902aa ffd800',
  aro: '3ba740 a8d47a ffffff ababab 000000',
  baker: 'cd66ff ff6599 fe0000 fe9900 ffff01 009900 0099cb 350099 990099',
  philly: '000000 784f17 fe0000 fd8c00 ffe500 119f0b 0644b3 c22edc',
  queer: '000000 9ad9ea 00a3e8 b5e51d ffffff ffc90d fc6667 feaec9 000000',
  gay: '078e70 26ceaa 98e8c1 ffffff 7bade2 5049cb 3d1a78',
  bigender: 'c479a0 eca6cb d5c7e8 ffffff d5c7e8 9ac7e8 6c83cf',
  demigender: '7f7f7f c3c3c3 fbff74 ffffff fbff74 c3c3c3 7f7f7f',
};

function readPhase(value: string): number | undefined {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return;
  const phase = Number(value);
  if (Number.isFinite(phase) && Math.abs(phase) <= 1) return phase;
}

function mixColors(first: string, second: string, amount: number): RGBColor {
  const fraction = Math.max(0, Math.min(1, Math.fround(amount)));
  let hex = '';
  for (const offset of [1, 3, 5]) {
    const from = parseInt(first.slice(offset, offset + 2), 16);
    const to = parseInt(second.slice(offset, offset + 2), 16);
    const channel = Math.round(Math.fround(from + Math.fround(fraction * (to - from))));
    hex += channel.toString(16).padStart(2, '0');
  }
  return `#${hex}`;
}

function paletteSampler(stops: readonly string[], phase: number, transition = false): ColorSampler {
  const colors = phase < 0 ? [...stops].reverse() : stops;
  const shift = (phase < 0 ? phase + 1 : phase) * (colors.length - 1);
  return (index, length) => {
    const position =
      shift + (transition || length <= 1 ? 0 : (index * (colors.length - 1)) / (length - 1));
    const lower = Math.floor(position);
    return mixColors(
      colors[lower % colors.length]!,
      colors[Math.ceil(position) % colors.length]!,
      Math.fround(position) - lower,
    );
  };
}

function rainbowSampler(argument = ''): ColorSampler | undefined {
  const reversed = argument.startsWith('!');
  const value = reversed ? argument.slice(1) : argument;
  if (value && !/^[+-]?\d+$/.test(value)) return;
  const phase = value ? Number(value) : 0;
  if (!Number.isInteger(phase) || phase < -2147483648 || phase > 2147483647) return;
  return (index, length) => {
    const position = (reversed ? length - 1 - index : index) / Math.max(1, length) + phase / 10;
    const hue = ((position % 1) + 1) % 1;
    const sector = hue * 6;
    const channel = (offset: number) => {
      const distance = (sector + offset) % 6;
      return Math.round(255 * (1 - Math.max(0, Math.min(distance, 4 - distance, 1))))
        .toString(16)
        .padStart(2, '0');
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`;
  };
}

/** Preview static colour arguments; DF expressions remain intact for runtime evaluation. */
export function readProceduralColor(
  name: string,
  args: readonly string[],
  resolveColor: (value: string) => string | undefined,
): ColorSampler | undefined {
  if (name === 'rainbow') return rainbowSampler(args[0]);
  if (name === 'pride') {
    const argument = args[0]?.toLowerCase() ?? 'pride';
    const flag = Object.hasOwn(PRIDE_PALETTES, argument) ? PRIDE_PALETTES[argument] : undefined;
    const phase = flag || !argument ? 0 : readPhase(argument);
    if (phase === undefined) return;
    return paletteSampler(
      (flag ?? PRIDE_PALETTES.pride!).split(' ').map((hex) => '#' + hex),
      phase,
    );
  }
  const colors: string[] = [];
  let phase = 0;
  for (const [index, argument] of args.entries()) {
    const color = resolveColor(argument);
    if (color) colors.push(color);
    else {
      const parsed = index === args.length - 1 ? readPhase(argument) : undefined;
      if (parsed === undefined) return;
      phase = parsed;
    }
  }
  if (colors.length === 1 || (name === 'transition' && args.length && colors.length === 0)) return;
  return paletteSampler(
    colors.length ? colors : ['#ffffff', '#000000'],
    phase,
    name === 'transition',
  );
}
