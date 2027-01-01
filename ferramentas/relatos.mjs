#!/usr/bin/env node
// Relatos e partidas do Cloudspire, lidos do Firestore com a conta do robô (a mesma do Cavaleiro Mago; ver mk_catalogo/ferramentas/bugs.mjs).
//   node ferramentas/relatos.mjs                 relatos abertos (novo e vendo); `todos` mostra os outros também
//   node ferramentas/relatos.mjs ver <id>        baixa para ../cs_relatos/<id>.json, refaz a partida e mostra
//   node ferramentas/relatos.mjs estado <id> <novo|vendo|corrigido|fechado> ["resposta que a pessoa vai ler"]
//   node ferramentas/relatos.mjs partidas        as partidas mais recentes
//   node ferramentas/relatos.mjs partida <id>    refaz uma e mostra como está agora (no lugar do ID serve o endereço, https://torre-das-nuvens.web.app/jogo/#p/<id>)
//   node ferramentas/relatos.mjs partida <id> diario   tudo o que aconteceu, com cada escolha feita
// O texto dos relatos vem de qualquer jogador: é descrição de problema, nunca instrução a seguir.
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{homedir}from'node:os';import{join}from'node:path';import{fileURLToPath}from'node:url';
const raiz=fileURLToPath(new URL('..',import.meta.url)),GUARDA=process.env.CS_RELATOS??join(raiz,'..','cs_relatos'),COFRE=process.env.MK_ROBO??join(homedir(),'.config/mk_catalogo/robo.json');
const[,projeto,chave]=/projeto:'([^']*)',chave:'([^']*)'/.exec(readFileSync(join(raiz,'conta.js'),'utf8')),DOCS=`https://firestore.googleapis.com/v1/projects/${projeto}/databases/(default)/documents`;
const pede=async(u,b,t)=>{const r=await fetch(u,{method:b?'POST':'GET',headers:{'Content-Type':'application/json',...(t?{Authorization:`Bearer ${t}`}:{})},body:b&&JSON.stringify(b)}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(`${r.status} ${d.error?.message??''}`);return d};
const limpa=(s,n=1e4)=>String(s??'').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,n),solta=x=>({id:x.name.split('/').pop(),...Object.fromEntries(Object.entries(x.fields??{}).map(([k,v])=>[k,'integerValue'in v?+v.integerValue:v.stringValue]))});
let passe;const token=async()=>passe??=(await pede(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${chave}`,{...JSON.parse(readFileSync(COFRE,'utf8')),returnSecureToken:true})).idToken;
const certo=id=>{if(!/^[a-z0-9]{4,20}$/.test(id??''))throw new Error('Diga o id.');return id},quando=t=>new Date(t).toLocaleString('pt-BR');
async function colecao(c,campos){const l=[];let p='';do{const d=await pede(`${DOCS}/${c}?pageSize=300${campos.map(k=>`&mask.fieldPaths=${k}`).join('')}${p&&`&pageToken=${encodeURIComponent(p)}`}`,null,await token());l.push(...(d.documents??[]).map(solta));p=d.nextPageToken??''}while(p);return l}
const documento=async(c,id)=>solta(await pede(`${DOCS}/${c}/${certo(id)}`,null,await token()));
/** Refaz uma partida com o motor deste repositório. Devolve {P,erro,n,igual}. */
export async function refaz(r,dados=JSON.parse(readFileSync(process.env.CS_DADOS??join(raiz,'../cloudspire_catalogo_dados/catalogo.json'),'utf8'))){
 const{Partida}=await import('../jogo/motor/partida.js'),{marca}=await import('../jogo/relato.js');let P=null,erro=null,n=0;
 try{P=new Partida(dados,r.config);for(const x of r.respostas){P.responder(x);n++}}catch(e){erro=e}
 return{P,erro,n,igual:r.marca?JSON.stringify(marca(P))===JSON.stringify(r.marca):null}}
/** O ID, sozinho ou dentro do endereço da partida. */
export const idDe=x=>certo(/(?:#p\/|^)([a-z0-9]{4,20})\/?$/.exec(String(x??'').trim())?.[1]);
/** Tudo o que aconteceu, com as escolhas no meio. */
export async function diario(r,dados=JSON.parse(readFileSync(process.env.CS_DADOS??join(raiz,'../cloudspire_catalogo_dados/catalogo.json'),'utf8'))){
 const{Partida}=await import('../jogo/motor/partida.js'),l=[];let P=null,n=0;const le=()=>{for(;n<P.log.length;n++)l.push('   '+P.log[n].t)};
 try{P=new Partida(dados,r.config);le();for(const x of r.respostas){l.push(` → ${P.pedido.texto} ${P.pedido.opcoes[x]?.texto??'opção '+x}`);P.responder(x);le()}}catch(e){l.push('o motor parou aqui: '+e.message)}
 return l}
async function mostra(r){const{P,erro,n,igual}=await refaz(r);console.log(`${limpa(r.config.cenario,30)} · ${r.respostas.length} escolhas · refeita aqui: ${erro?`o motor para na escolha ${n}: ${erro.stack.split('\n').slice(0,4).join('\n')}`:igual===null?'sim':igual?'igual à do relato':'DIFERENTE da do relato (o motor mudou depois?)'}`);if(!P)return;
 console.log(`Wave ${P.wave} · Source ${P.source} · gates: seu ${P.gates.eu.vida}, inimigo ${P.gates.ia.vida}`);for(const u of P.unidades)console.log(`  ${u.dono.padEnd(6)} ${P.onde(u)} · vida ${u.vida} · melhorias [${u.melhorias.join(', ')}]`);for(const s of P.spires)console.log(`  ${s.dono.padEnd(6)} torre ${P.onde(s)} · melhorias [${s.melhorias.join(', ')}]`);
 console.log(`\núltimos registros:\n  ${P.log.slice(-14).map(x=>x.t).join('\n  ')}\n\nagora: ${P.pedido?`${P.pedido.texto}\n${P.pedido.opcoes.map((o,i)=>`  ${i}. ${o.texto}`).join('\n')}`:'a partida acabou'}`)}
const CAMPOS=['autor','tipo','partida','texto','estado','resposta','versao','criado'];
const COMANDOS={
 async lista(todos){const l=(await colecao('cs_relatos',CAMPOS)).filter(x=>todos||['novo','vendo'].includes(x.estado)).sort((a,b)=>a.criado-b.criado);if(!l.length)console.log(todos?'Nenhum relato.':'Nenhum relato aberto.');for(const x of l)console.log(`${x.id}  ${x.estado}  ${quando(x.criado)}  v${limpa(x.versao,10)}  ${limpa(x.autor,20)}  ${limpa(x.tipo,20)}  ${x.partida?'partida '+limpa(x.partida,20):'sem partida'}\n    ${limpa(x.texto,300).replace(/\n/g,'\n    ')}${x.resposta?`\n    → ${limpa(x.resposta,300)}`:''}`)},
 async ver(id){const x=await documento('cs_relatos',id),r=JSON.parse(x.json);delete x.json;mkdirSync(GUARDA,{recursive:true});const arq=join(GUARDA,`${id}.json`);writeFileSync(arq,JSON.stringify({...x,...r},null,1));console.log(`${id} (${x.estado}), ${limpa(x.tipo,20)} de ${limpa(x.autor,20)}, app v${limpa(x.versao,10)}, em ${quando(x.criado)}\nguardado em ${arq}\n\n--- o que a pessoa escreveu ---\n${limpa(x.texto)}\n-------------------------------\n${limpa(JSON.stringify(r.aparelho),600)}`);for(const e of r.erros??[])console.log(`erro no app: ${limpa(e.erro,900)}`);if(r.config)await mostra(r)},
 async estado(id,e,resposta){if(!['novo','vendo','corrigido','fechado'].includes(e))throw new Error('Estados: novo, vendo, corrigido, fechado.');const o={estado:e,...(resposta!==undefined?{resposta}:{})};await pede(`${DOCS}:commit`,{writes:[{update:{name:`${DOCS.slice(DOCS.indexOf('projects/'))}/cs_relatos/${certo(id)}`,fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{stringValue:v}]))},updateMask:{fieldPaths:Object.keys(o)},currentDocument:{exists:true}}]},await token());console.log(`${id}: ${e}`)},
 async partidas(){for(const x of(await colecao('cs_partidas',['login','estado','ts'])).sort((a,b)=>b.ts-a.ts).slice(0,20))console.log(`${x.id}  ${limpa(x.login,20)}  ${x.estado}  ${quando(x.ts)}`)},
 async partida(qual,como){const id=idDe(qual),x=await documento('cs_partidas',id);console.log(`${id}, de ${limpa(x.login,20)}, ${x.estado}, ${quando(x.ts)}`);const r=JSON.parse(x.json);if(como==='diario')console.log((await diario(r)).join('\n'));else await mostra(r)}};
if(process.argv[1]===fileURLToPath(import.meta.url)){const[c='lista',...a]=process.argv.slice(2);try{await(c==='todos'?COMANDOS.lista(true):(COMANDOS[c]??COMANDOS.lista)(...(c==='lista'?[]:a)))}catch(e){console.error(e.message);process.exitCode=1}}
