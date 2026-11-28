/** WCAG contrast of CSS oklch() colours, via OKLab → linear sRGB (gamut-clipped). */
export function parseOklch(v: string): [number, number, number] | null {
  const m = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/.exec(v);
  if (!m) return null;
  return [Number(m[1]) / (m[2] ? 100 : 1), Number(m[3]), Number(m[4])];
}

export function luminance([L, C, h]: [number, number, number]): number {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  const r = clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

export function contrast(fg: string, bg: string): number {
  const a = parseOklch(fg);
  const b = parseOklch(bg);
  if (!a || !b) throw new Error(`not an oklch colour: ${fg} / ${bg}`);
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every `--name: value` declaration inside the first rule block matching `selector`. */
export function tokens(css: string, selector: RegExp): Record<string, string> {
  const m = selector.exec(css);
  if (!m) return {};
  const start = css.indexOf('{', m.index + m[0].length - 1) + 1;
  let depth = 1;
  let i = start;
  while (depth > 0 && i < css.length) {
    if (css[i] === '{') depth++;
    if (css[i] === '}') depth--;
    i++;
  }
  const out: Record<string, string> = {};
  for (const d of css.slice(start, i - 1).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]!] = d[2]!.trim();
  return out;
}
