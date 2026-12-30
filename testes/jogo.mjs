// Joga na tela, num navegador de verdade, com o Firebase e o GitHub imitados.
// PLAYWRIGHT=/pasta/node_modules/playwright node testes/jogo.mjs [pasta das fotos]
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {nuvem} from './nuvem.mjs';
import {NOVIDADES} from '../jogo/novidades.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const AQUI=new URL('..',import.meta.url),DADOS=new URL('../cloudspire_catalogo_dados/',AQUI),FOTOS=process.argv[2];
const TIPO={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png',webmanifest:'application/manifest+json'};
const servidor=createServer(async(q,r)=>{let n=new URL(q.url,'http://x').pathname.slice(1);if(!n||n.endsWith('/'))n+='index.html';try{const b=await readFile(new URL(n,AQUI));r.setHeader('content-type',TIPO[n.split('.').pop()]||'text/plain');r.end(b)}catch{r.statusCode=404;r.end()}});
await new Promise(r=>servidor.listen(0,r));const BASE=`http://localhost:${servidor.address().port}/jogo/`;
const C=JSON.parse(await readFile(new URL('catalogo.json',DADOS))),nav=await chromium.launch(),erros=[];
const json=(r,o,status=200)=>r.fulfill({status,json:o,headers:{'access-control-allow-origin':'*'}}),texto=o=>({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{stringValue:v}]))});
async function abre(width,height,ritmo='direto',toque=false,N=nuvem()){
 const cx=await nav.newContext({viewport:{width,height},hasTouch:toque,isMobile:toque}),p=await cx.newPage();p.setDefaultTimeout(8000);
 p.on('pageerror',e=>erros.push(String(e.stack)));p.on('console',m=>{if(m.type()==='error'&&!/40[349]/.test(m.text()))erros.push(m.text())});
 await cx.route(u=>u.protocol==='https:',async r=>{const u=r.request().url();if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  if(u.includes(':signInWithPassword'))return json(r,{localId:'u1',refreshToken:'r',idToken:'i',expiresIn:'3600'});
  if(u.includes('securetoken'))return json(r,{id_token:'i',refresh_token:'r',expires_in:'3600'});
  if(u.endsWith('/pessoas/u1'))return json(r,texto({apelido:'teste',estado:'aprovado'}));
  if(u.endsWith('/segredos/github'))return json(r,texto({repo:'outro/repo',token:'t'}));
  const n=N.atende(u,r.request().method(),r.request().postData());if(n)return json(r,n.o,n.status);
  assert(u.startsWith('https://api.github.com/repos/raavier/cloudspire_catalogo_dados/'),'pedido inesperado: '+u);
  if(u.endsWith('/contents/'))return json(r,[{name:'catalogo.json',sha:'abc'}]);
  if(u.endsWith('/git/blobs/abc'))return json(r,C);
  return r.fulfill({body:await readFile(new URL('img/'+u.split('/img/')[1],DADOS)),headers:{'access-control-allow-origin':'*'}})});
 await p.addInitScript(r=>{localStorage.cs_ritmo??=r},ritmo);
 // semente fixa, para o teste ser sempre o mesmo
 await p.addInitScript(()=>{const o=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=7,a):o(a)});
 await p.goto(BASE);await p.fill('#c_email','a@b.c');await p.fill('#c_senha','certa1');await p.click('button.pri');await p.waitForSelector('#vInicio:not([hidden])');return p}
const foto=async(p,n)=>{if(!FOTOS)return;await p.waitForTimeout(900);await p.screenshot({path:`${FOTOS}/${n}.png`})};
const cabe=async(p,o)=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sobra para o lado: '+o);
process.on('uncaughtException',async e=>{console.error(e.stack,erros);process.exit(1)});
/** Começa ou continua: o cenário novo passa pela abertura. */
const pri=async p=>{await p.click('#vInicio button.pri');if(await p.$('#comeca'))await p.click('#comeca')};
/** Joga `n` escolhas: pelo mapa quando há um hex só para a opção, senão pelos botões. */
async function joga(p,n,parar=()=>false,s=5){const r=m=>(s=(s*1103515245+12345)&0x7fffffff)%m;
 for(let i=0;i<n;i++){const t=await p.textContent('#pergunta');if(parar(t)||!await p.$('#ops button'))return i;
  const m=await p.$$('#c_alvos .op:not([aria-label^=Voltar])');if(m.length&&i%2)await m[r(m.length)].press('Enter');else{let b=await p.$$('#ops button:not(.passa)');if(!b.length||i%9===8)b=await p.$$('#ops button');await b[r(b.length)].click()}
  const x=await p.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300))}return n}

