// The map is large, so it is loaded only when someone asks for it. Until then a picture of it stands there.
document.documentElement.classList.add('js');
const start = (box, place) => {
  const src = new URL(box.dataset.map, location.href).href;
  let f = box.querySelector('iframe');
  if (f) { if (place && f.ready) f.contentWindow.location.replace(src + place); else f.place = place; return; }
  f = document.createElement('iframe'); f.title = box.dataset.title; f.allow = 'fullscreen'; f.place = place;
  f.onload = () => { if (f.ready) return; f.ready = true; f.focus(); if (f.place) setTimeout(() => f.contentWindow.location.replace(src + f.place), 700); };
  f.src = src; box.append(f); box.classList.add('on');
};
for (const box of document.querySelectorAll('.map')) {
  const go = box.querySelector('.go'); if (go) { go.onclick = () => start(box); box.querySelector('img').onclick = () => start(box); }
  if (box.dataset.now !== undefined) start(box);
}
const flies = [...document.querySelectorAll('.fly[data-to]')];
for (const b of flies) b.onclick = () => { for (const o of flies) o.setAttribute('aria-pressed', o === b); start(document.querySelector('.walk .map'), b.dataset.to); };
for (const b of document.querySelectorAll('.cmd button')) b.onclick = async () => {
  try { await navigator.clipboard.writeText(b.previousElementSibling.textContent); b.textContent = 'Copied'; } catch { b.textContent = 'Select it'; getSelection().selectAllChildren(b.previousElementSibling); }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
};
// The four levels: with this script one at a time, without it all of them under each other.
const levels = document.querySelector('.levels');
if (levels) {
  const tabs = [...levels.querySelectorAll('.path button')], all = [...levels.querySelectorAll('.level')];
  const show = i => { all.forEach((l, k) => { l.hidden = k !== i; }); tabs.forEach((t, k) => { t.parentNode.classList.toggle('off', k > i); t.setAttribute('aria-pressed', k === i); }); };
  tabs.forEach((t, i) => { t.onclick = () => show(i); }); show(0);
}
for (const b of document.querySelectorAll('[data-pick]')) b.onclick = () => {
  const box = document.querySelector('.map'); box.querySelector('iframe')?.remove();
  box.dataset.map = b.dataset.pick; box.dataset.title = b.textContent; for (const o of document.querySelectorAll('[data-pick]')) o.setAttribute('aria-pressed', o === b); start(box);
};
