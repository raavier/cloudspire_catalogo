// Joga na tela, num navegador de verdade, com o Firebase e o GitHub imitados.
// PLAYWRIGHT=/pasta/node_modules/playwright node testes/jogo.mjs [pasta das fotos]
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const AQUI=new URL('..',import.meta.url),DADOS=new URL('../cloudspire_catalogo_dados/',AQUI),FOTOS=process.argv[2];
const TIPO={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png',webmanifest:'application/manifest+json'};
const servidor=createServer(async(q,r)=>{let n=new URL(q.url,'http://x').pathname.slice(1);if(!n||n.endsWith('/'))n+='index.html';try{const b=await readFile(new URL(n,AQUI));r.setHeader('content-type',TIPO[n.split('.').pop()]||'text/plain');r.end(b)}catch{r.statusCode=404;r.end()}});
await new Promise(r=>servidor.listen(0,r));const BASE=`http://localhost:${servidor.address().port}/jogo/`;
const C=JSON.parse(await readFile(new URL('catalogo.json',DADOS))),nav=await chromium.launch(),erros=[];
const json=(r,o,status=200)=>r.fulfill({status,json:o,headers:{'access-control-allow-origin':'*'}}),texto=o=>({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{stringValue:v}]))});
async function abre(width,height,ritmo='direto',toque=false){
 const cx=await nav.newContext({viewport:{width,height},hasTouch:toque,isMobile:toque}),p=await cx.newPage();p.setDefaultTimeout(8000);
 p.on('pageerror',e=>erros.push(String(e.stack)));p.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
 await cx.route(u=>u.protocol==='https:',async r=>{const u=r.request().url();if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  if(u.includes(':signInWithPassword'))return json(r,{localId:'u1',refreshToken:'r',idToken:'i',expiresIn:'3600'});
  if(u.includes('securetoken'))return json(r,{id_token:'i',refresh_token:'r',expires_in:'3600'});
  if(u.endsWith('/pessoas/u1'))return json(r,texto({apelido:'teste',estado:'aprovado'}));
  if(u.endsWith('/segredos/github'))return json(r,texto({repo:'outro/repo',token:'t'}));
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
/** Joga `n` escolhas: pelo mapa quando há um hex só para a opção, senão pelos botões. */
async function joga(p,n,parar=()=>false,s=5){const r=m=>(s=(s*1103515245+12345)&0x7fffffff)%m;
 for(let i=0;i<n;i++){const t=await p.textContent('#pergunta');if(parar(t)||!await p.$('#ops button'))return i;
  const m=await p.$$('#c_alvos .op:not([aria-label^=Voltar])');if(m.length&&i%2)await m[r(m.length)].press('Enter');else{let b=await p.$$('#ops button:not(.passa)');if(!b.length||i%9===8)b=await p.$$('#ops button');await b[r(b.length)].click()}
  const x=await p.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300))}return n}

const limpo=async(p,q)=>assert(!/undefined|\[object|NaN|null|false/.test(await p.textContent(q)),q);let n,cenas=0;const tipos=new Set();

// uma partida inteira, sem cenas
const inteira=async()=>{const g=await abre(1280,860);await foto(g,'j_inicio');await limpo(g,'#vInicio');await g.click('button.pri');await g.waitForFunction(()=>document.querySelector('#c_fundo image')?.getAttribute('href'));await foto(g,'j_mapa');for(let i=0;i<4;i++)await g.click('[data-c=mais]');await foto(g,'j_perto');await g.click('[data-c=centro]');
assert.equal(await g.$$eval('#c_fundo image',l=>l.length),6);assert.equal(await g.$$eval('#c_nomes text',l=>new Set(l.map(e=>e.textContent)).size),58,'todo hex tem nome');
await g.click('[data-c=nomes]');assert(await g.isHidden('#c_nomes'),'esconde as coordenadas');assert.equal(await g.getAttribute('[data-c=nomes]','aria-pressed'),'false');await g.reload();await g.click('#vInicio button.pri');assert(await g.isHidden('#c_nomes'),'a escolha fica guardada');await g.click('[data-c=nomes]');assert(await g.isVisible('#c_nomes'));await g.reload();await g.click('#vInicio button.pri');await g.waitForSelector('#vJogo:not([hidden])');
if(await g.$('#novas .temhex')){await g.hover('#novas .temhex');assert.equal(await g.$$eval('.mostra',l=>l.length),1,'a linha do diário acende o hex');await g.hover('#pergunta');assert.equal(await g.$$eval('.mostra',l=>l.length),0)}
await joga(g,14);await foto(g,'j_meio');
assert.equal(await g.evaluate(()=>[...document.querySelectorAll('.diario .titulo')].map(e=>e.textContent).join()===[...document.querySelectorAll('.diario .titulo')].map(e=>e.textContent).sort().reverse().join()),true,'wave mais recente em cima');assert(await g.$('.diario li:first-child.titulo'),'o diário abre pelo título da wave atual');
const antes=await g.textContent('#pergunta')+await g.textContent('#topo');await g.reload();await g.waitForSelector('#vInicio:not([hidden])');await g.click('button.pri');assert.equal(await g.textContent('#pergunta')+await g.textContent('#topo'),antes,'continuar volta ao mesmo ponto');
await g.click('#mapa',{button:'right',position:{x:300,y:300}});if(await g.isVisible('#dlg')){await limpo(g,'#dlg');await g.click('#dlg button.pri')}
n=await joga(g,900);assert(n<900,'não acabou');assert.match(await g.textContent('#pergunta'),/cenário|Vitória|vitória|objetivo/);await foto(g,'j_fim');await g.click('#extra button');await g.waitForSelector('#vInicio:not([hidden])');assert.equal(await g.$$eval('#vInicio button',l=>l.length),1);
 // ao acaso se perde cedo: o motor procura uma partida que chegue à última wave, e a tela a refaz clique a clique
 const {Partida}=await import('../jogo/motor/partida.js');let boa=null;
 for(let k=1;k<4000&&!boa;k++){let x=k*7919;const r=m=>(x=(x*48271)%2147483647)%m,P=new Partida(C,{cenario:'ignition',semente:7}),l=[];while(!P.fim&&l.length<900){const o=P.pedido.opcoes,a=o.map((_,i)=>i).filter(i=>!o[i].passa),c=a.length&&r(9)?a:o.map((_,i)=>i),e=c[r(c.length)];l.push([P.pedido.texto,e]);P.responder(e)}if(P.wave>=4)boa=l}
 assert(boa,'nenhuma partida chegou à wave 4');await g.click('#vInicio button.pri');for(const[t,e]of boa){assert.equal(await g.textContent('#pergunta'),t);await g.click(`#ops [data-i="${e}"]`);if(await g.$(".confirma"))await g.click(".confirma");const x=await g.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300))}n+=boa.length;await g.waitForSelector('#extra button')};