const limpo=async(p,q)=>assert(!/undefined|\[object|NaN|null|false/.test(await p.textContent(q)),q);let n,cenas=0;const tipos=new Set();

// uma partida inteira, sem cenas
const inteira=async()=>{const g=await abre(1280,860);await foto(g,'j_inicio');await limpo(g,'#vInicio');await pri(g);await g.waitForFunction(()=>document.querySelector('#c_fundo image')?.getAttribute('href'));await foto(g,'j_mapa');for(let i=0;i<4;i++)await g.click('[data-c=mais]');await foto(g,'j_perto');await g.click('[data-c=centro]');
assert.equal(await g.$$eval('#c_fundo image',l=>l.length),6);assert.equal(await g.$$eval('#c_nomes text',l=>new Set(l.map(e=>e.textContent)).size),58,'todo hex tem nome');
await g.click('[data-c=nomes]');assert(await g.isHidden('#c_nomes'),'esconde as coordenadas');assert.equal(await g.getAttribute('[data-c=nomes]','aria-pressed'),'false');await g.reload();await pri(g);assert(await g.isHidden('#c_nomes'),'a escolha fica guardada');await g.click('[data-c=nomes]');assert(await g.isVisible('#c_nomes'));await g.reload();await pri(g);await g.waitForSelector('#vJogo:not([hidden])');
if(await g.$('#novas .temhex')){await g.hover('#novas .temhex');assert.equal(await g.$$eval('.mostra',l=>l.length),1,'a linha do diário acende o hex');await g.hover('#pergunta');assert.equal(await g.$$eval('.mostra',l=>l.length),0)}
await joga(g,14);await foto(g,'j_meio');
assert.equal(await g.evaluate(()=>[...document.querySelectorAll('.diario .titulo')].map(e=>e.textContent).join()===[...document.querySelectorAll('.diario .titulo')].map(e=>e.textContent).sort().reverse().join()),true,'wave mais recente em cima');assert(await g.$('.diario li:first-child.titulo'),'o diário abre pelo título da wave atual');
const antes=await g.textContent('#pergunta')+await g.textContent('#topo');await g.reload();await g.waitForSelector('#vInicio:not([hidden])');await pri(g);assert.equal(await g.textContent('#pergunta')+await g.textContent('#topo'),antes,'continuar volta ao mesmo ponto');
await g.click('#mapa',{button:'right',position:{x:300,y:300}});if(await g.isVisible('#dlg')){await limpo(g,'#dlg');await g.click('#dlg button.pri')}
n=await joga(g,900);assert(n<900,'não acabou');assert.match(await g.textContent('#pergunta'),/cenário|Vitória|vitória|objetivo/);await foto(g,'j_fim');await g.click('#extra button');await g.waitForSelector('#vInicio:not([hidden])');assert.equal(await g.$$eval('#vInicio section .partida',l=>l.length),0);assert.equal(await g.$$eval('.terminadas .partida',l=>l.length),1);
 // ao acaso se perde cedo: o motor procura uma partida que chegue à última wave, e a tela a refaz clique a clique
 const {Partida}=await import('../jogo/motor/partida.js');let boa=null;
 for(let k=1;k<4000&&!boa;k++){let x=k*7919;const r=m=>(x=(x*48271)%2147483647)%m,P=new Partida(C,{cenario:'ignition',semente:7}),l=[];while(!P.fim&&l.length<900){const o=P.pedido.opcoes,a=o.map((_,i)=>i).filter(i=>!o[i].passa),c=a.length&&r(9)?a:o.map((_,i)=>i),e=c[r(c.length)];l.push([P.pedido.texto,e]);P.responder(e)}if(P.wave>=4)boa=l}
 assert(boa,'nenhuma partida chegou à wave 4');await pri(g);for(const[t,e]of boa){assert.equal(await g.textContent('#pergunta'),t);await g.click(`#ops [data-i="${e}"]`);if(await g.$(".confirma"))await g.click(".confirma");const x=await g.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300))}n+=boa.length;await g.waitForSelector('#extra button')};
