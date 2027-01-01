// Uso sem internet: guarda no aparelho as músicas que a pessoa escolher, uma a uma ou todas. Quem usa a cópia é sw.js.
// A parte comum (páginas e sons, FIXOS) vem junto com a primeira música. Uma vez por dia, confere se algo mudou no que foi baixado.
const NOME='chorobook-1',DIA=864e5; // o mesmo NOME em sw.js
const FIXOS=['./','musica.html','sobre.html','manifest.webmanifest','favicon.ico','css/base.css','css/lista.css','css/player.css','css/sobre.css',
  'js/tema.js','js/lista.js','js/player.js','js/gravura.js','js/pdf.js','js/offline.js','js/glifos.json',
  'fontes/fontes.json','fontes/garamond-B.ttf','fontes/garamond-I.ttf','fontes/garamond-R.ttf','icones/logo-pdf.jpg','icones/logo.webp','icones/logo-escuro.webp','icones/favicon-96.png','icones/icone-192.png','icones/diego.webp','icones/julia.webp','icones/instrumentos.webp',
  'sons/instrumentos.json','sons/violao.mp3','sons/clarinete.mp3','sons/flauta.mp3','sons/pandeiro.mp3','musicas/index.json','musicas/catalogo.json'];
const BASE=new URL('..',import.meta.url).href,abs=u=>new URL(u,BASE).href;
const le=k=>{try{return localStorage.getItem('choro-offline-'+k)}catch{return null}},guarda=(k,v)=>{try{v===null?localStorage.removeItem('choro-offline-'+k):localStorage.setItem('choro-offline-'+k,v)}catch{}};
const escolhidas=()=>{try{return new Set(JSON.parse(le('musicas'))||[])}catch{return new Set()}};
const baixando=new Set();let todas=null,aviso='';
export const pode='serviceWorker'in navigator&&'caches'in self;
/* '' = não está no aparelho, 'baixando' ou 'sim'; a cada mudança sai o evento offline-mudou */
export const estado=slug=>baixando.has(slug)?'baixando':escolhidas().has(slug)?'sim':'';
export const quantas=()=>escolhidas().size;
const mudou=()=>{mostra();dispatchEvent(new Event('offline-mudou'))};
const anota=(slug,tem)=>{const s=escolhidas();if(tem)s.add(slug);else s.delete(slug);guarda('musicas',JSON.stringify([...s]))};

/* tudo=true confere também o que já está guardado; o que não mudou não é baixado de novo */
async function pega(c,u,tudo){
  const k=abs(u);if(!tudo){const r=await c.match(k);if(r)return r}
  const r=await fetch(k,{cache:'no-cache'});if(!r.ok)throw Error(u+': '+r.status);await c.put(k,r.clone());return r}
const fila=async(us,f)=>{const q=[...us];await Promise.all(Array.from({length:8},async()=>{for(let u;(u=q.shift())!==undefined;)await f(u)}))};
async function comum(c,tudo){
  await fila(FIXOS,u=>pega(c,u,tudo));
  try{ // letra do site; sem ela, o app usa a do aparelho
    const u=document.querySelector('link[href*="fonts.googleapis"]').href;if(await c.match(u)&&!tudo)return;const r=await fetch(u);
    if(r.ok){await c.put(u,r.clone());for(const f of new Set([...(await r.text()).matchAll(/url\((https:[^)]+)\)[^}]*U\+0000/g)].map(m=>m[1])))if(!await c.match(f)){const x=await fetch(f);if(x.ok)await c.put(f,x)}}
  }catch{}}
async function musica(c,slug,tudo){
  const d='musicas/'+slug+'/',m=await(await pega(c,d+'musica.json',tudo)).json();await pega(c,d+'transcricao.txt',tudo);
  for(const v of m.variacoes||[])await pega(c,d+'variacoes/'+v.id+'.txt',tudo)}
const abre=async()=>{try{navigator.storage?.persist?.().catch(()=>{})}catch{}return caches.open(NOME)};
const apaga=async slugs=>{const c=await caches.open(NOME),ds=slugs.map(s=>abs('musicas/'+s+'/'));await Promise.all((await c.keys()).filter(r=>ds.some(d=>r.url.startsWith(d))).map(r=>c.delete(r)))};

