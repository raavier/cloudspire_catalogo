import { Heirs } from './heirs.js';

/** Some 1 quando uma correção mudar as opções oferecidas, e faça a mudança valer só a partir dela: assim as partidas salvas continuam. */
export const REVISAO = 7;
/** As vantagens compradas com renown que este motor sabe aplicar. */
export const VANTAGENS = ['reprioritize', 'plunder', 'reinforcements', 'inside', 'intel', 'hired'];
/** Uma partida solo. `config` = {cenario, semente, revisao, renown, vantagens: {compra, usa}}; a revisão diz com que correções de regra ela começou (ver REVISAO). */
export class Partida extends Heirs {}
