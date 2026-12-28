// Abre o app num navegador de verdade, com o Firebase e o GitHub imitados, e passa por todas as telas.
// Precisa de ../cloudspire_catalogo_dados e do Playwright: PLAYWRIGHT=/pasta/node_modules/playwright node testes/navegador.mjs [pasta das fotos]
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const AQUI=new URL('..',import.meta.url),DADOS=new URL('../cloudspire_catalogo_dados/',AQUI),FOTOS=process.argv[2];
const TIPO={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const servidor=createServer(async(q,r)=>{const n=new URL(q.url,'http://x').pathname.slice(1)||'index.html';try{const b=await readFile(new URL(n,AQUI));r.setHeader('content-type',TIPO[n.split('.').pop()]||'text/plain');r.end(b)}catch{r.statusCode=404;r.end()}});
await new Promise(r=>servidor.listen(0,r));const BASE=`http://localhost:${servidor.address().port}/`;
const C=JSON.parse(await readFile(new URL('catalogo.json',DADOS)));
const nav=await chromium.launch(),erros=[];let semRepo=false,pedidos=0;
const json=(r,o,status=200)=>r.fulfill({status,json:o,headers:{'access-control-allow-origin':'*'}}),texto=o=>({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{stringValue:v}]))});
async function abre(largura,altura){
 const cx=await nav.newContext({viewport:{width:largura,height:altura},deviceScaleFactor:1}),p=await cx.newPage();p.setDefaultTimeout(5000);
 p.on('pageerror',e=>erros.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/404|400/.test(m.text()))erros.push(m.text())});
 await cx.route(u=>u.protocol==='https:',async r=>{const u=r.request().url();if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  if(u.includes(':signInWithPassword'))return JSON.parse(r.request().postData()).password==='certa1'?json(r,{localId:'u1',refreshToken:'r',idToken:'i',expiresIn:'3600'}):json(r,{error:{message:'INVALID_LOGIN_CREDENTIALS'}},400);
  if(u.includes('securetoken'))return json(r,{id_token:'i',refresh_token:'r',expires_in:'3600'});
  if(u.endsWith('/pessoas/u1'))return json(r,texto({apelido:'teste',estado:'aprovado'}));
  if(u.endsWith('/segredos/github'))return json(r,texto({repo:'outro/repo',token:'t'}));
  assert(u.startsWith('https://api.github.com/repos/raavier/cloudspire_catalogo_dados/'),'pedido inesperado: '+u);
  if(semRepo)return json(r,{},404);
  if(u.endsWith('/contents/'))return json(r,[{name:'catalogo.json',sha:'abc'}]);
  if(u.endsWith('/git/blobs/abc'))return json(r,C);
  pedidos++;return r.fulfill({body:await readFile(new URL('img/'+u.split('/img/')[1],DADOS)),headers:{'access-control-allow-origin':'*'}})});
 return p}
async function entra(p){await p.goto(BASE);await p.fill('#c_email','a@b.c');await p.fill('#c_senha','certa1');await p.click('button.pri');await p.waitForSelector('#ver:not([hidden])')}
process.on('uncaughtException',async e=>{console.error(e.message,erros);for(const c of nav.contexts())for(const p of c.pages())console.error(p.url(),(await p.textContent('body').catch(()=>'')).slice(0,300));process.exit(1)});
const foto=async(p,n)=>{if(!FOTOS)return;await p.waitForTimeout(700);await p.screenshot({path:`${FOTOS}/${n}.png`})};
const cabe=async(p,onde)=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sobra para o lado: '+onde);

