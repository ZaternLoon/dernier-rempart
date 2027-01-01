const SUF = ['', 'K', 'M', 'Md', 'B', 'Bd', 'T', 'Td', 'Qa', 'Qi'];

/** 1234 -> « 1,23K » ; notation courte à la française, puis puissances de dix au-delà de « Qi ». */
export function num(n: number): string {
  if (Number.isNaN(n)) return '0';
  if (!isFinite(n)) return '∞';
  const neg = n < 0 ? '-' : '';
  n = Math.abs(n);
  if (n < 1000) return neg + (n < 10 && n % 1 > 0.049 ? n.toFixed(1).replace('.', ',') : String(Math.floor(n + 1e-6)));
  // trois chiffres significatifs ; l'arrondi peut faire passer au palier suivant (999 999 -> 1,00M)
  let e = Math.floor(Math.log10(n) / 3);
  let t = (n / Math.pow(1000, e)).toPrecision(3);
  if (+t >= 1000) t = (n / Math.pow(1000, ++e)).toPrecision(3);
  if (e >= SUF.length) return neg + n.toExponential(2).replace('.', ',').replace('+', '');
  return neg + t.replace('.', ',') + SUF[e];
}
export const pct = (v: number, d = 0) => `${(v * 100).toFixed(d).replace('.', ',')} %`;
export function time(s: number): string {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    q = s % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(q).padStart(2, '0')}` : `${q} s`;
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
