/** Message plein écran en HTML : sert quand le jeu lui-même ne peut rien afficher (chargement impossible, WebGL absent…). */
export function notice(text: string, action?: string, done?: () => void) {
  document.getElementById('message')?.remove();
  const el = document.createElement('div');
  el.id = 'message';
  el.setAttribute('role', 'alertdialog');
  const p = document.createElement('p');
  p.textContent = text;
  el.append(p);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action;
    b.onclick = () => {
      el.remove();
      done?.();
    };
    el.append(b);
  }
  document.body.append(el);
  el.querySelector('button')?.focus();
}
