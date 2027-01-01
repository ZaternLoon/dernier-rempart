type Fn = (...a: any[]) => void;
/** Petit bus d'évènements typé par convention de noms (« res », « hero », « upgrade », « wave »…). */
class Bus {
  private m = new Map<string, Set<Fn>>();
  on(e: string, f: Fn): () => void {
    (this.m.get(e) ?? this.m.set(e, new Set()).get(e)!).add(f);
    return () => this.off(e, f);
  }
  off(e: string, f: Fn) {
    this.m.get(e)?.delete(f);
  }
  emit(e: string, ...a: any[]) {
    [...(this.m.get(e) ?? [])].forEach((f) => f(...a));
  }
}
export const bus = new Bus();