const p=await abre(390,844);
await p.goto(BASE);await p.fill('#c_email','a@b.c');await p.fill('#c_senha','errada');await p.click('button.pri');await p.waitForFunction(()=>document.querySelector('.errada').textContent.includes('incorretos'));await foto(p,'entrar');
await entra(p);await p.waitForFunction(()=>document.querySelector('.cel img')?.naturalWidth>0);await foto(p,'pecas');await cabe(p,'peças');
assert.match(await p.textContent('.chip'),new RegExp(`\\(${C.pecas.length+C.cartas.length+C.ilhas.length+C.earthscapes.length+C.dados.length+C.apoio.length}\\)`));
// busca, filtro e volta à mesma altura
await p.fill('input[type=search]','aegis');assert.deepEqual(await p.$$eval('.cel',l=>l.map(e=>e.textContent)),['AegisMinion · Brawnen','Grafted AegisMinion · The Graft']);
await p.fill('input[type=search]','');await p.selectOption('select','Harbinger');await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(150);const y=await p.evaluate(()=>scrollY);
const alvo=await p.evaluateHandle(()=>[...document.querySelectorAll('.cel')].find(e=>{const t=e.getBoundingClientRect().top;return t>150&&t<600}));await alvo.click();await p.waitForSelector('.cartao');assert.equal(await p.evaluate(()=>scrollY),0);
await p.goBack();await p.waitForSelector('.grade');assert.equal(await p.evaluate(()=>scrollY),y,'voltar perde a altura');
// todas as páginas abrem, sem erro, sem "undefined" e sem sobrar para o lado
const rotas=[...['pecas','cartas','ilhas','earthscapes','dados','apoio'].flatMap(k=>C[k].map(x=>'peca/'+x.id)),'faccoes',...C.faccoes.map(f=>'faccoes/'+encodeURIComponent(f.nome)),'talentos',...Object.keys(C.talentos).map(t=>'talentos/'+encodeURIComponent(t)),'regras','cenarios'];
const visita=async(p,l)=>{for(const r of l){await p.evaluate(h=>{location.hash='#/'+h},r);await p.waitForFunction(h=>location.hash==='#/'+h&&document.querySelector('#ver').dataset.rota===location.hash,r);
 const t=await p.textContent('#ver');assert(!/undefined|\[object|NaN|null|ão encontrad/.test(t),r+': '+(/.{0,40}(undefined|\[object|NaN|null|ão encontrad).{0,40}/.exec(t)||[''])[0]);await cabe(p,r)}};
await Promise.all([0,1,2,3].map(async n=>{const q=await abre(360,800);await entra(q);await visita(q,rotas.filter((_,i)=>i%4===n))}));
await visita(p,['cenarios']);
assert.equal(await p.$$eval('.lista>li',l=>l.length),C.cenarios.length);
for(const[r,n]of[['peca/177','minion'],['peca/170','spire'],['peca/34','reliquia'],['peca/513','ilha'],['faccoes','faccoes'],['faccoes/Keel','faccao'],['talentos','talentos'],['regras','regras'],['cenarios','cenarios']]){await p.evaluate(h=>{location.hash='#/'+h;scrollTo(0,0)},r);await foto(p,n)}
await p.evaluate(()=>{location.hash='#/peca/177'});await p.waitForSelector('.cartao>img[src]');await p.click('.cartao>img');await p.waitForSelector('#zoom:not([hidden])');await p.keyboard.press('Escape');assert(await p.isHidden('#zoom'));
// português por padrão, original a pedido, e a escolha fica guardada
const tt=C.talentos.Armored;await p.evaluate(()=>{location.hash='#/talentos/Armored'});await p.waitForFunction(x=>document.querySelector('.cartao p')?.textContent===x,tt.pt);
await p.click('.lingua');assert.equal(await p.textContent('.cartao p'),tt.texto);await p.reload();await p.waitForSelector('.lingua');assert.equal(await p.textContent('.cartao p'),tt.texto);
await p.click('.lingua');assert.equal(await p.textContent('.cartao p'),tt.pt);
await p.evaluate(()=>{location.hash='#/peca/177'});
// recarregar usa o que ficou guardado
await p.reload();await p.waitForSelector('.cartao>img[src]');const antes=pedidos;await p.reload();await p.waitForSelector('.cartao>img[src]');assert.equal(pedidos,antes,'a imagem foi baixada de novo');
const g=await abre(1280,900);await entra(g);await foto(g,'pc_pecas');await g.evaluate(()=>{location.hash='#/faccoes/Brawnen'});await foto(g,'pc_faccao');await g.evaluate(()=>{location.hash='#/peca/177'});await foto(g,'pc_minion');
semRepo=true;const s=await abre(390,844);await s.goto(BASE);await s.fill('#c_email','a@b.c');await s.fill('#c_senha','certa1');await s.click('button.pri');await s.waitForFunction(()=>/ainda não alcança/.test(document.querySelector('#carga').textContent));
assert.deepEqual(erros,[]);console.log('tudo certo:',rotas.length,'páginas');await nav.close();servidor.close();
