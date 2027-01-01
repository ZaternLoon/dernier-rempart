/** Fenêtre de texte pour copier ou coller un code de sauvegarde. Un champ HTML est nécessaire : le clavier du téléphone ne s'ouvre que sur lui. */
const CSS = `
#code { position: fixed; inset: 0; z-index: 10; display: grid; place-items: center; background: #0d0716cc; touch-action: auto; padding: 16px; box-sizing: border-box; }
#code form { width: min(560px, 100%); box-sizing: border-box; padding: 22px 24px; border: 3px solid #f0b63a; border-radius: 16px; background: linear-gradient(#2a2766, #1c1a44); box-shadow: 0 0 0 4px #150c1c, 0 18px 50px #000a; color: #fff3cf; font: 19px/1.35 'Lilita One', sans-serif; }
#code label { display: block; margin-bottom: 12px; }
#code textarea { width: 100%; height: 104px; box-sizing: border-box; resize: none; border: 2px solid #150c1c; border-radius: 10px; padding: 10px; background: #120d22; color: #c9bcd8; font: 14px/1.4 monospace; user-select: text; -webkit-user-select: text; }
#code textarea:focus { outline: 2px solid #f0b63a; }
#code div { display: flex; gap: 12px; justify-content: flex-end; margin-top: 14px; }
#code button { font: inherit; color: #fff; text-shadow: 0 2px 0 #150c1c; border: 2px solid #150c1c; border-radius: 12px; padding: 9px 22px; cursor: pointer; background: linear-gradient(#7c8796, #4c5564); }
#code button[type='submit'] { background: linear-gradient(#7fd045, #3c9a2a); }
#code button:focus-visible { outline: 2px solid #fff3cf; outline-offset: 2px; }`;

export function codeBox(text: string, action: string, value: string, done?: (v: string) => void) {
  const el = document.createElement('div');
  el.id = 'code';
  el.innerHTML = `<style>${CSS}</style><form><label for="code-t">${text}</label><textarea id="code-t" spellcheck="false" autocomplete="off"></textarea><div><button type="button">Fermer</button>${action ? `<button type="submit">${action}</button>` : ''}</div></form>`;
  const t = el.querySelector('textarea')!;
  const close = () => el.remove();
  t.value = value;
  t.readOnly = !done;
  // le clavier et le doigt ne doivent pas traverser jusqu'au jeu
  for (const k of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel'])
    el.addEventListener(k, (e) => {
      e.stopPropagation();
      if ((e as KeyboardEvent).key === 'Escape') close();
    });
  el.querySelector('button')!.onclick = close;
  el.querySelector('form')!.onsubmit = (e) => {
    e.preventDefault();
    const v = t.value.trim();
    close();
    if (v) done?.(v);
  };
  document.body.append(el);
  t.focus();
  t.select();
}