const celular=async()=>{const c=await abre(390,844,'direto',true);await foto(c,'c_inicio');await cabe(c,'início');await pri(c);await joga(c,3);await foto(c,'c_mapa');await cabe(c,'partida');await joga(c,5);await foto(c,'c_meio');
await c.evaluate(()=>document.querySelectorAll('#mesa details').forEach(d=>d.open=true));await cabe(c,'mesa aberta');await c.click('.ficha');await foto(c,'c_ficha')};

// passo a passo: cada acontecimento espera; o fim das cenas mostra a mesa como o motor a deixou
const passos=async()=>{const s=await abre(1280,860,'passo');await pri(s);
const assiste=async()=>{while(await s.$('#cena')){cenas++;tipos.add(await s.$eval('#cena',e=>e.className.match(/t-(\w+)/)[1]));const x=await s.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300));await s.keyboard.press(' ');await s.keyboard.press(' ')}};
await s.waitForSelector('#cena.pronta');assert(await s.isVisible('#segue'));const parada=await s.textContent('#cena .olho span');await s.waitForTimeout(1200);assert.equal(await s.textContent('#cena .olho span'),parada,'a cena espera quem joga');await assiste();
for(let i=0;i<70&&!['mov','tiros','luta'].every(t=>tipos.has(t));i++){const b=await s.$$('#ops button');await b[i%5===4?b.length-1:0].click();await assiste()}
for(const t of ['mov','tiros','luta'])assert(tipos.has(t),'faltou a cena '+t);if(await s.$('#pe button:has-text("Rever")')){await s.click('#pe button:has-text("Rever")');await s.waitForSelector('#cena');await s.keyboard.press('Escape');assert(!await s.$('#cena'))}
const estado=()=>s.$$eval('#c_pecas>g:not(.sai)',l=>l.map(g=>g.getAttribute('class')+g.style.transform+g.textContent).sort().join('|'));const naTela=await estado();await s.reload();await pri(s);assert.equal(await estado(),naTela,'a tela depois das cenas é a da partida guardada');
// ficha ao passar o mouse: no mapa e no painel
await s.mouse.move(5,300);const f=await (await s.$('#c_pecas .ficha-m.ia .aro')).boundingBox();await s.mouse.move(f.x+f.width/2,f.y+f.height/2);await s.waitForSelector('#flutua:not([hidden]) h3');await limpo(s,'#flutua');await foto(s,'j_flutua');await s.mouse.move(5,300);await s.waitForSelector('#flutua',{state:'hidden'});await s.hover('.peao');await s.waitForSelector('#flutua:not([hidden]) h3');
// tabuleiros: todo avanço aparece, com a situação e o efeito; o do inimigo avisa que nada vale
for(const[i,d]of['ia','eu'].entries()){await s.click(`.forca.${d} .tabu-b`);const F=C.faccoes.find(f=>f.nome===C.jogo.ignition[d==='eu'?'jogador':'ia']);assert.equal(await s.$$eval('#dlg .niv',l=>l.length),F.estruturas.flatMap(e=>e.avancos).length);assert.equal(await s.$$eval('#dlg .niv p',l=>l.filter(p=>!p.textContent).length),0);if(!i)assert.match(await s.textContent('#dlg'),/não têm nenhum avanço/);await limpo(s,'#dlg');await foto(s,'j_tabuleiro_'+d);await s.click('#dlg button.pri')}
assert.equal(await s.$$eval('.obra-m',l=>l.length),12);
// unidades: os dois lados, a evolução, e o caminho do avanço até a ficha
await s.click('.forca.eu .tabu-b');await s.click('.troca:has-text("Aegis")');assert.match(await s.textContent('#dlg .uni'),/Aegis.*Lado normal.*Lado ★.*Source Shields.*Assault.*só no ★/s);assert.equal(await s.$$eval('#dlg .num.desce',l=>l.map(e=>e.textContent).join()),'1passos');await foto(s,'j_aegis');await s.click('.volta');assert(await s.$('#dlg .obras'));await s.click('#dlg button.pri');
for(const[d,sim,nao]of[['eu','Kram the Mighty','Awsh'],['ia','Elfinkaze','Keem']]){await s.click(`.forca.${d} .atalhos .tabu-b:last-child`);const l=await s.$$eval('#dlg .uni h3',l=>l.map(e=>e.textContent));assert(l.includes(sim)&&!l.includes(nao),l.join());if(d==='eu')assert.match(await s.textContent('#dlg'),/3 Range → 4 Range/);await limpo(s,'#dlg');await foto(s,'j_unidades_'+d);await s.click('#dlg button.pri')}
// recompensa, revide, peças e grupo
const txt=(id,l=0)=>s.evaluate(async([id,l])=>(await import(new URL('tela/cartao.js',location.href).href)).daPeca(id,l,true).textContent,[id,l]);
assert.match(await txt(279),/Se você derrotar: ganha 1 torre de graça.*Não anda nem ataca/s);assert.match(await txt(323),/ganha 2 Source/);assert.match(await txt(178),/Leva até 2 peças/);
{const a=await txt(175);assert.match(a,/Não leva peças.*embaixo dele pode ir: .*outro Aegis.*Dispatch.*Battleborn/s);assert(!/Forsaken|Source Siege/.test(a),a);assert.match(await txt(173),/ninguém, porque não entra em grupo/);assert.match(await txt(172),/exatamente 1/)}
await s.evaluate(()=>[...document.querySelectorAll('#mesa details')].find(d=>/Waves/.test(d.textContent)).open=true);assert.equal(await s.$$eval('.cara',l=>l.length),C.jogo.ignition.waves.flatMap(w=>w.ia.flat()).length);await s.hover('.cara');await s.waitForSelector('#flutua:not([hidden]) h3');await s.mouse.move(5,300);
await s.click('[data-c=perigo]');assert(await s.$$eval('#c_perigo polygon',l=>l.length)>0)};
// voltar: avisa antes do que é novo, cancela sem gastar a escolha, e desfaz o que não revelou nada
const volta=async(w=1280,h=860)=>{const v=await abre(w,h,'direto',w<860);await pri(v);const st=()=>v.evaluate(()=>JSON.parse(localStorage['cs_partida:teste']||'{"respostas":[]}').respostas.length),tela=async()=>await v.textContent('#pergunta')+await v.textContent('#topo')+await v.textContent('#ops');let avisos=0,voltas=0;
for(let i=0;i<60&&await v.$('#ops button');i++){const k=await st(),q=await tela(),b=await v.$$('#ops button:not(.passa)'),l=b.length?b:await v.$$('#ops button');await l[i%l.length].click();
 if(await v.$('.confirma')){assert.equal(await st(),k);if(!avisos++)await foto(v,'j_confirma'+w);assert(await v.$eval('.confirma',e=>e.getBoundingClientRect().bottom<=innerHeight),'o Confirmar aparece sem rolar');await limpo(v,'#painel');if(avisos%2)await v.keyboard.press('Escape');else await v.click('#ops .passa');assert.equal(await tela(),q,'cancelar não muda nada');await (await v.$$('#ops button:not(.passa)').then(x=>x.length?x:v.$$('#ops button')))[i%l.length].click();await v.click('.confirma');if(await v.$('.desfaz')){assert(await v.isDisabled('.desfaz'));assert.match(await v.textContent('#pe'),/já apareceu: /)}}
 else{const fim=await v.$('#extra button.pri');assert.equal(await st(),fim?0:k+1);if(voltas++%2)await v.keyboard.press('Control+z');else await v.click('.desfaz');assert.equal(await st(),k);assert.equal(await tela(),q,'voltar traz a pergunta de antes');await (await v.$$('#ops button:not(.passa)').then(x=>x.length?x:v.$$('#ops button')))[i%l.length].click();if(voltas===2)await foto(v,'j_volta'+w)}}
assert(avisos>4&&voltas>4,avisos+' '+voltas);console.log(avisos,'avisos,',voltas,'voltas')};
// celular: tocar mostra a ficha e só o botão age
const toque=async()=>{const d=await abre(390,844,'direto',true);await pri(d);for(let i=0;i<60&&!await d.$('.curtas .chip');i++)await (await d.$('#ops button')).click();
const q=await d.textContent('#pergunta'),h=(await d.textContent('.curtas .chip')).slice(0,3);await d.waitForTimeout(500);const cx=await d.$$eval('#c_alvos .op',l=>l.map(e=>{const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})),m=await d.$eval('#mapa',e=>{const r=e.getBoundingClientRect();return[r.x+r.width-60,r.y+r.height]}),[x,y]=cx.find(([x,y])=>x>0&&x<m[0]&&y>50&&y<m[1]);
await d.touchscreen.tap(x,y);await d.waitForSelector('#folha:not([hidden]) .cont button');assert.equal(await d.textContent('#pergunta'),q,'o toque não escolhe sozinho');await foto(d,'c_folha');await cabe(d,'folha');const salvas=()=>d.evaluate(()=>JSON.parse(localStorage['cs_partida:teste']).respostas.length),k0=await salvas();await d.tap('#folha .cont button');if(await d.$('.confirma')){assert.equal(await salvas(),k0,'só vale depois de confirmar');await foto(d,'c_confirma');await cabe(d,'confirmação');await d.tap('.confirma')}assert.equal(await salvas(),k0+1,'o botão escolhe')};
// conta: a partida aparece em outro aparelho, a terminada se revê, a abandonada sai; relatos, estatísticas e novidades
const conta=async()=>{const N=nuvem(),a=await abre(1280,860,'direto',false,N);await a.click('#bNovas');assert.match(await a.textContent('#dlg'),new RegExp('Versão '+NOVIDADES[0].v));await limpo(a,'#dlg');await a.click('#dlg button.pri');assert(!await a.$('#bNovas .bolha'));
await pri(a);await joga(a,8);await a.waitForSelector('#nuvem.conta');const k=[...N.docs.keys()];assert.equal(k.length,1);assert.equal(N.valor(k[0],'login'),'teste');const q=await a.textContent('#pergunta');
const b=await abre(390,844,'direto',true,N);await b.waitForSelector('.partida');await foto(b,'c_conta');await cabe(b,'tela inicial');await b.click('.partida .pri');assert.equal(await b.textContent('#pergunta'),q,'continua no outro aparelho');await joga(b,2);await b.waitForSelector('#nuvem.conta');
// a jogada do aparelho atrasado não apaga a do outro
await joga(a,1);await a.waitForSelector('#dlg[open]');assert.match(await a.textContent('#dlg'),/outro aparelho/);await a.click('#dlg button.pri');assert.equal(await a.textContent('#pergunta'),await b.textContent('#pergunta'));
// relato com a partida, de dentro dela
await a.click('#bRelataJ');await a.click('#rEnvia');assert.match(await a.textContent('#dlg'),/Escreva a mensagem/);await a.fill('#rTexto','A torre não atirou');await foto(a,'j_relato');await a.click('#rEnvia');await a.waitForSelector('#dlg .certa');const r=[...N.docs.keys()].find(k=>k.startsWith('cs_relatos/')),x=JSON.parse(N.valor(r,'json'));assert.equal(N.valor(r,'tipo'),'bug');assert.equal(x.respostas.length,JSON.parse(N.valor(k[0],'json')).respostas.length);assert(x.marca.gates&&x.log.length&&x.config.cenario);await a.waitForSelector('#dlg .relato');await a.click('#dlg button:has-text("Fechar")');
// a resposta aparece na tela inicial
N.docs.get(r).f.resposta={stringValue:'Corrigido na próxima versão'};await a.click('#topo a');await a.waitForSelector('#bRelata .bolha');await a.click('#bRelata');await a.waitForSelector('.resposta');assert.match(await a.textContent('#dlg'),/vai junto|de dentro dela/);await a.click('#dlg button:has-text("Fechar")');assert(!await a.$('#bRelata .bolha'));
await a.click('.partida .pri');await joga(a,900);await a.click('#extra button');await a.waitForSelector('#vInicio:not([hidden]) .terminadas');await a.click('.terminadas summary');await foto(a,'j_terminadas');await a.click('.terminadas .partida button');assert.match(await a.textContent('#pergunta'),/cenário|objetivo|vitória/i);assert(!await a.$('.desfaz'),'terminada não volta');await a.click('#topo a');
await a.click('#bEstat');await a.waitForSelector('#dlg table');assert.match(await a.textContent('#dlg'),/teste/);await limpo(a,'#dlg');await foto(a,'j_estatisticas');await a.click('#dlg button.pri');
a.on('dialog',d=>d.accept());await pri(a);await joga(a,2);await a.click('#topo a');await a.click('.partida .leve');assert(!await a.$('#vInicio section .partida'));
// conta fora do ar: o jogo segue no aparelho
N.cai(true);await pri(a);await joga(a,3);await a.waitForSelector('#nuvem.aparelho',{timeout:9000});await a.reload();await a.waitForSelector('#vInicio .partida');await a.waitForFunction(()=>/só neste aparelho/.test(document.querySelector('#situacao').textContent));N.cai(false);
// a partida única que os apps até a versão 10 guardavam vira uma das outras, uma vez só
const o=await abre(1280,860,'direto',false,nuvem());await o.evaluate(()=>{localStorage['cs_partida:teste']=JSON.stringify({v:1,config:{cenario:'ignition',semente:7,revisao:2},respostas:[],quando:Date.now()-9e6});localStorage['cs_melhor:teste']='{"renown":1}'});for(let i=0;i<2;i++){await o.reload();await o.waitForSelector('.partida')}assert.equal(await o.$$eval('.partida',l=>l.length),1);assert.match(await o.textContent('#vInicio'),/Seu melhor: 1 de/);await o.click('.partida .pri');await joga(o,2);
// torres na lista, com custo e espaço
await a.click('.partida .pri');await a.click('.forca.eu .atalhos .tabu-b:last-child');const t=await a.textContent('#dlg');assert.match(t,/Siege Tower|Dispatch Platform/);assert.match(t,/Custa 6 Source\. Cabe mais 1 peça\. Só depois do avanço/);assert.match(t,/Cabem mais 2 peças/);await limpo(a,'#dlg');await a.$eval('.sub-t',e=>e.scrollIntoView());await foto(a,'j_torres')};
// capítulo 2: abertura com história, regras na íntegra, mapa com earthscapes, e partidas inteiras com e sem cenas
const expansion=async()=>{for(const[w,h]of[[1280,860],[390,844]]){const e=await abre(w,h,'direto',w<860),cel=w<860;await e.waitForSelector('.cenario:nth-of-type(2), .cenario');const cart=e.locator('.cenario',{hasText:'Expansion'});assert.match(await cart.textContent(),/pesquisas em jogo aqui \(1\)/);await cart.locator('button:has-text("Começar")').click();await e.waitForSelector('#dlg.conto');await e.waitForFunction(()=>document.querySelector('.arte')?.naturalWidth>300);
 assert.equal(await e.$$eval('.conto .texto p',l=>l.length),C.jogo.expansion.historia.texto.length);await limpo(e,'#dlg');assert(await e.$eval('#dlg',d=>d.scrollWidth<=d.clientWidth+1),'a abertura não sobra para o lado');await foto(e,'x_historia'+w);await e.$eval('.missao',x=>x.scrollIntoView());await foto(e,'x_missao'+w);
 await e.click('#dlg button:has-text("Regras na íntegra")');assert.equal(await e.$$eval('#dlg section h2',l=>l.length),C.jogo.expansion.integra.length);assert.equal(await e.$$eval('#dlg .wv',l=>l.length),5);await limpo(e,'#dlg');assert(await e.$eval('#dlg',d=>d.scrollWidth<=d.clientWidth+1));await foto(e,'x_regras'+w);await e.$eval('#dlg .wv',x=>x.scrollIntoView());await foto(e,'x_waves'+w);await e.click('#dlg button:has-text("Voltar à história")');await e.click('#comeca');await e.waitForSelector('#vJogo:not([hidden])');
 await e.waitForFunction(()=>[...document.querySelectorAll('#c_fundo image')].every(i=>i.getAttribute('href')));assert.equal(await e.$$eval('#c_fundo image',l=>l.length),2+2+6);assert.equal(await e.$$eval('.posto',l=>l.length),3);assert.equal(await e.$$eval('.papel',l=>l.length),1);assert.equal(await e.$$eval('.obra-m',l=>l.length),12);await foto(e,'x_mapa'+w);await cabe(e,'mapa');
 assert.match(await e.textContent('.objs'),/Faltam .*Você tem 0 de 3.*0 de 1 na fortaleza/s);if(!cel){for(const d of['eu','ia']){await e.click(`.forca.${d} .atalhos .tabu-b:last-child`);const l=await e.$$eval('#dlg .uni h3',l=>l.map(x=>x.textContent));assert(d==='eu'?l.includes('Awsh')&&l.includes('Drang')&&!l.includes('Kram the Mighty'):l.includes('Dywen')&&l.includes('Taproot')&&l.includes('Reetall'),l.join());await limpo(e,'#dlg');await foto(e,'x_unidades_'+d);await e.click('#dlg button.pri');await e.click(`.forca.${d} .tabu-b`);await limpo(e,'#dlg');await e.click('#dlg button.pri')}
  await e.evaluate(()=>document.querySelectorAll('#mesa details').forEach(d=>d.open=true));await limpo(e,'#mesa');await foto(e,'x_mesa');await e.click('#mesa .bHist');await e.waitForSelector('#dlg.conto');assert(!await e.$('#comeca'));await e.click('#dlg button.pri');assert.equal(await e.$eval('#dlg',d=>d.className),'')}
 // partida procurada pelo motor até a wave 5, refeita clique a clique
 const {Partida,REVISAO}=await import('../jogo/motor/partida.js');let boa=null;for(let k=cel?5000:1;!boa&&k<9000;k++){let x=k*7919;const r=m=>(x=(x*48271)%2147483647)%m,P=new Partida(C,{cenario:'expansion',semente:7,revisao:REVISAO,renown:1}),l=[];while(!P.fim&&l.length<900){const o=P.pedido.opcoes,a=o.map((_,i)=>i).filter(i=>!o[i].passa),c=a.length&&r(9)?a:o.map((_,i)=>i),y=c[r(c.length)];l.push([P.pedido.texto,y]);P.responder(y)}if(P.wave>=(cel?3:4))boa=l}
 assert(boa,'nenhuma partida foi longe');const meio=boa.length>>1;for(const[i,[t,y]]of boa.entries()){assert.equal(await e.textContent('#pergunta'),t);if(i===meio)await foto(e,'x_meio'+w);if(!cel&&i===meio){await e.evaluate(()=>[...document.querySelectorAll('.ritmo button')].find(b=>/Passo/.test(b.textContent)).click())}await e.click(`#ops [data-i="${y}"]`);if(await e.$('.confirma'))await e.click('.confirma');for(let q=0;await e.$('#cena')&&q<900;q++){const x=await e.textContent('#cena');assert(!/undefined|\[object|NaN|null|false/.test(x),x);await e.keyboard.press(' ')}const x=await e.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300))}
 await e.waitForSelector('#extra button');await foto(e,'x_fim'+w)}};
// SO=conta,toque roda só essas partes; sem SO, todas ao mesmo tempo.
const PARTES={inteira,celular,passos,toque,volta,voltaCel:()=>volta(390,844),conta,expansion},SO=process.env.SO?.split(',')||Object.keys(PARTES);await Promise.all(SO.map(k=>PARTES[k]()));
assert.deepEqual(erros,[]);console.log(cenas,'cenas:',[...tipos].join(', '));console.log('jogo na tela: tudo certo,',SO.join(' '),(n||0)+14,'escolhas');await nav.close();servidor.close();
