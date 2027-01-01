/** Effets minutés d'un même genre (accélération, ralentissement) : le plus fort s'applique, le suivant prend le relais quand il s'éteint. */
export class Timed {
  private l: { t: number; k: number }[] = [];
  add(t: number, k: number) {
    if (this.l.some((q) => q.k >= k && q.t >= t)) return;
    this.l = this.l.filter((q) => q.k > k || q.t > t);
    this.l.push({ t, k });
  }
  tick(dt: number) {
    if (!this.l.length) return;
    for (const q of this.l) q.t -= dt;
    if (this.l.some((q) => q.t <= 0)) this.l = this.l.filter((q) => q.t > 0);
  }
  clear() {
    this.l = [];
  }
  /** force de l'effet en cours ; 0 quand il n'y en a pas */
  get k() {
    let m = 0;
    for (const q of this.l) if (q.k > m) m = q.k;
    return m;
  }
  /** secondes restantes, tous effets confondus */
  get t() {
    let m = 0;
    for (const q of this.l) if (q.t > m) m = q.t;
    return m;
  }
}
