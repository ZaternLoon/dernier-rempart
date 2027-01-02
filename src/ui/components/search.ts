import { bare, search } from '../../guide';

/** Recherche du guide. Un champ HTML est nécessaire : le clavier du téléphone ne s'ouvre que sur lui. */
const CSS = `
#cherche { position: fixed; inset: 0; z-index: 10; display: grid; justify-items: center; align-items: start; background: #0d0716cc; touch-action: auto; padding: max(10px, env(safe-area-inset-top)) 14px 10px; box-sizing: border-box; }
#cherche form { width: min(640px, 100%); max-height: calc(100vh - 20px); max-height: calc(100dvh - 20px); display: flex; flex-direction: column; box-sizing: border-box; padding: 14px 16px; border: 3px solid #f0b63a; border-radius: 16px; background: linear-gradient(#2a2766, #1c1a44); box-shadow: 0 0 0 4px #150c1c, 0 18px 50px #000a; color: #fff3cf; font: 18px/1.3 'Lilita One', sans-serif; }
#cherche .barre { display: flex; gap: 10px; }
#cherche input { flex: 1; min-width: 0; box-sizing: border-box; border: 2px solid #150c1c; border-radius: 10px; padding: 9px 12px; background: #120d22; color: #fff3cf; font: inherit; user-select: text; -webkit-user-select: text; appearance: none; }
#cherche input::placeholder { color: #a294b8; }
#cherche input:focus { outline: 2px solid #f0b63a; }
#cherche .barre button { font: inherit; color: #fff; text-shadow: 0 2px 0 #150c1c; border: 2px solid #150c1c; border-radius: 12px; padding: 6px 16px; cursor: pointer; background: linear-gradient(#7c8796, #4c5564); }
#cherche ul { list-style: none; margin: 10px 0 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
#cherche li button { display: block; width: 100%; text-align: left; font: inherit; color: #fff3cf; background: #120d22; border: 2px solid #150c1c; border-radius: 10px; padding: 8px 12px; margin-bottom: 6px; cursor: pointer; }
#cherche li button:hover, #cherche li button.ici { border-color: #f0b63a; background: #2f2a5e; }
#cherche small { display: block; color: #c9bcd8; font-size: 14px; }
#cherche p { margin: 12px 2px 2px; color: #c9bcd8; font-size: 16px; }
#cherche button:focus-visible { outline: 2px solid #fff3cf; outline-offset: 1px; }`;

/** La recherche est-elle ouverte ? */
export const searching = () => !!document.getElementById('cherche');
export const closeSearch = () => document.getElementById('cherche')?.remove();

/** Mots proposés tant que rien n'est écrit. */
const IDEAS = ['mana', 'fusion', 'étoiles', 'boss', 'synergie', 'coffres', 'armure', 'absence'];

export function searchBox(text: string, pick: (id: string, at?: string) => void, typed: (t: string) => void) {
  closeSearch();
  const el = document.createElement('div');
  el.id = 'cherche';
  el.innerHTML = `<style>${CSS}</style><form role="search"><div class="barre"><input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" aria-label="Chercher dans le guide" placeholder="Un héros, un ennemi, un mot…"><button type="button">Fermer</button></div><p></p><ul></ul></form>`;
  const input = el.querySelector('input')!,
    list = el.querySelector('ul')!,
    said = el.querySelector('p')!,
    close = () => el.remove();
  let at = -1;
  const mark = (i: number) => {
    const l = [...list.querySelectorAll('button')];
    at = Math.max(-1, Math.min(l.length - 1, i));
    l.forEach((b, j) => b.classList.toggle('ici', j === at));
    l[at]?.scrollIntoView({ block: 'nearest' });
  };
  const line = (name: string, sub: string, f: () => void) => {
    const li = document.createElement('li'),
      b = document.createElement('button'),
      q = document.createElement('small');
    b.type = 'button';
    b.append(name);
    if (sub) {
      q.textContent = sub;
      b.append(q);
    }
    b.onclick = f;
    li.append(b);
    list.append(li);
  };
  const draw = () => {
    const t = input.value;
    typed(t);
    list.replaceChildren();
    list.scrollTop = 0;
    at = -1;
    if (!t.trim()) {
      said.textContent = 'Essayez par exemple :';
      for (const k of IDEAS)
        line(k, '', () => {
          input.value = k;
          draw();
        });
      return;
    }
    const l = search(t);
    said.textContent = l.length
      ? `${l.length} page${l.length > 1 ? 's' : ''} trouvée${l.length > 1 ? 's' : ''}`
      : 'Aucune page trouvée. Essayez un mot plus court, ou le nom d’un héros ou d’un ennemi.';
    for (const h of l)
      line(
        h.at ? `${h.page.name} : ${h.at.t}` : h.page.name,
        [h.section?.name, h.page.sub && bare(h.page.sub)].filter(Boolean).join('. '),
        () => {
          close();
          pick(h.page.id, h.at?.id);
        },
      );
  };
  // le clavier et le doigt ne doivent pas traverser jusqu'au jeu
  for (const k of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel'])
    el.addEventListener(k, (e) => {
      e.stopPropagation();
      if (k !== 'keydown') return;
      const c = (e as KeyboardEvent).key;
      if (c === 'Escape') close();
      if (c === 'ArrowDown' || c === 'ArrowUp') {
        e.preventDefault();
        mark(at + (c === 'ArrowDown' ? 1 : -1));
      }
    });
  el.addEventListener('click', (e) => e.target === el && close());
  (el.querySelector('.barre button') as HTMLButtonElement).onclick = close;
  input.oninput = draw;
  // Entrée ouvre la page choisie ; au doigt, elle referme d'abord le clavier, qui cache les résultats
  el.querySelector('form')!.onsubmit = (e) => {
    e.preventDefault();
    const l = list.querySelectorAll('button');
    if (at < 0 && matchMedia('(pointer: coarse)').matches) input.blur();
    else if (input.value.trim()) l[Math.max(0, at)]?.click();
  };
  document.body.append(el);
  input.value = text;
  draw();
  input.focus();
  input.select();
}