const celular=async()=>{const c=await abre(390,844,'direto',true);await foto(c,'c_inicio');await cabe(c,'início');await c.click('button.pri');await joga(c,3);await foto(c,'c_mapa');await cabe(c,'partida');await joga(c,5);await foto(c,'c_meio');
await c.evaluate(()=>document.querySelectorAll('#mesa details').forEach(d=>d.open=true));await cabe(c,'mesa aberta');await c.click('.ficha');await foto(c,'c_ficha')};

// passo a passo: cada acontecimento espera; o fim das cenas mostra a mesa como o motor a deixou
const passos=async()=>{const s=await abre(1280,860,'passo');await s.click('button.pri');
const assiste=async()=>{while(await s.$('#cena')){cenas++;tipos.add(await s.$eval('#cena',e=>e.className.match(/t-(\w+)/)[1]));const x=await s.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300));await s.keyboard.press(' ');await s.keyboard.press(' ')}};
await s.waitForSelector('#cena.pronta');assert(await s.isVisible('#segue'));const parada=await s.textContent('#cena .olho span');await s.waitForTimeout(1200);assert.equal(await s.textContent('#cena .olho span'),parada,'a cena espera quem joga');await assiste();
for(let i=0;i<70&&!['mov','tiros','luta'].every(t=>tipos.has(t));i++){const b=await s.$$('#ops button');await b[i%5===4?b.length-1:0].click();await assiste()}
for(const t of ['mov','tiros','luta'])assert(tipos.has(t),'faltou a cena '+t);if(await s.$('#pe button:has-text("Rever")')){await s.click('#pe button:has-text("Rever")');await s.waitForSelector('#cena');await s.keyboard.press('Escape');assert(!await s.$('#cena'))}
const estado=()=>s.$$eval('#c_pecas>g:not(.sai)',l=>l.map(g=>g.getAttribute('class')+g.style.transform+g.textContent).sort().join('|'));const naTela=await estado();await s.reload();await s.click('#vInicio button.pri');assert.equal(await estado(),naTela,'a tela depois das cenas é a da partida guardada');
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
const volta=async(w=1280,h=860)=>{const v=await abre(w,h,'direto',w<860);await v.click('#vInicio button.pri');const st=()=>v.evaluate(()=>JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('cs_partida'))]||'{"respostas":[]}').respostas.length),tela=async()=>await v.textContent('#pergunta')+await v.textContent('#topo')+await v.textContent('#ops');let avisos=0,voltas=0;
for(let i=0;i<60&&await v.$('#ops button');i++){const k=await st(),q=await tela(),b=await v.$$('#ops button:not(.passa)'),l=b.length?b:await v.$$('#ops button');await l[i%l.length].click();
 if(await v.$('.confirma')){assert.equal(await st(),k);if(!avisos++)await foto(v,'j_confirma'+w);assert(await v.$eval('.confirma',e=>e.getBoundingClientRect().bottom<=innerHeight),'o Confirmar aparece sem rolar');await limpo(v,'#painel');if(avisos%2)await v.keyboard.press('Escape');else await v.click('#ops .passa');assert.equal(await tela(),q,'cancelar não muda nada');await (await v.$$('#ops button:not(.passa)').then(x=>x.length?x:v.$$('#ops button')))[i%l.length].click();await v.click('.confirma');if(await v.$('.desfaz')){assert(await v.isDisabled('.desfaz'));assert.match(await v.textContent('#pe'),/já apareceu: /)}}
 else{const fim=await v.$('#extra button.pri');assert.equal(await st(),fim?0:k+1);if(voltas++%2)await v.keyboard.press('Control+z');else await v.click('.desfaz');assert.equal(await st(),k);assert.equal(await tela(),q,'voltar traz a pergunta de antes');await (await v.$$('#ops button:not(.passa)').then(x=>x.length?x:v.$$('#ops button')))[i%l.length].click();if(voltas===2)await foto(v,'j_volta'+w)}}
