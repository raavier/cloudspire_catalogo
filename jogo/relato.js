// Relatar, sugerir ou elogiar: grava em cs_relatos/<id> a mensagem e, se houver, a partida até aquele ponto.
// Com a configuração e as respostas, ferramentas/relatos.mjs refaz a partida; a `marca` confere se ficou igual.
/* global Conta, S */
import { $, el, poe } from './tela/util.js';
const COL = 'cs_relatos', VISTAS = () => 'cs_respostas:' + S.login;
export const ERROS = []; // os últimos erros do app neste aparelho
export function anotaErro(e) { ERROS.push({ ts: Date.now(), erro: String(e?.stack ?? e?.message ?? e).slice(0, 1500) }); if (ERROS.length > 5) ERROS.shift(); }
globalThis.addEventListener?.('error', e => anotaErro(e.error ?? e.message)); globalThis.addEventListener?.('unhandledrejection', e => anotaErro(e.reason));
const tenta = f => { try { return f(); } catch (e) { return `erro: ${e.message}`; } };
/** O que dá para comparar entre duas montagens da mesma partida. */
export const marca = P => tenta(() => ({ wave: P.wave, fase: P.fase, vez: P.vez, source: P.source, gates: [P.gates.eu.vida, P.gates.ia.vida], unidades: P.unidades.map(u => [u.peca, u.lado, u.dono, u.h, u.vida, u.melhorias.length]), spires: P.spires.map(s => [s.peca, s.lado, s.h, s.melhorias.length]), opcoes: P.pedido?.opcoes.length ?? 0, fim: !!P.fim }));
export function retrato(d, P, aparelho = {}) {
  return { partida: d?.id ?? '', cenario: d?.cenario ?? '', config: d?.config ?? null, respostas: [...(P?.respostas ?? d?.respostas ?? [])], ...(P ? { marca: marca(P), pedido: tenta(() => P.pedido && { texto: P.pedido.texto, opcoes: P.pedido.opcoes.slice(0, 60).map(o => o.texto) }), log: tenta(() => P.log.slice(-60).map(n => n.t)) } : {}), erros: [...ERROS], aparelho };
}
const TIPOS = {
  bug: ['Problema', 'O que aconteceu, e o que você esperava?', 'Exemplo: o inimigo devia ter atacado e não atacou.'],
  melhoria: ['Sugestão', 'O que deixaria o jogo melhor para você?', 'Exemplo: queria ver a ficha antes de escolher.'],
  elogio: ['Elogio', 'Conte do que você gostou.', ''],
};
const NOMES = { bug: { novo: 'Recebido', vendo: 'Em análise', corrigido: 'Corrigido', fechado: 'Não era um erro' }, melhoria: { novo: 'Recebida', vendo: 'Em análise', corrigido: 'Feita', fechado: 'Fica para depois' }, elogio: { novo: 'Enviado', vendo: 'Lido', corrigido: 'Lido', fechado: 'Lido' } };
const tipoDe = x => TIPOS[x.tipo] ? x.tipo : 'bug';
const mensagem = x => el('div', { class: 'relato' }, el('b', {}, `${TIPOS[tipoDe(x)][0]} · ${NOMES[tipoDe(x)][x.estado] || x.estado}`), el('small', {}, `${x.autor === S.login ? '' : x.autor + ' · '}${new Date(x.criado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`), el('p', {}, x.texto), x.resposta && el('p', { class: 'resposta' }, x.resposta));
/** Os meus ou, para quem administra, os de todos. */
const mensagens = async () => (await (Conta.admin() ? Conta.colecao(COL) : Conta.consulta(COL, 'autor', S.login))).sort((a, b) => b.criado - a.criado);
const respondidas = l => l.filter(x => x.resposta && x.autor === S.login).length;
/** Quantas respostas chegaram desde a última vez que a janela foi aberta. */
export async function novas() { try { return Math.max(0, respondidas(await Conta.consulta(COL, 'autor', S.login)) - (+localStorage.getItem(VISTAS()) || 0)); } catch { return 0; } }

let rascunho = null; // se a janela fechar, o texto não se perde
/** `r` = o retrato da partida, ou null fora dela; aí aparecem embaixo as mensagens já enviadas. */
export function janela(r, versao, nota = '') {
  const f = rascunho ??= { tipo: 'bug', texto: '' }, d = $('#dlg'), id = [...crypto.getRandomValues(new Uint8Array(6))].map(x => (x % 36).toString(36)).join('') + Date.now().toString(36);
  const m = el('p', { class: nota ? 'certa' : 'errada', role: 'status' }, nota), t = el('textarea', { id: 'rTexto', rows: 5, maxlength: 2000, oninput: () => { f.texto = t.value; m.textContent = ''; } }), nome = el('label', { for: 'rTexto' }), junto = el('p', { class: 'peq' }), b = el('button', { class: 'pri op', id: 'rEnvia', onclick: manda }, 'Enviar'); t.value = f.texto;
  const tipos = Object.entries(TIPOS).map(([k, [n]]) => el('button', { 'data-tipo': k, onclick: () => { f.tipo = k; m.textContent = ''; pinta(); } }, n));
  function pinta() {
    const [, pergunta, exemplo] = TIPOS[f.tipo]; nome.textContent = pergunta; t.placeholder = exemplo; for (const x of tipos) x.setAttribute('aria-pressed', String(x.dataset.tipo === f.tipo));
    junto.textContent = f.tipo === 'elogio' ? 'Só quem cuida do jogo lê.' : r ? 'Vai junto a sua partida até este ponto, os últimos erros do app e o modelo do navegador. Só quem cuida do jogo vê.' : 'Só quem cuida do jogo lê. Se o problema está numa partida, relate de dentro dela, para a partida ir junto.';
  }
  async function manda() {
    const texto = t.value.trim(); m.className = 'errada'; if (!texto) { m.textContent = 'Escreva a mensagem primeiro.'; return t.focus(); } b.disabled = true; m.textContent = '';
    const x = f.tipo === 'elogio' ? { aparelho: {} } : r ?? { aparelho: aparelho(), erros: [...ERROS] };
    try { await Conta.gravaDoc(`${COL}/${id}`, { autor: S.login, tipo: f.tipo, partida: x.partida ?? '', texto, estado: 'novo', resposta: '', versao, criado: Date.now(), json: JSON.stringify(x) }, null); }
    catch (e) { b.disabled = false; m.textContent = e.cod === 403 ? 'O envio ainda não está liberado. Seu texto continua aqui; tente mais tarde.' : e.message; return; }
    rascunho = null; if (d.open) janela(r, versao, 'Enviado. Obrigado! A resposta aparece aqui e na tela inicial.');
  }
  const antes = el('div', {}, el('p', { class: 'peq', role: 'status' }, 'Carregando as mensagens…')); pinta();
  poe(d, el('h2', {}, 'Relatar, sugerir ou elogiar'), el('div', { class: 'ritmo', role: 'group', 'aria-label': 'Tipo de mensagem' }, tipos), nome, t, junto, m, b, el('button', { class: 'op', onclick: () => d.close() }, 'Fechar'), antes); if (!d.open) d.showModal(); d.scrollTop = 0;
  mensagens().then(l => { localStorage.setItem(VISTAS(), respondidas(l)); poe(antes, l.length > 0 && el('h3', {}, 'Já enviados'), l.map(mensagem)); }, () => poe(antes));
}
export const aparelho = () => ({ navegador: navigator.userAgent, tela: `${innerWidth}x${innerHeight}` });
