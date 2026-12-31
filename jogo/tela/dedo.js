// Toque: o que o mouse mostra ao passar por cima, no tablet e no celular aparece ao segurar o dedo.
// A classe `dedo` no <html> diz que o último toque na tela foi com o dedo ou a caneta; quem tem mouse e tela de toque troca de um para o outro sozinho.
import { el } from './util.js';
import * as K from './cartao.js';

const raiz = document.documentElement, SEGURA = 450, FOLGA = 10;
export const dedo = () => raiz.classList.contains('dedo');
const deDedo = e => e.pointerType ? e.pointerType !== 'mouse' : dedo();
/** Um balão com a explicação que o elemento traz em `title`. */
export function balao(texto, x, y) { K.flutua(el('p', {}, texto), x, y, true); }

/** `mostra(alvo, x, y)`: abre o que houver sobre o que está embaixo do dedo e diz se havia algo. */
export function prepara(mostra) {
  raiz.classList.toggle('dedo', matchMedia('(hover:none)').matches); let relogio = 0, de = null, segurou = false;
  const solta = () => { clearTimeout(relogio); de = null; }, veTitulo = (t, x, y) => { const a = t.closest?.('[title]'); if (a) balao(a.title, x, y); return !!a; };
  document.addEventListener('pointerdown', e => {
    raiz.classList.toggle('dedo', deDedo(e)); segurou = false; solta(); if (!deDedo(e)) return; if (!e.target.closest?.('#flutua')) K.some(); if (!e.isPrimary) return;
    const t = e.target, x = e.clientX, y = e.clientY; de = [x, y]; relogio = setTimeout(() => { de = null; segurou = !!mostra(t, x, y) || veTitulo(t, x, y); }, SEGURA);
  }, true);
  document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) raiz.classList.remove('dedo'); if (de && Math.hypot(e.clientX - de[0], e.clientY - de[1]) > FOLGA) solta(); }, true);
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, solta, true); document.addEventListener('scroll', solta, true);
  // o dedo que segurou para ver não escolhe ao soltar
  document.addEventListener('click', e => { if (!segurou) return; segurou = false; e.preventDefault(); e.stopPropagation(); }, true);
  document.addEventListener('contextmenu', e => { if (dedo() && !e.target.closest?.('input,textarea,a')) e.preventDefault(); });
  // um toque simples explica o que não é botão
  document.addEventListener('click', e => {
    if (!dedo() || !e.target.closest || e.target.closest('button,a,summary,label,input,textarea,[role=button],#mapa,#flutua')) return;
    mostra(e.target, e.clientX, e.clientY) || veTitulo(e.target, e.clientX, e.clientY);
  });
}