assert(avisos>4&&voltas>4,avisos+' '+voltas);console.log(avisos,'avisos,',voltas,'voltas')};
// celular: tocar mostra a ficha e só o botão age
const toque=async()=>{const d=await abre(390,844,'direto',true);await d.click('button.pri');for(let i=0;i<60&&!await d.$('.curtas .chip');i++)await (await d.$('#ops button')).click();
const q=await d.textContent('#pergunta'),h=(await d.textContent('.curtas .chip')).slice(0,3);await d.waitForTimeout(500);const cx=await d.$$eval('#c_alvos .op',l=>l.map(e=>{const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})),m=await d.$eval('#mapa',e=>{const r=e.getBoundingClientRect();return[r.x+r.width-60,r.y+r.height]}),[x,y]=cx.find(([x,y])=>x>0&&x<m[0]&&y>50&&y<m[1]);
await d.touchscreen.tap(x,y);await d.waitForSelector('#folha:not([hidden]) .cont button');assert.equal(await d.textContent('#pergunta'),q,'o toque não escolhe sozinho');await foto(d,'c_folha');await cabe(d,'folha');const salvas=()=>d.evaluate(()=>JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('cs_partida'))]).respostas.length),k0=await salvas();await d.tap('#folha .cont button');if(await d.$('.confirma')){assert.equal(await salvas(),k0,'só vale depois de confirmar');await foto(d,'c_confirma');await cabe(d,'confirmação');await d.tap('.confirma')}assert.equal(await salvas(),k0+1,'o botão escolhe')};
await Promise.all([inteira(),celular(),passos(),toque(),volta(),volta(390,844)]);
assert.deepEqual(erros,[]);console.log(cenas,'cenas:',[...tipos].join(', '));console.log('jogo na tela: tudo certo,',n+14,'escolhas');await nav.close();servidor.close();
