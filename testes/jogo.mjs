// Joga na tela, num navegador de verdade, com o Firebase e o GitHub imitados.
// PLAYWRIGHT=/pasta/node_modules/playwright node testes/jogo.mjs [pasta das fotos]
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const AQUI=new URL('..',import.meta.url),DADOS=new URL('../cloudspire_catalogo_dados/',AQUI),FOTOS=process.argv[2];
const TIPO={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const servidor=createServer(async(q,r)=>{let n=new URL(q.url,'http://x').pathname.slice(1);if(!n||n.endsWith('/'))n+='index.html';try{const b=await readFile(new URL(n,AQUI));r.setHeader('content-type',TIPO[n.split('.').pop()]||'text/plain');r.end(b)}catch{r.statusCode=404;r.end()}});
await new Promise(r=>servidor.listen(0,r));const BASE=`http://localhost:${servidor.address().port}/jogo/`;
const C=JSON.parse(await readFile(new URL('catalogo.json',DADOS))),nav=await chromium.launch(),erros=[];
const json=(r,o,status=200)=>r.fulfill({status,json:o,headers:{'access-control-allow-origin':'*'}}),texto=o=>({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{stringValue:v}]))});
async function abre(width,height){
 const cx=await nav.newContext({viewport:{width,height}}),p=await cx.newPage();p.setDefaultTimeout(8000);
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
 // semente fixa, para o teste ser sempre o mesmo
 await p.addInitScript(()=>{const o=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=7,a):o(a)});
 await p.goto(BASE);await p.fill('#c_email','a@b.c');await p.fill('#c_senha','certa1');await p.click('button.pri');await p.waitForSelector('#vInicio:not([hidden])');return p}
const foto=async(p,n)=>{if(!FOTOS)return;await p.waitForTimeout(900);await p.screenshot({path:`${FOTOS}/${n}.png`})};
const cabe=async(p,o)=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sobra para o lado: '+o);
process.on('uncaughtException',async e=>{console.error(e.stack,erros);process.exit(1)});
/** Joga `n` escolhas: pelo mapa quando há um hex só para a opção, senão pelos botões. */
async function joga(p,n,parar=()=>false){let s=5;const r=m=>(s=(s*1103515245+12345)&0x7fffffff)%m;
 for(let i=0;i<n;i++){const t=await p.textContent('#pergunta');if(parar(t)||!await p.$('#ops button'))return i;
  const m=await p.$$('#c_alvos .op:not([aria-label^=Voltar])');if(m.length&&i%2)await m[r(m.length)].press('Enter');else{let b=await p.$$('#ops button:not(.passa)');if(!b.length||i%9===8)b=await p.$$('#ops button');await b[r(b.length)].click()}
  const x=await p.textContent('#vJogo');assert(!/undefined|\[object|NaN|null|false/.test(x),x.slice(0,300))}return n}

const g=await abre(1280,860);await foto(g,'j_inicio');const limpo=async(p,q)=>assert(!/undefined|\[object|NaN|null|false/.test(await p.textContent(q)),q);await limpo(g,'#vInicio');await g.click('button.pri');await g.waitForFunction(()=>document.querySelector('#c_fundo image')?.getAttribute('href'));await foto(g,'j_mapa');for(let i=0;i<4;i++)await g.click('[data-c=mais]');await foto(g,'j_perto');await g.click('[data-c=centro]');
assert.equal(await g.$$eval('#c_fundo image',l=>l.length),6);assert.equal(await g.$$eval('#c_nomes text',l=>new Set(l.map(e=>e.textContent)).size),58,'todo hex tem nome');
await g.click('[data-c=nomes]');assert(await g.isHidden('#c_nomes'),'esconde as coordenadas');assert.equal(await g.getAttribute('[data-c=nomes]','aria-pressed'),'false');await g.reload();await g.click('#vInicio button.pri');assert(await g.isHidden('#c_nomes'),'a escolha fica guardada');await g.click('[data-c=nomes]');assert(await g.isVisible('#c_nomes'));await g.reload();await g.click('#vInicio button.pri');await g.waitForSelector('#vJogo:not([hidden])');
if(await g.$('#novas .temhex')){await g.hover('#novas .temhex');assert.equal(await g.$$eval('.mostra',l=>l.length),1,'a linha do diário acende o hex');await g.hover('#pergunta');assert.equal(await g.$$eval('.mostra',l=>l.length),0)}
await joga(g,14);await foto(g,'j_meio');
const antes=await g.textContent('#pergunta')+await g.textContent('#topo');await g.reload();await g.waitForSelector('#vInicio:not([hidden])');await g.click('button.pri');assert.equal(await g.textContent('#pergunta')+await g.textContent('#topo'),antes,'continuar volta ao mesmo ponto');
await g.click('#mapa',{button:'right',position:{x:300,y:300}});if(await g.isVisible('#dlg')){await limpo(g,'#dlg');await g.click('#dlg button.pri')}
const n=await joga(g,900);assert(n<900,'não acabou');assert.match(await g.textContent('#pergunta'),/cenário|Vitória|vitória|objetivo/);await foto(g,'j_fim');await g.click('#extra button');await g.waitForSelector('#vInicio:not([hidden])');assert.equal(await g.$$eval('#vInicio button',l=>l.length),1);
const c=await abre(390,844);await foto(c,'c_inicio');await cabe(c,'início');await c.click('button.pri');await joga(c,3);await foto(c,'c_mapa');await cabe(c,'partida');await joga(c,5);await foto(c,'c_meio');
await c.evaluate(()=>document.querySelectorAll('#mesa details').forEach(d=>d.open=true));await cabe(c,'mesa aberta');await c.click('.ficha');await foto(c,'c_ficha');
assert.deepEqual(erros,[]);console.log('jogo na tela: tudo certo,',n+14,'escolhas');await nav.close();servidor.close();
