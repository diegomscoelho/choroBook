// Guarda o app inteiro no aparelho para tocar sem internet: páginas, sons e todas as músicas. Quem usa a cópia é sw.js.
// No app instalado baixa sozinho; no navegador, pelo botão da página inicial. Depois, confere uma vez por dia se algo mudou.
const NOME='chorobook-1',DIA=864e5; // o mesmo NOME em sw.js
const FIXOS=['./','musica.html','manifest.webmanifest','favicon.ico','css/base.css','css/lista.css','css/player.css',
  'js/tema.js','js/lista.js','js/player.js','js/gravura.js','js/pdf.js','js/offline.js','js/glifos.json',
  'icones/logo.webp','icones/logo-escuro.webp','icones/favicon-96.png','icones/icone-192.png',
  'sons/instrumentos.json','sons/violao.mp3','sons/clarinete.mp3','sons/flauta.mp3','musicas/index.json','musicas/catalogo.json'];
const BASE=new URL('..',import.meta.url).href,abs=u=>new URL(u,BASE).href;
const guarda=(k,v)=>{try{localStorage.setItem('choro-offline-'+k,v)}catch{}},le=k=>{try{return localStorage.getItem('choro-offline-'+k)}catch{return null}};
const instalado=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const linha=document.getElementById('offline'),texto=linha?.querySelector('span'),botao=linha?.querySelector('button');
const mostra=(t,b)=>{if(!linha)return;linha.hidden=false;texto.textContent=t;botao.hidden=!b;if(b)botao.textContent=b};

/* baixa o que falta; com tudo=true, confere também o que já está guardado (o que não mudou não é baixado de novo) */
async function baixa(tudo){
  const c=await caches.open(NOME),tem=new Set((await c.keys()).map(r=>r.url));let feitos=0,total=0;
  const pega=async u=>{
    const k=abs(u);if(!tudo&&tem.has(k))return c.match(k);
    const r=await fetch(k,{cache:'no-cache'});if(!r.ok)throw Error(u+': '+r.status);await c.put(k,r.clone());return r};
  const fila=async(us,f)=>{const q=[...us];await Promise.all(Array.from({length:8},async()=>{for(let u;(u=q.shift())!==undefined;){await f(u);feitos++;
    if(!tudo)mostra('Baixando para usar sem internet: '+Math.min(99,Math.floor(100*feitos/total))+'%')}}))};
  const musicas=await(await pega('musicas/index.json')).json();total=FIXOS.length+musicas.length;
  await fila(FIXOS,pega);
  await fila(musicas.map(m=>'musicas/'+m.slug+'/'),async d=>{
    const m=await(await pega(d+'musica.json')).json();await pega(d+'transcricao.txt');
    for(const v of m.variacoes||[])await pega(d+'variacoes/'+v.id+'.txt')});
  try{ // letra do site; sem ela, o app usa a do aparelho
    const u=document.querySelector('link[href*="fonts.googleapis"]').href,r=await fetch(u);
    if(r.ok){await c.put(u,r.clone());for(const f of new Set([...(await r.text()).matchAll(/url\((https:[^)]+)\)[^}]*U\+0000/g)].map(m=>m[1])))if(!await c.match(f)){const x=await fetch(f);if(x.ok)await c.put(f,x)}}
  }catch{}
  guarda('n',musicas.length);guarda('dia',Date.now())}
const pronto=()=>mostra('Pronto para usar sem internet: '+le('n')+' músicas neste aparelho.');
let baixando=false;
async function comeca(){
  if(baixando)return;baixando=true;guarda('quer',1);mostra('Baixando para usar sem internet: 0%');
  try{await navigator.storage?.persist?.()}catch{}
  try{await baixa(false);pronto()}catch(e){console.error(e);mostra('O download parou no meio. O que já veio está guardado.','Continuar')}
  baixando=false}

if('serviceWorker'in navigator&&'caches'in self){
  if(botao)botao.onclick=comeca;
  try{
    await navigator.serviceWorker.register(abs('sw.js'));
    const guardado=le('dia')&&await caches.open(NOME).then(c=>c.match(abs('sons/violao.mp3')));
    if(guardado){pronto();if(navigator.onLine&&Date.now()-le('dia')>DIA)baixa(true).then(pronto).catch(()=>{})}
    else if(navigator.onLine&&(instalado||le('quer')))comeca();
    else mostra('Para tocar sem internet, baixe tudo neste aparelho (cerca de 3,5 MB).','Baixar')
  }catch(e){console.error(e)}
}
