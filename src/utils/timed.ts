/**
 * Effets minutés d'un même genre (accélération, ralentissement, brûlure) : le plus fort s'applique, le suivant prend le relais quand il s'éteint.
 * `by` : l'auteur de l'effet, si ses bonus comptent.
 */
export class Timed<T = undefined> {
  private l: { t: number; k: number; by?: T }[] = [];
  add(t: number, k: number, by?: T) {
    if (this.l.some((q) => q.k >= k && q.t >= t)) return;
    this.l = this.l.filter((q) => q.k > k || q.t > t);
    this.l.push({ t, k, by });
  }
  tick(dt: number) {
    if (!this.l.length) return;
    for (const q of this.l) q.t -= dt;
    if (this.l.some((q) => q.t <= 0)) this.l = this.l.filter((q) => q.t > 0);
  }
  clear() {
    this.l = [];
  }
  /** l'effet en cours : le plus fort */
  get top() {
    let m: { t: number; k: number; by?: T } | undefined;
    for (const q of this.l) if (!m || q.k > m.k) m = q;
    return m;
  }
  /** sa force ; 0 quand il n'y en a pas */
  get k() {
    return this.top?.k ?? 0;
  }
  /** secondes restantes, tous effets confondus */
  get t() {
    let m = 0;
    for (const q of this.l) if (q.t > m) m = q.t;
    return m;
  }
}
