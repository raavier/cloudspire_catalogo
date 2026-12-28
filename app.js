// Telas do catálogo. O endereço (#/...) diz qual tela mostrar; tudo vem de catalogo.json, lido por nucleo.js.
/* global Conta, S, imagem, lerCatalogo, urlImagem, sair */
'use strict';
const $=s=>document.querySelector(s);
function el(t,p={},...f){const e=document.createElement(t);for(const[k,v]of Object.entries(p)){if(v==null||v===false)continue;if(k==='class')e.className=v;else if(k.startsWith('on'))e[k]=v;else e.setAttribute(k,v===true?'':v)}e.append(...f.flat(4).filter(x=>x!=null&&x!==false&&x!==''));return e}
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const maiu=s=>s[0].toUpperCase()+s.slice(1),sec=(t,...f)=>el('section',{},el('h2',{},t),f);
const rota=(...p)=>'#/'+p.map(encodeURIComponent).join('/');

/* ---------- dados ---------- */
let C,I=[],PORID=new Map(),TALENTOS=[],USO=new Map();
const TIPOS=[['minion','Minions'],['hero','Heróis'],['spire','Spires'],['equipment','Equipamentos'],['landmark','Landmarks'],['relíquia','Relíquias'],['evento','Eventos'],['ilha','Ilhas'],['earthscape','Earthscapes'],['dado','Dados'],['apoio','Fortalezas e apoio']];
const UM={minion:'Minion',hero:'Herói',spire:'Spire',equipment:'Equipamento','landmark minion':'Landmark minion','landmark spire':'Landmark spire',landmark:'Landmark','ancient traxxyr':'Landmark','relíquia':'Relíquia',evento:'Evento',ilha:'Ilha',earthscape:'Earthscape',dado:'Dado'};
const FAMILIA=t=>t.startsWith('landmark')||t==='ancient traxxyr'?'landmark':t;
const CAIXAS=['Base','Portal Seekers','Harbinger',"Hero's Bounty",'Promo'];
const nomeTal=t=>t.valor==null?t.nome:t.nome.replace('#',t.valor);