/* baixa a música ou, se já está no aparelho, tira; devolve false se não deu */
export async function alterna(slug){
  if(baixando.has(slug))return true;
  if(escolhidas().has(slug)){guarda('tudo',null);anota(slug,false);mudou();await apaga([slug]);return true}
  baixando.add(slug);aviso='';mudou();let ok=true;
  try{const c=await abre();await Promise.all([comum(c),musica(c,slug)]);anota(slug,true);if(!le('dia'))guarda('dia',Date.now())}
  catch(e){console.error(e);ok=false;aviso='Não foi possível baixar. Verifique a conexão.'}
  baixando.delete(slug);mudou();return ok}
async function baixaTodas(){
  if(todas!==null)return;todas=0;aviso='';guarda('tudo',1);mostra();
  try{
    const c=await abre();await comum(c);const ms=await(await pega(c,'musicas/index.json',true)).json();let n=0;
    await fila(ms.map(m=>m.slug),async s=>{await musica(c,s);anota(s,true);todas=Math.floor(100*++n/ms.length);mostra()});
    guarda('dia',Date.now())}
  catch(e){console.error(e);aviso='O download parou no meio. O que já veio está guardado.'}
  todas=null;mudou()}
async function removeTodas(){const s=[...escolhidas()];guarda('tudo',null);guarda('musicas',null);mudou();await apaga(s)}
/* com todas baixadas, as músicas novas do site também entram */
async function confere(){
  const c=await caches.open(NOME);await comum(c,true);const ms=(await(await c.match(abs('musicas/index.json'))).json()).map(m=>m.slug),s=escolhidas();
  await fila(ms.filter(x=>le('tudo')||s.has(x)),async x=>{await musica(c,x,true);if(le('tudo'))anota(x,true)});
  guarda('dia',Date.now());mudou()}

const linha=document.getElementById('offline'),texto=linha?.querySelector('span'),botao=linha?.querySelector('button');
function mostra(){
  if(!linha||!pode)return;const n=quantas(),tudo=le('tudo')&&n&&!aviso;linha.hidden=false;
  texto.textContent=todas!==null?'Baixando todas as músicas: '+todas+'%':aviso||(tudo?'Todas as '+n+' músicas estão neste aparelho, prontas para tocar sem internet.':
    n?n+(n===1?' música neste aparelho, pronta':' músicas neste aparelho, prontas')+' para tocar sem internet.':'Também dá para guardar todas de uma vez (cerca de 3,5 MB).');
  botao.hidden=todas!==null;botao.textContent=tudo?'Remover todas':'Baixar todas';botao.onclick=tudo?removeTodas:baixaTodas}

if(pode)(async()=>{
  if(le('n')&&!le('musicas')){ // quem baixou tudo na primeira versão, que não guardava a lista
    const c=await caches.open(NOME),i=await c.match(abs('musicas/index.json'));if(i){guarda('musicas',JSON.stringify((await i.json()).map(m=>m.slug)));guarda('tudo',1)}guarda('n',null);guarda('quer',null);mudou()}
  mostra();await navigator.serviceWorker.register(abs('sw.js'));
  if(!quantas())return;
  if(!await caches.open(NOME).then(c=>c.match(abs('sons/violao.mp3')))){guarda('musicas',null);guarda('tudo',null);mudou()} // o navegador limpou a cópia
  else if(navigator.onLine&&Date.now()-le('dia')>DIA)await confere()
})().catch(e=>console.error(e));

/* botão Instalar app: o convite do navegador é guardado em tema.js, porque pode chegar antes deste arquivo */
const inst=document.getElementById('instalar');
if(inst){
  const instalado=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||/mac/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1,dica=document.getElementById('dica');
  const ve=()=>{inst.hidden=instalado||!(self.convite||ios)};ve();addEventListener('convite',ve);
  addEventListener('appinstalled',()=>{self.convite=null;ve()});
  inst.onclick=async()=>{
    if(!self.convite){dica.hidden=!dica.hidden;return}
    const c=self.convite;self.convite=null;c.prompt();await c.userChoice;ve()}} // cada convite só vale uma vez; o navegador manda outro se a pessoa desistir
