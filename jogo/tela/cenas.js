// O motor resolve tudo de uma vez. Aqui se guarda como estava a mesa a cada linha do diário e se juntam as linhas em cenas, para mostrar uma de cada vez.
import { Partida } from '../motor/partida.js';
import { ativos } from './efeitos.js';

const copia = x => ({ ...x, melhorias: [...x.melhorias || []], grupo: x.grupo?.map(g => ({ ...g })) });
/** Cópia da mesa. As fichas copiadas servem nas consultas do motor (face, alcanceDe, resistencia…). */
export const retrato = P => ({ wave: P.wave, fase: P.fase, vez: P.vez, source: P.source, cp: P.cp, gates: { eu: { ...P.gates.eu }, ia: { ...P.gates.ia } }, unidades: P.unidades.map(copia), spires: P.spires.map(copia), marcos: P.marcos.map(copia), fila: { eu: P.fila.eu.map(copia), ia: P.fila.ia.map(copia) }, casas: P.casas.map(copia), itens: P.itens.map(i => ({ ...i })), marca: { ...P.marca }, area: P.area.l.map(copia), efeitos: ativos(P), builds: P.fase === 'Onslaught' || P.fase === 'Fim da wave' ? 2 - (P.limitadas || 0) : 2 });

let grava = null;
/** A partida de sempre, mais o registro das cenas enquanto `filma` está valendo. */
export class PartidaFilmada extends Partida { diz(t, x) { super.diz(t, x); grava?.push({ ...this.log.at(-1), E: retrato(this) }); } }
export function filma(f) { const l = grava = []; try { return [f(), l]; } finally { grava = null; } }

export const tudo = E => [...E.unidades, ...E.spires, ...E.marcos, ...E.fila.eu, ...E.fila.ia, ...E.casas];
export const acha = (E, id) => tudo(E).find(x => x.id === id);

const ABRE = { anda: 'mov', sai: 'mov', casa: 'mov', ataca: 'luta', tiro: 'tiros', bomba: 'bomba', evento: 'evento', revela: 'revela', wave: 'wave', fimwave: 'fimwave', obra: 'geral', pousa: 'geral', cura: 'geral', reliquia: 'geral', dado: 'geral' };
const JUNTA = new Set(['mov', 'tiros', 'geral']), LUTA = new Set(['luta', 'tiros', 'bomba']);
export function cenas(linhas, antes) {
  const l = []; let c = null, E = antes, corta = true;
  for (const e of linhas) {
    if (e.k === 'turno') { corta = true; E = e.E; continue; }
    if (e.k === 'fim') { E = e.E; continue; }
    let tipo = ABRE[e.k]; if (!tipo && (!c || corta || (!e.k && c.tipo !== 'geral' && c.tipo !== 'wave'))) tipo = e.k === 'revida' ? 'luta' : 'geral';
    if (tipo === 'geral' && c?.tipo === 'evento' && !corta) tipo = null; // o que o evento faz fica na cena dele
    const dono = donoDe(e, E);
    if (tipo && (corta || !c || c.tipo !== tipo || !JUNTA.has(tipo) || c.dono !== dono)) l.push(c = { tipo, dono, vez: e.E.vez, antes: E, passos: [] });
    c.passos.push(e); E = e.E; corta = false;
  }
  for (const c of l) c.pausa = !(c.dono === 'eu' && (c.tipo === 'mov' || c.tipo === 'geral')) || c.passos.some(e => e.k === 'dado' || e.k === 'reliquia');
  return l;
}
function donoDe(e, E) {
  if (typeof e.q === 'string' && e.q.startsWith('gate:')) return e.q.slice(5);
  const x = (e.q != null && (acha(E, e.q) || acha(e.E, e.q))) || (e.q == null && e.a != null && (acha(E, e.a) || acha(e.E, e.a))); return x?.dono || (e.eu ? 'eu' : 'ia');
}
export const violenta = c => LUTA.has(c.tipo);
/** O diário com o mais recente em cima. O título da wave e o do turno continuam acima das linhas deles. */
export function doNovo(log) {
  const vira = (l, titulo, dentro) => { const g = []; for (const n of l) if (titulo(n) || !g.length) g.push([n]); else g.at(-1).push(n); return g.reverse().flatMap(b => titulo(b[0]) ? [b[0], ...dentro(b.slice(1))] : dentro(b)); };
  return vira(log, n => n.titulo, w => vira(w, n => n.turno, t => t.reverse()));
}