function preparar(){
 const junta=(x,o)=>({id:x.id,dado:x,...o,busca:norm([o.nome,...(o.textos||[])].join(' '))});
 I=[
  ...C.pecas.map(p=>{const[a,b]=p.conjunto.includes(': ')?p.conjunto.split(': '):['',p.conjunto];
   return junta(p,{nome:[...new Set(p.lados.map(l=>l.nome))].join(' / '),familia:FAMILIA(p.tipo),rotulo:UM[p.tipo],conjunto:b,origem:a,img:p.lados[0].img,textos:p.lados.flatMap(l=>l.talentos.map(nomeTal))})}),
  ...C.cartas.map(c=>junta(c,{nome:c.nome,familia:c.tipo,rotulo:UM[c.tipo],conjunto:c.conjunto,img:c.img,textos:[...c.texto,...c.pt||[]]})),
  ...C.ilhas.map(c=>junta(c,{nome:'Ilha '+c.numero,familia:'ilha',rotulo:'Ilha',conjunto:c.conjunto,img:c.img})),
  ...C.earthscapes.map(c=>junta(c,{nome:'Earthscape '+c.numero,familia:'earthscape',rotulo:'Earthscape',conjunto:c.conjunto,img:c.img})),
  ...C.dados.map(c=>junta(c,{nome:c.nome,familia:'dado',rotulo:'Dado',conjunto:c.dono==='Todos'?'Base':c.dono,img:c.img,textos:c.faces})),
  ...C.apoio.map(c=>junta(c,{nome:maiu(c.tipo)+(c.conjunto==='Base'||c.conjunto==='Harbinger'?'':' · '+c.conjunto),familia:'apoio',rotulo:'Apoio',conjunto:c.conjunto,img:c.img[0]}))];
 // Facções na ordem do catálogo, depois mercado e landmarks; dentro de cada parte vale a ordem dos dados.
 const ordem=i=>{const n=C.faccoes.findIndex(f=>f.nome===i.conjunto);return TIPOS.findIndex(([t])=>t===i.familia)<5?(i.origem||n<0?50:n):60};
 I=I.map((i,n)=>[ordem(i),n,i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
 PORID=new Map(I.map(i=>[i.id,i]));
 TALENTOS=Object.entries(C.talentos).map(([nome,t])=>({nome,...t,busca:norm([nome,t.nome_antigo,t.texto,t.pt].join(' '))})).sort((a,b)=>a.nome.replace(/^# /,'').localeCompare(b.nome.replace(/^# /,'')));
 USO=new Map();for(const i of I)if(i.dado.lados)for(const n of new Set(i.dado.lados.flatMap(l=>l.talentos.map(t=>t.nome))))USO.set(n,[...USO.get(n)||[],i])}

/* ---------- pedaços ---------- */
const SELOS={ataque:'ataque',alcance:'alcance','fortificação':'fortificação',P:'planície',F:'floresta',M:'montanha',W:'água'};
/** Texto com os ícones impressos, que vêm como [ataque], [P]…, trocados por selos. */
const rico=s=>s.split(/(\[[^\]]{1,20}\])/).map(x=>{const m=/^\[(.+)\]$/.exec(x);return m?el('span',{class:'selo '+(SELOS[m[1]]||'')},SELOS[m[1]]||m[1]):x});
/** Texto impresso: em português, ou no original se a pessoa pediu. Sem tradução, sai o original. */
let original=localStorage.cs_original==='1';
const txt=(en,pt)=>pt&&!original?el('p',{},rico(pt)):el('p',{lang:'en'},rico(en));
const trocaLingua=()=>el('button',{class:'chip lingua',onclick(){original=!original;localStorage.cs_original=original?'1':'';const y=scrollY;mostra();scrollTo(0,y);$('.lingua')?.focus({preventScroll:true})}},original?'Ver em português':'Ver o original em inglês');
const celula=i=>el('a',{class:'cel',href:rota('peca',i.id)},imagem(i.img,'p'),el('span',{},i.nome,el('small',{},i.rotulo+(i.conjunto==='Base'?'':' · '+i.conjunto))));
const grade=l=>el('div',{class:'grade'},l.map(celula));
const foto=(img,alt)=>imagem(img,'m',{alt,onclick:()=>amplia(img,alt)});
function amplia(img,alt){const z=$('#zoom'),f=z.firstElementChild;f.alt=alt;f.removeAttribute('src');z.className='';z.hidden=false;urlImagem(img,'m').then(u=>f.src=u,()=>{f.alt='Imagem não carregou'})}
const numero=(classe,rot,v)=>v==null?null:el('span',{class:'num '+classe},el('b',{},String(v)),rot);
const chips=(ops,atual,muda,rola)=>el('div',{class:'chips'+(rola?' rola':'')},ops.map(([v,r])=>el('button',{class:'chip','aria-pressed':String(v===atual),onclick:()=>muda(v)},r)));
const seletor=(rot,ops,atual,muda)=>{const s=el('select',{'aria-label':rot,onchange(){muda(this.value)}},ops.map(o=>o.itens?el('optgroup',{label:o.nome},o.itens.map(v=>el('option',{value:v},v))):el('option',{value:o[0]},o[1])));s.value=atual;return s};
/** Campo de busca que só redesenha a lista, para o teclado não fechar. */
const buscador=(rot,v,muda)=>{const e=el('input',{type:'search',placeholder:rot,'aria-label':rot,oninput(){muda(this.value)}});e.value=v;return e};
const definicao=(nome,rotulo,nivel='b')=>{const t=C.talentos[nome];return el('div',{class:'tal'},el(nivel,{},el('a',{href:rota('talentos',nome)},rotulo||nome)),t&&txt(t.texto,t.pt))};

/* ---------- peças ---------- */
const F={tipo:'',conjunto:'',busca:'',max:60};
const passa=(i,semTipo)=>(semTipo||!F.tipo||i.familia===F.tipo)&&(!F.conjunto||i.conjunto===F.conjunto)&&norm(F.busca).split(/\s+/).every(p=>i.busca.includes(p));
function telaPecas(){
 const topo=el('div'),lista=el('div');
 const desenha=()=>{
  const n={};for(const i of I)if(passa(i,true))n[i.familia]=(n[i.familia]||0)+1;
  topo.replaceChildren(chips([['',`Tudo (${Object.values(n).reduce((a,b)=>a+b,0)})`],...TIPOS.filter(([t])=>n[t]||t===F.tipo).map(([t,r])=>[t,`${r} (${n[t]||0})`])],F.tipo,v=>{F.tipo=v;F.max=60;desenha()},true));
  const l=I.filter(i=>passa(i));
  lista.replaceChildren(l.length?grade(l.slice(0,F.max)):el('p',{},'Nada encontrado. Tente outro nome ou tire um filtro.'),l.length>F.max?el('button',{class:'op',onclick(){F.max+=120;desenha()}},`Mostrar mais (${l.length-F.max})`):'')};
 desenha();
 return[C.jogo&&el('a',{class:'jogar',href:'jogo/'},el('b',{},'Jogar'),el('span',{},'Cenário solo Ignition: Brawnen contra Heirs')),el('div',{class:'filtros'},buscador('Buscar nome, talento ou texto',F.busca,v=>{F.busca=v;F.max=60;desenha()}),
  seletor('Conjunto',[['','Todos os conjuntos'],{nome:'Caixas',itens:CAIXAS},{nome:'Facções',itens:C.faccoes.map(f=>f.nome)}],F.conjunto,v=>{F.conjunto=v;F.max=60;desenha()})),topo,lista]}

const MELH=['ataque','alcance','fortificação','espinho'];
function lado(l,p,total){
 const r=l.recompensa||{},m=l.melhorias;
 return el('div',{class:'cartao'},foto(l.img,l.nome),el('h2',{},l.nome,l.promovido?' ★':''),l.promovido&&el('p',{class:'peq'},'Lado promovido'),
  el('div',{class:'nums'},'vida'in l&&[numero('vida','vida',l.vida??'–'),numero('ataque','ataque',l.ataque??'–'),numero('movimento','movimento',l.movimento??'–')],
   m&&MELH.map(k=>numero(k,k==='espinho'?'spike':k,m[k])),
   l.custo&&numero(l.custo.cp!=null?'cp':'source',l.custo.cp!=null?'CP de custo':'Source de custo',l.custo.cp??l.custo.source),
   numero('source','Source de recompensa',r.source),numero('reliquia','relíquia de recompensa',r.reliquia),numero('spire','spire de recompensa',r.spire),
   (l.capacidade||total>0&&l.capacidade===0)&&numero('capacidade','de capacidade',l.capacidade)),
  l.terreno?el('p',{},'Anda até: '+l.terreno):l.terreno_exato?el('p',{},'Anda em: caminho, '+l.terreno_exato.join(', ')):null,
  l.talentos.length?l.talentos.map(t=>definicao(t.nome,nomeTal(t))):el('p',{class:'peq'},'Sem talentos.'))}
const DURACAO={'Single Use':'Um uso só','Entire Wave':'A wave inteira',Ongoing:'O resto do jogo'};
function hexes(l){const n={};for(const h of l){n[h.terreno]=(n[h.terreno]||0)+1}const o=[...C.regras.terreno.ordem,'céu'];
 return el('dl',{class:'fatos'},o.filter(t=>n[t]).flatMap(t=>{const w=l.filter(h=>h.terreno===t&&h.well).length;return[el('dt',{},maiu(t)),el('dd',{},n[t]+(n[t]>1?' hexes':' hex')+(w?`, ${w} com Source well`:''))]}))}
function telaPeca(id){
 const i=PORID.get(+id);if(!i)return[el('h1',{},'Peça não encontrada'),el('a',{href:'#/'},'Ver todas as peças')];
 const d=i.dado,f=C.faccoes.find(f=>f.nome===i.conjunto),duv=C.duvidas.filter(x=>x.id===String(i.id));
 const corpo=()=>{switch(i.familia){
  case'relíquia':return el('div',{class:'lados um'},el('div',{class:'cartao'},foto(d.img,d.nome),el('dl',{class:'fatos'},el('dt',{},'Duração'),el('dd',{},DURACAO[d.duracao]||d.duracao),el('dt',{},'Solo e co-op'),el('dd',{},d.solo?'Pode ser usada':'Fica de fora')),d.texto.map((x,n)=>txt(x,d.pt?.[n]))));
  case'evento':return el('div',{class:'lados um'},el('div',{class:'cartao'},foto(d.img,d.nome),el('dl',{class:'fatos'},el('dt',{},'Fase'),el('dd',{},d.fase)),d.texto.map((x,n)=>txt(x,d.pt?.[n]))));
  case'ilha':return el('div',{class:'lados um'},el('div',{class:'cartao'},foto(d.img,i.nome),hexes([d.centro,...d.anel,...d.pontas]),el('p',{class:'peq'},'Hex do centro: '+d.centro.terreno+(d.centro.well?', com Source well':''))));
  case'earthscape':return el('div',{class:'lados um'},el('div',{class:'cartao'},foto(d.img,i.nome),hexes(d.hexes)));
  case'dado':return el('div',{class:'lados um'},el('div',{class:'cartao'},foto(d.img,'Faces do dado '+d.nome),faces(d)));
  case'apoio':return el('div',{class:'lados'},[...new Set(d.img)].map(x=>el('div',{class:'cartao'},foto(x,i.nome))));
  default:return el('div',{class:'lados'+(d.lados.length>1?'':' um')},d.lados.map(l=>lado(l,d,d.lados.reduce((s,x)=>s+(x.capacidade||0),0))))}};
 return[el('h1',{},i.nome),el('p',{class:'peq'},[i.rotulo,i.origem,i.conjunto].filter((x,n,l)=>x&&l.indexOf(x)===n).join(' · '),d.terreno_landmark?' · '+d.terreno_landmark:'',d.lados?(d.qtd==null?' · quantidade na caixa desconhecida':` · ${d.qtd} na caixa`):''),
  duv.map(x=>el('p',{class:'aviso'},x.duvida)),(d.texto||d.lados?.some(l=>l.talentos.length))&&trocaLingua(),corpo(),f&&el('p',{},el('a',{href:rota('faccoes',f.nome)},'Ver a facção '+f.nome))]}
const faces=d=>{const n=new Map();for(const f of d.faces)n.set(f,(n.get(f)||0)+1);return el('div',{class:'faces'},[...n].map(([f,q])=>el('span',{},f==='-'?'sem valor':f,q>1?` ×${q}`:'')))};

/* ---------- facções ---------- */
const telaFaccoes=()=>[el('h1',{},'Facções'),el('div',{class:'facs'},C.faccoes.map(f=>el('a',{class:'cel',href:rota('faccoes',f.nome)},imagem(PORID.get(f.pecas.marcador).img,'m'),el('span',{},el('b',{},f.nome)))))];
function telaFaccao(nome){
 const f=C.faccoes.find(x=>x.nome===nome);if(!f)return telaFaccoes();
 const suas=I.filter(i=>i.conjunto===nome&&!i.origem&&i.dado.lados),dados=C.dados.filter(d=>d.dono===nome),cen=C.cenarios.filter(c=>c.faccoes.includes(nome)),x=C.regras.faccoes_excecoes[nome];
 const img=k=>{const p=PORID.get(f.pecas[k]);return foto(p.img,p.nome)};
 return[el('h1',{},nome),trocaLingua(),el('div',{class:'cabfac'},img('fortaleza'),img('folha')),
  x&&sec('O que muda com ela',el('p',{},x)),
  sec('Fortaleza '+f.pecas.fortaleza_numero,el('div',{class:'estr'},f.estruturas.map(e=>el('div',{class:'cartao'},el('h3',{},e.nome),e.avancos.map(a=>el('div',{class:'av'},el('b',{},`${a.codigo||a.nivel}. ${a.nome}`),el('span',{class:'num source'},el('b',{},String(a.custo)),'Source'),txt(a.texto,a.pt))))))),
  ...[['hero','Heróis'],['minion','Minions'],['spire','Spires']].map(([t,r])=>{const l=suas.filter(i=>i.familia===t);return l.length&&sec(r,grade(l))}),
  dados.length&&sec('Dados',dados.map(d=>el('div',{class:'tal'},el('b',{},el('a',{href:rota('peca',d.id)},d.nome)),faces(d)))),
  el('section',{},el('details',{},el('summary',{},'Texto da folha da facção'),original||!f.pt?txt(f.introducao):f.pt.map(x=>txt('',x)))),
  cen.length&&sec('Cenários',listaCen(cen))].filter(Boolean)}

/* ---------- talentos ---------- */
let buscaT='';
function telaTalentos(nome){
 if(nome){const t=C.talentos[nome];if(t){const l=USO.get(nome)||[];
  return[el('h1',{},nome),t.nome_antigo&&el('p',{class:'peq'},'Antes se chamava '+t.nome_antigo),trocaLingua(),el('div',{class:'cartao'},txt(t.texto,t.pt)),
   t.texto_ia&&sec('Quando é a IA que controla',el('div',{class:'cartao'},txt(t.texto_ia,t.pt_ia))),
   l.length&&sec(`Quem tem (${l.length})`,grade(l)),el('p',{},el('a',{href:'#/talentos'},'Todos os talentos'))].filter(Boolean)}}
 const lista=el('div'),desenha=()=>{const l=TALENTOS.filter(t=>norm(buscaT).split(/\s+/).every(p=>t.busca.includes(p)));lista.replaceChildren(el('p',{class:'peq',role:'status'},l.length+(l.length===1?' talento':' talentos')),...l.map(t=>definicao(t.nome)))};desenha();
 return[el('h1',{},'Talentos'),trocaLingua(),buscador('Buscar talento ou texto',buscaT,v=>{buscaT=v;desenha()}),lista]}

/* ---------- regras ---------- */
const ALG={movimento_minion:'Movimento dos minions',dano_em_spire:'Dano em spire',dano_em_unidade:'Dano em unidade',retaliacao:'Retaliação',ordem_da_derrota:'Quando algo é derrotado',subir_de_nivel:'Herói sobe de nível',influencia:'Influência',earthscape:'Pôr um earthscape',custo_melhoria:'Custo das melhorias',fim_de_jogo:'Fim do jogo'};
const FASES={Event:'Evento',Income:'Renda',Market:'Mercado',Build:'Construção',Prep:'Preparação',Onslaught:'Ataque','End of wave':'Fim da wave'};
const TURNO={'Start of turn':'Começo do turno',Movement:'Movimento','Spires fire':'As spires atiram',Exploration:'Exploração',Attack:'Ataque'};
const lis=l=>el('ul',{},l.map(x=>el('li',{},x))),dobra=(t,...f)=>el('details',{},el('summary',{},t),f);
function telaRegras(){
 const R=C.regras,k=R.constantes,fatos=l=>el('dl',{class:'fatos'},l.flatMap(([a,b])=>[el('dt',{},a),el('dd',{},b)]));
 const porJog=o=>`${o[2]} com 2 jogadores ou solo, ${o[3]} com 3 ou co-op, ${o[4]} com 4`; // solo vale como 2 e co-op como 3, nos dois casos
 const simb=[...C.simbolos.ficha.map(s=>[maiu(s.icone),s.campo.replace(/^melhorias\./,'melhoria: ').replace(/^custo\.cp$/,'custo em CP').replace(/^custo\.source$/,'custo em Source').replace(/^recompensa\./,'recompensa: ').replace('reliquia','relíquia').replace('terreno_exato','só aquele terreno, além do caminho').replace(/^promovido$/,'lado promovido').replace(/^capacidade$/,'capacidade de melhorias')+(s.onde?` (${s.onde})`:'')]),...Object.entries(C.simbolos.borda).map(([a,b])=>['Borda: '+a,b]),...Object.entries(C.simbolos.conjunto).map(([a,b])=>['Marca: '+a,b]),['Beija-flor na relíquia','pode ser usada em solo e co-op']];
 return[el('h1',{},'Regras'),el('p',{class:'peq'},'Resumo do manual 2.0 e da referência de regras 1.0.'),
  sec('Números do jogo',fatos([['Waves',String(k.waves)],['Source por wave',k.renda_source.join(', ')],['CP por wave',k.cp.join(', ')],['Source guardado','até '+k.source_max],['Vida do gate',k.gate_vida+' (Griege: '+k.gate_vida_excecoes.Griege+')'],['Limite de spires',porJog(k.limite_spires)],['Ofertas do mercado',porJog(k.ofertas_mercado)],['Heróis em jogo',`até ${k.herois_em_jogo_max}; na wave 1, só o inicial`],['Construir no ataque',`até ${k.limited_build_por_wave} vezes por wave`],['Vender relíquia',k.venda_reliquia+' Source']])),
  sec('Fases de uma wave',R.fases.map((f,n)=>dobra(`${n+1}. ${FASES[f.nome]} (${f.nome})`,lis(f.passos)))),
  sec('Um turno na fase de ataque',R.turno_onslaught.map((f,n)=>dobra(`${n+1}. ${TURNO[f.nome]} (${f.nome})`,lis(f.passos)))),
  sec('Como se resolve',Object.entries(ALG).map(([a,t])=>dobra(t,lis(R.algoritmos[a]))),dobra('Recompensas',fatos(Object.entries(R.algoritmos.recompensas).map(([a,b])=>[{source:'Source',reliquia:'Relíquia',spire:'Spire'}[a],b])))),
  sec('Terreno',el('p',{},'Do mais fácil ao mais difícil: '+R.terreno.ordem.join(', ')+'.'),el('p',{},R.terreno.regra),el('p',{},'Céu: '+R.terreno.ceu)),
  sec('Facções que mudam as regras',Object.entries(R.faccoes_excecoes).map(([a,b])=>el('div',{class:'tal'},el('b',{},el('a',{href:rota('faccoes',a)},a)),el('p',{},b)))),
  sec('Símbolos',fatos(simb)),
  sec('Dúvidas em aberto',C.duvidas.map(d=>el('div',{class:'tal'},el('a',{href:rota('peca',d.id)},PORID.get(+d.id)?.nome||'Peça '+d.id),el('p',{},d.duvida))))]}

/* ---------- cenários ---------- */
const LIVRO={'10-solo-scenarios':'Livro solo','11-coop-scenarios':'Livro co-op','12-griege-scenarios':'Griege','13-horizons-wrath-scenarios':"Horizon's Wrath",'14-uprising-scenarios':'The Uprising','15-keel-scenarios':'Keel','16-shada-scenarios':'Shada','17-graft-scenarios':'The Graft','18-harbinger-solo':'Harbinger'};
const listaCen=l=>el('ul',{class:'lista'},l.map(c=>el('li',{},el('b',{},c.nome),c.modo==='solo'&&Object.values(C.jogo||{}).some(j=>j.nome===c.nome&&j.livro===c.livro)&&el('a',{class:'num',href:'jogo/'},'Jogar'),el('div',{},(c.modo==='solo'?'Solo':'Co-op')+' · '+c.faccoes.join(' + ')+' · contra '+c.oponentes.join(', ')),el('div',{class:'peq'},`${LIVRO[c.livro]}, capítulo ${c.capitulo}, página ${c.pagina} · ${c.waves} waves`))));
const FC={modo:'',faccao:''};
function telaCenarios(){
 const cx=el('div'),desenha=()=>{const l=C.cenarios.filter(c=>(!FC.modo||c.modo===FC.modo)&&(!FC.faccao||c.faccoes.includes(FC.faccao)));
  cx.replaceChildren(chips([['','Todos'],['solo','Solo'],['co-op','Co-op']],FC.modo,v=>{FC.modo=v;desenha()}),el('p',{class:'peq',role:'status'},l.length+(l.length===1?' cenário':' cenários')),l.length?listaCen(l):el('p',{},'Nenhum cenário com estes filtros.'))};desenha();
 return[el('h1',{},'Cenários'),seletor('Jogar com',[['','Qualquer facção'],...C.faccoes.map(f=>[f.nome,f.nome])],FC.faccao,v=>{FC.faccao=v;desenha()}),cx]}

/* ---------- navegação ---------- */
const TELAS={'':telaPecas,peca:telaPeca,faccoes:n=>n?telaFaccao(n):telaFaccoes(),talentos:telaTalentos,regras:telaRegras,cenarios:telaCenarios};
// Link leva ao topo da tela nova; voltar devolve à altura em que ela estava.
const alturas=new Map();let aqui=null,clicou=false;
history.scrollRestoration='manual';
document.addEventListener('click',e=>{if(e.target.closest('a[href^="#/"]'))clicou=true},true);
function mostra(){
 if(!C)return;const p=location.hash.replace(/^#\/?/,'').split('/').map(x=>{try{return decodeURIComponent(x)}catch{return x}}),t=TELAS[p[0]]?p[0]:'';
 aqui=location.hash;$('#zoom').hidden=true;
 $('#ver').replaceChildren(...TELAS[t](p[1]).flat(4).filter(x=>x!=null&&x!==false));
 $('#ver').dataset.rota=location.hash;
 for(const a of document.querySelectorAll('nav a')){const s=a.getAttribute('href').slice(2);if(s===(t==='peca'?'':t))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 document.title=($('#ver h1')?.textContent||'Peças')+' · Torre das Nuvens'}
addEventListener('scroll',()=>{if(aqui!==null&&aqui===location.hash)alturas.set(aqui,scrollY)},{passive:true});
addEventListener('hashchange',()=>{const topo=clicou;clicou=false;mostra();scrollTo(0,topo?0:alturas.get(aqui)||0)});
$('#zoom').onclick=function(e){if(e.target.tagName==='IMG'&&!this.classList.contains('g'))this.classList.add('g');else this.hidden=true};
addEventListener('keydown',e=>{if(e.key==='Escape')$('#zoom').hidden=true});
$('#menu').onclick=()=>{const d=$('#dlg');d.replaceChildren(el('h2',{},S.login),Conta.admin()&&el('p',{class:'peq'},'Pessoas e a chave dos dados ficam no catálogo do Cavaleiro Mago, no menu ⋯.')||'',el('button',{class:'op',onclick:()=>sair()},'Sair desta conta'),el('button',{class:'op',onclick:()=>d.close()},'Fechar'));d.showModal()};

Conta.abre(async()=>{
 const c=$('#carga');c.hidden=false;c.textContent='Carregando…';
 try{C=await lerCatalogo();preparar();c.hidden=true;$('nav').hidden=$('#ver').hidden=false;mostra()}
 catch(e){c.replaceChildren(el('p',{},e.message),e.cod===404&&Conta.admin()?el('p',{class:'peq'},'No GitHub, edite a chave que o Cavaleiro Mago já usa e inclua o repositório cloudspire_catalogo_dados.'):'',el('button',{class:'pri',onclick:()=>location.reload()},'Tentar de novo'),' ',el('button',{onclick:()=>sair()},'Sair'))}});
