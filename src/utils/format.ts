export const SUF = ['', 'K', 'M', 'Md', 'B', 'Bd', 'T', 'Td', 'Qa', 'Qi'];

let whole = false;
/**
 * Évalue un texte en écrivant ses nombres en entier : « 35,4K or » devient « 35 412 or ».
 * Le même texte sert ainsi à l'affichage court et à l'infobulle, qui ne peuvent pas se contredire.
 */
export function full<T>(f: () => T): T {
  const o = whole;
  whole = true;
  try {
    return f();
  } finally {
    whole = o;
  }
}
/** Arrondi à `d` décimales, sans zéros inutiles. */
const trim = (v: number, d: number) => String(+v.toFixed(d)).replace('.', ',');
/** Arrondi par défaut, comme l'affichage court : 95,97 s'écrit « 95 » ici et « 95,9 » en entier. Chiffres groupés par trois ; au-delà de 10^33 le nombre ne tiendrait plus à l'écran, il reste en puissances de dix. */
const digits = (n: number) =>
  n < 10
    ? trim(n, 2)
    : n < 1000
      ? trim(Math.floor(n * 10 + 1e-6) / 10, 1)
      : n < 1e33
        ? String(BigInt(Math.floor(n + 1e-6))).replace(/\B(?=(\d{3})+$)/g, '\u00a0')
        : '';

/** 1234 -> « 1,23K » ; notation courte à la française, puis puissances de dix au-delà de « Qi ». */
export function num(n: number): string {
  if (Number.isNaN(n)) return '0';
  if (!isFinite(n)) return '∞';
  const neg = n < 0 ? '-' : '';
  n = Math.abs(n);
  const long = whole && digits(n);
  if (long) return neg + long;
  if (n < 1000) return neg + (n < 10 && n % 1 > 0.049 ? n.toFixed(1).replace('.', ',') : String(Math.floor(n + 1e-6)));
  // trois chiffres significatifs ; l'arrondi peut faire passer au palier suivant (999 999 -> 1,00M)
  let e = Math.floor(Math.log10(n) / 3);
  let t = (n / Math.pow(1000, e)).toPrecision(3);
  if (+t >= 1000) t = (n / Math.pow(1000, ++e)).toPrecision(3);
  if (e >= SUF.length) return neg + n.toExponential(2).replace('.', ',').replace('+', '');
  return neg + t.replace('.', ',') + SUF[e];
}
/** Nombre à `d` décimales ; écrit en entier, il en gagne jusqu'à deux, sans dépasser trois. */
export const dec = (v: number, d: number) =>
  whole ? (v < 1000 ? trim(v, Math.min(3, d + 2)) : digits(v)) : v.toFixed(d).replace('.', ',');
export const pct = (v: number, d = 0) => `${dec(v * 100, d)} %`;
export function time(s: number): string {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    q = s % 60,
    two = (v: number) => String(v).padStart(2, '0');
  if (h && whole) return `${h} h ${two(m)} min ${two(q)} s`;
  return h ? `${h} h ${two(m)}` : m ? `${m} min ${two(q)}` : `${q} s`;
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
