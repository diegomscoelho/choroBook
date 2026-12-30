// Player compartilhado: a música vem de musicas/<slug>/ (?m=slug), montada em gravura.js; os sons, de sons/.
import{montar,midi,tons,juntar,PAUTAS}from'./gravura.js';
import{pdf}from'./pdf.js';
import{pode,estado,alterna}from'./offline.js';
const $=i=>document.getElementById(i),slug=new URLSearchParams(location.search).get('m')||'',dir='musicas/'+slug+'/';
const ler=async(u,como='json')=>{const r=await fetch(u);if(!r.ok)throw Error(u+': '+r.status);return r[como]()};
if(pode){const b=$('off'),pinta=()=>{const e=estado(slug);b.dataset.e=e;b.setAttribute('aria-pressed',e==='sim');b.title=e==='sim'?'No aparelho; toque para tirar':e?'Baixando…':'Baixar para tocar sem internet'};
  addEventListener('offline-mudou',pinta);pinta();b.onclick=async()=>{const ok=await alterna(slug);$('msg').textContent=!ok?'Não foi possível baixar. Verifique a conexão.':estado(slug)?'Pronta para tocar sem internet neste aparelho.':'Tirada deste aparelho.'}}
let D,INST,refaz,VAR=[],usa={},META,semCifra=false; // usa: variação escolhida em cada pauta (melodia, baixo, cifra); sem ela, a versão base
/* andamento, trecho e tom são guardados por música; o resto vale para todas */
const KEY=k=>'choro-'+(['bpm','la','lb','tom'].includes(k)?slug+'-':'')+k;
const ls={get(k,d){try{return localStorage.getItem(KEY(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(KEY(k),v)}catch{}}};
/* leitura: muda só o desenho da partitura (ver VISTA, em gravura.js) */
const LETRA=[80,240,20],vista={letra:1,porLinha:0,sib:ls.get('sib')==='1',cifraSib:ls.get('cifrasib')==='1',fa:ls.get('fa')==='1',ver:[...'mcb'].filter(k=>ls.get('partes','mcb').includes(k)).join('')||'mcb'};
{const l=+ls.get('letra',100),n=+ls.get('linha',0);if(l>=LETRA[0]&&l<=LETRA[1])vista.letra=l/100;if(n>=1&&n<=8&&n%1===0)vista.porLinha=n}
const guarda={get(p){try{return localStorage.getItem('choro-'+slug+'-var-'+p)||''}catch{return''}},set(p,v){try{localStorage.setItem('choro-'+slug+'-var-'+p,v)}catch{}}};
try{if(!/^[a-z0-9-]+$/.test(slug))throw Error('slug');const[meta,txt,glifos,inst]=await Promise.all([ler(dir+'musica.json'),ler(dir+'transcricao.txt','text'),ler('js/glifos.json'),ler('sons/instrumentos.json')]);INST=inst;META=meta;
  VAR=await Promise.all((meta.variacoes||[]).map(async v=>({...v,txt:await ler(dir+'variacoes/'+v.id+'.txt','text')})));
  for(const p of PAUTAS)if(VAR.some(v=>v.pautas.includes(p)&&v.id===guarda.get(p)))usa[p]=guarda.get(p);
  // base sem nenhuma cifra: a cifra é a da primeira variação que a traz, e a base não entra no seletor de cifra
  semCifra=VAR.some(v=>v.pautas.includes('cifra'))&&txt.split(/\r?\n/).filter(l=>/^\d+\s*\|/.test(l)).every(l=>['','-'].includes((l.split('|')[3]||'').trim()));
  if(semCifra)usa.cifra??=VAR.find(v=>v.pautas.includes('cifra')).id;
  // semBase: a partitura original ainda não chegou; abre com a primeira variação de cada pauta, e a base vazia não entra nos seletores
  if(meta.semBase)for(const p of PAUTAS)usa[p]??=VAR.find(v=>v.pautas.includes(p))?.id;
  refaz=s=>montar(meta,juntar(txt,PAUTAS.filter(p=>usa[p]).map(p=>({pauta:p,txt:VAR.find(v=>v.id===usa[p]).txt}))),glifos,s,vista);try{D=refaz(0)}catch(e){if(!PAUTAS.some(p=>usa[p]))throw e;usa={};D=refaz(0)}}
catch(e){
  // endereço antigo, de quando a mesma música tinha mais de uma entrada
  if(!e.transcricao){const m=(await ler('musicas/index.json').catch(()=>[])).find(m=>m.antigos?.includes(slug));if(m){location.replace('musica.html?m='+m.slug);await new Promise(()=>{})}}
  $('titulo').textContent=e.transcricao?'Erro na transcrição':navigator.onLine?'Música não encontrada':'Música não baixada';if(!e.transcricao&&!navigator.onLine)$('erro').textContent='Você está sem internet, e esta música não está neste aparelho. Com internet, baixe-a pelo botão Offline.';if(e.transcricao)$('erro').textContent=e.message;$('erro').hidden=false;throw e}
document.title=D.titulo+' · Choro Book';$('titulo').textContent=D.titulo;$('sub').textContent=[D.compositor,D.genero,...(META.tags||[])].filter(Boolean).join(' · ');
const arquivo=(x,type)=>URL.createObjectURL(new Blob([x],{type}));
const PARTES=[['m','melodia'],['c','cifra'],['b','baixaria']];
let folha={};
function arquivos(tom=''){
  for(const u of[folha.larga,folha.estreita,folha.mid])if(u)URL.revokeObjectURL(u);
  folha={larga:arquivo(D.larga,'image/svg+xml'),estreita:arquivo(D.estreita,'image/svg+xml'),mid:arquivo(midi(D),'audio/midi')};$('mid').href=folha.mid;arquivo.nome=[slug,...new Set(PAUTAS.map(p=>usa[p]).filter(Boolean))].join('-')+(tom&&'-'+tom.replace('#','s'));$('mid').download=arquivo.nome+'.mid'}
arquivos();
/* PDF feito na hora, com a versão e o tom escolhidos */
$('pdf').onclick=async()=>{
  const b=$('pdf');if(b.disabled)return;b.disabled=true;
  try{
    const nome=p=>VAR.find(v=>v.id===usa[p])?.nome||META.versao||'original',ps=[['melodia','melodia'],['baixo','baixaria'],['cifra','cifra']].filter(([,r])=>vista.ver.includes(r[0])).map(([p,r])=>[r,nome(p)]);
    const tom=+$('tom').value?tons(D.tom).find(t=>t[0]===+$('tom').value)[1]:D.tom,uma=ps.every(x=>x[1]===ps[0][1]);
    const sib=vista.sib&&[vista.ver.includes('m')&&'melodia',vista.cifraSib&&vista.ver.includes('c')&&'cifras'].filter(Boolean).join(' e ');
    const linha=!VAR.length?META.fonte:uma?'Versão: '+ps[0][1]:ps.map(([r,n])=>r+': '+n).join(' · ').replace(/^./,x=>x.toUpperCase());
    const u=arquivo(await pdf(D.folhas,{titulo:D.titulo,autor:D.compositor,sub:[D.genero,'tom: '+tom,sib&&sib+' em Si♭',Math.round(D.bpm*rate/100)+' bpm'].filter(Boolean).join(' · '),linha}),'application/pdf');
    const a=document.createElement('a');a.href=u;a.download=arquivo.nome+(vista.ver==='mcb'?'':'-'+PARTES.filter(([k])=>vista.ver.includes(k)).map(x=>x[1]).join('-'))+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);$('msg').textContent=''}
  catch(e){console.error(e);$('msg').textContent='Não foi possível gerar o PDF.'}finally{b.disabled=false}};
for(const i of['corpo','dock','mid','pdf',...pode?['off']:[]])$(i).hidden=false;
const TC=D.tempos||2;let MAX=Math.max(...D.bars); // tempos por compasso, último compasso
const NN=['Dó','Dó♯','Ré','Mi♭','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Si♭','Si'];
const ICON={play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>',pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>'};
/* canais: melodia, baixaria (violão de 7 cordas), cifra, pandeiro */
const CH={m:{n:'Melodia',c:'#c8371f',t:'#fff',pan:.18,g:.9},b:{n:'Baixaria',c:'#0b8280',t:'#fff',pan:-.25,g:1.3},c:{n:'Cifra',c:'#f3bd5b',t:'#32101b',pan:.3,g:.64},p:{n:'Pandeiro',c:'#8a5a9e',t:'#fff',pan:0,g:.68}};
for(const k in CH){const v=+ls.get('w'+k,80);CH[k].vol=v>=0&&v<=100?v:80;CH[k].on=ls.get('o'+k,'1')!=='0'}
let beats;const contaTempos=()=>{beats=[];D.bt.forEach((t,i)=>{if(i||!D.off)for(let k=0;k<D.tb[i];k++)beats.push([t+k,k?0:1])})};contaTempos();

/* ---------- som: gravações reais, uma por nota ou a cada poucas notas ---------- */
let AC=null,out=null,live=[],bank={},mel=ls.get('mel','clarinete');if(!INST[mel])mel='clarinete';
const load=n=>bank[n]??=(async()=>{
  const r=await fetch('sons/'+n+'.mp3');if(!r.ok)throw Error(r.status);const raw=await r.arrayBuffer(),c=new(self.OfflineAudioContext||self.webkitOfflineAudioContext)(1,1,44100);
  const a=await new Promise((ok,no)=>{const p=c.decodeAudioData(raw,ok,no);p?.catch?.(no)}),x=a.getChannelData(0),sr=a.sampleRate;
  return INST[n].map(([m,t,d])=>{const i0=Math.floor((t+.03)*sr),i1=Math.min(x.length,Math.floor((t+d)*sr));let i=i0;while(i<i0+.2*sr&&Math.abs(x[i])<.012)i++;return{m,buf:a,at:Math.max(0,i/sr-.002),end:i1/sr-.02}})})().catch(e=>{delete bank[n];throw e});
let set={};
const ready=async()=>{const[g,m,p]=await Promise.all([load('violao'),load(mel),load('pandeiro')]);set={m,b:g,c:g,p}};
const level=k=>{const x=CH[k];return x.on?x.g*(k==='m'?MG[mel]:1)*(x.vol/80)**2:0},MG={clarinete:1.8,flauta:1.7,violao:.95};
function rack(c){
  const o={end:c.createGain()},cp=c.createDynamicsCompressor();cp.threshold.value=-12;cp.ratio.value=3;o.end.connect(cp);const lim=c.createDynamicsCompressor();lim.threshold.value=-4;lim.knee.value=2;lim.ratio.value=20;lim.attack.value=.002;lim.release.value=.12;cp.connect(lim);lim.connect(c.destination);
  const L=Math.floor(c.sampleRate*1.3),ir=c.createBuffer(2,L,c.sampleRate);let r=7;
  for(let k=0;k<2;k++){const a=ir.getChannelData(k);let z=0;for(let j=0;j<L;j++){r=(r*16807)%2147483647;z+=.35*((r/2147483647-.5)-z);a[j]=z*Math.exp(-j/(c.sampleRate*.24))}}
  const cv=c.createConvolver(),w=c.createGain();cv.buffer=ir;w.gain.value=.2;o.end.connect(cv);cv.connect(w);w.connect(cp);
  for(const k in CH){const g=c.createGain(),p=c.createStereoPanner(),e=c.createBiquadFilter();g.gain.value=level(k);p.pan.value=CH[k].pan;e.type='highpass';e.frequency.value=k==='m'?120:35;(k==='c'?caixa(c,g,o.end):g).connect(e);e.connect(p);p.connect(o.end);o[k]=g}
  o.end.gain.value=1.05;return o}
/* violão da cifra: ressonâncias do ar e do tampo, um pouco de brilho e um eco curtíssimo do outro lado, que dá largura */
function caixa(c,entra,fim){
  let s=entra;for(const[f,q,db]of[[108,1.4,4],[215,1.1,2],[480,1,-2],[2700,.8,3]]){const x=c.createBiquadFilter();x.type='peaking';x.frequency.value=f;x.Q.value=q;x.gain.value=db;s.connect(x);s=x}
  const at=c.createDelay(.05),v=c.createGain(),pn=c.createStereoPanner();at.delayTime.value=.013;v.gain.value=.3;pn.pan.value=-.5;s.connect(at);at.connect(v);v.connect(pn);pn.connect(fim);return s}
let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647-.5;
/* pandeiro: quatro gravações de cada toque, sem repetir a anterior; tempo, força e timbre variam um pouco, como na mão */
const jaFoi={};
function golpe(c,o,m,at,v,S){
  const vs=S.filter(x=>x.m===m);let i=Math.floor((rnd()+.5)*(vs.length-1));if(i>=(jaFoi[m]??9))i++;i=Math.min(i,vs.length-1);jaFoi[m]=i;
  const z=vs[i],s=c.createBufferSource(),g=c.createGain();s.buffer=z.buf;s.playbackRate.value=1+rnd()*.012;g.gain.value=v*(1+rnd()*.26);
  at=Math.max(c.currentTime,at+rnd()*.012);s.connect(g);g.connect(o);s.start(at,z.at,z.end-z.at);return s}
/* mão direita na cifra: o polegar é cheio e escuro; indicador, médio e anelar entram um logo depois do outro, mais claros, com o estalo da unha.
   A mesma nota sai ora de uma gravação, ora da vizinha, para a batida não soar repetida */
let unha=null;
function dedilha(c,o,m,at,dur,v,dedo,espalha,S){
  const perto=S.filter(x=>Math.abs(x.m-m)<1.6),z=perto.length?perto[Math.floor((rnd()+.5)*.999*perto.length)]:S.reduce((a,x)=>Math.abs(x.m-m)<Math.abs(a.m-m)?x:a);
  const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter(),taxa=2**((m-z.m)/12),max=(z.end-z.at)/taxa,len=Math.min(max-.05,dur),solta=dedo?.045:.07;
  at+=(dedo?(dedo-1)*(espalha?.022:.005):0)+Math.max(0,rnd()*.008);v*=1+rnd()*.16;v*=dedo===3?1.12:dedo?1.04:.68;
  s.buffer=z.buf;s.playbackRate.value=taxa*(1+rnd()*.002);f.type='lowpass';f.frequency.value=dedo?3200+v*7500:1500+v*3200;
  g.gain.setValueAtTime(v,at);g.gain.setValueAtTime(v,at+len);g.gain.setTargetAtTime(0,at+len,solta);
  s.connect(f);f.connect(g);g.connect(o);s.start(at,z.at);s.stop(at+Math.min(max,len+solta*7));
  if(dedo){ // estalo da unha na corda
    if(!unha||unha.sampleRate!==c.sampleRate){unha=c.createBuffer(1,Math.floor(c.sampleRate*.02),c.sampleRate);const a=unha.getChannelData(0);let r=11;for(let i=0;i<a.length;i++){r=(r*16807)%2147483647;a[i]=(r/2147483647-.5)*Math.exp(-i/(c.sampleRate*.0035))}}
    const u=c.createBufferSource(),b=c.createBiquadFilter(),w=c.createGain();u.buffer=unha;b.type='bandpass';b.frequency.value=2300+dedo*350;b.Q.value=.9;w.gain.value=v*.09;u.connect(b);b.connect(w);w.connect(o);u.start(at)}
  return s}
function hit(c,o,m,at,dur,v,k,S=set[k],n4,n5){
  if(k==='p')return golpe(c,o,m,at,v,S);
  if(k==='c')return dedilha(c,o,m,at,dur,v,n4,n5,S);
  const wind=k==='m'&&mel!=='violao',n=m+(k==='m'&&mel==='flauta'?12:0);let z=S[0];for(const x of S)if(Math.abs(x.m-n)<Math.abs(z.m-n))z=x;
  const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter(),rate=2**((n-z.m)/12),max=(z.end-z.at)/rate;
  at+=Math.max(0,rnd()*.008);v*=1+rnd()*.12;s.buffer=z.buf;s.playbackRate.value=rate;f.type='lowpass';f.frequency.value=wind?3500+v*7000:2200+v*v*11000;
  const len=Math.min(max-.05,wind?Math.max(.05,dur*.94):dur),rel=wind?.02:.06;
  g.gain.setValueAtTime(v,at);if(wind&&len>.35){g.gain.linearRampToValueAtTime(v*.86,at+len)}else g.gain.setValueAtTime(v,at+len);g.gain.setTargetAtTime(0,at+len,rel);
  s.connect(f);f.connect(g);g.connect(o);s.start(at,z.at);s.stop(at+Math.min(max,len+rel*7));return s}
function tick(at,v){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=v?1760:1175;g.gain.setValueAtTime(v?.16:.09,at);g.gain.exponentialRampToValueAtTime(.0008,at+.05);o.connect(g);g.connect(out.end);o.start(at);o.stop(at+.06);return o}
function levels(){for(const k in CH){const x=CH[k];if(out)out[k].gain.setTargetAtTime(level(k),AC.currentTime,.015);$('o'+k).setAttribute('aria-pressed',x.on);$('d'+k)?.classList.toggle('off',level(k)===0);ls.set('w'+k,x.vol);ls.set('o'+k,x.on?1:0)}}
$('mix').innerHTML=Object.entries(CH).map(([k,x])=>'<div style="--c:'+x.c+';--t:'+x.t+'"><button class="on" id="o'+k+'">'+x.n+'</button><input type="range" id="v'+k+'" min="0" max="100" value="'+x.vol+'" aria-label="Volume: '+x.n+'"></div>').join('');
for(const k in CH){$('o'+k).onclick=()=>{CH[k].on=!CH[k].on;levels()};$('v'+k).oninput=e=>{CH[k].vol=+e.target.value;levels()}}

/* ---------- braços e tablatura: opcionais, com digitação sugerida ---------- */
/* ver: '' (escondido), 'braco' ou 'tab'; cordas: da mais grave à mais aguda */
const BR={m:{id:'neckm',cordas:()=>[55,62,69,76],cor:'#e4573d',par:true,modos:['braco']},b:{id:'neck',cordas:()=>[+$('low').value,40,45,50,55,59,64],cor:'#1fb5b0',modos:['braco','tab']}};
for(const k in BR){const v=ls.get('ver'+k,'');BR[k].ver=BR[k].modos.includes(v)?v:''}
function finger(k){
  const S=BR[k].cordas(),A=D[k],fing=[];let prev=[],bk=[];
  A.forEach((n,i)=>{const c=[];let nota=n[2];while(nota<S[0])nota+=12;while(nota>S.at(-1)+12)nota-=12; // fora do braço: mostra na oitava que cabe
    S.forEach((o,s)=>{const f=nota-o;if(f>=0&&f<=12)c.push({s,f})});const gap=i?n[0]-A[i-1][0]:9;
    const cur=c.map(x=>{let b=1e9,bj=0,bh=2;const own=(x.f>5?(x.f-5)*.7:0)+(x.f?.15:0);if(!prev.length)return{...x,h:x.f||2,cost:own,j:0};
      prev.forEach((p,j)=>{const h=x.f?Math.max(Math.min(p.h,x.f),x.f-3,1):p.h,k=p.cost+own+Math.abs(h-p.h)*(gap<.6?1.1:.6)+Math.abs(x.s-p.s)*.12+(gap<1e-3&&x.s===p.s?40:0);if(k<b){b=k;bj=j;bh=h}});return{...x,h:bh,cost:b,j:bj}}); // notas juntas: cada uma na sua corda
    bk.push(cur);prev=cur});
  let j=prev.reduce((m,x,i)=>x.cost<prev[m].cost?i:m,0);for(let i=bk.length-1;i>=0;i--){fing[i]=bk[i][j];j=bk[i][j].j}
  return fing}
function neck(k){
  const B0=BR[k],v=$(B0.id),W=v.clientWidth||700,H=v.clientHeight||90,n=B0.cordas().length,L=30,T=6,B=H-16,fx=f=>L+(W-L-8)*f/12,sy=s=>B-6-(B-T-12)*s/(n-1);
  let h='<rect x="'+L+'" y="'+T+'" width="'+(W-L-8)+'" height="'+(B-T)+'" fill="#1d090f"/>';
  for(let f=1;f<=12;f++)h+='<path d="M'+fx(f)+' '+T+'V'+B+'" stroke="#c9b59a" stroke-width="1.6"/>';
  for(const f of[3,5,7,9,12])h+='<text x="'+(fx(f)+fx(f-1))/2+'" y="'+(H-3)+'" text-anchor="middle" font-size="13" fill="#e6c6a0">'+f+'</text>';
  h+='<rect x="'+(L-4)+'" y="'+T+'" width="4" height="'+(B-T)+'" fill="#fdf3dd"/>';
  for(let s=0;s<n;s++)for(const d of B0.par?[-1.5,1.5]:[0])h+='<path d="M'+(L-4)+' '+(sy(s)+d)+'H'+(W-8)+'" stroke="'+(s<(B0.par?2:4)?'#d8a958':'#f6ead8')+'" stroke-width="'+(B0.par?1.3-s*.15:2.6-s*.28)+'"/>';
  v.innerHTML=h+'<g></g>';B0.geo=[fx,sy,L]}
const juntas=(k,i)=>{const A=D[k],o=[i];while(i>0&&A[i-1][0]>A[i][0]-1e-3)o.push(--i);return o}; // as notas que entram com a nota i
function lit(k,i){const x=BR[k];if(i===x.shown)return;x.shown=i;const[fx,sy,L]=x.geo;
  $(x.id).lastChild.innerHTML=i==null?'':juntas(k,i).map(j=>{const p=x.fing[j],nm=NN[D[k][j][2]%12],cx=p.f?(fx(p.f)+fx(p.f-1))/2:L-15,cy=sy(p.s);
    return'<circle cx="'+cx+'" cy="'+cy+'" r="12" fill="'+x.cor+'" stroke="#fdf3dd" stroke-width="2"/><text x="'+cx+'" y="'+(cy+4)+'" text-anchor="middle" font-size="'+(nm.length>3?8.5:nm.length>2?9.5:11)+'" font-weight="700" fill="#10201f">'+nm+'</text>'}).join('')}
/* tablatura da baixaria: corre para a esquerda e a nota da vez passa pela linha amarela; só o trecho por perto é desenhado */
const PX=96,AQUI=70,tabY=s=>94-s*12.5;
function tabela(){
  const v=$('neck'),W=v.clientWidth||700,S=BR.b.cordas();let h='<g class="corre"></g><rect width="22" height="'+(v.clientHeight||104)+'" fill="#32101b"/>';
  S.forEach((m,s)=>{h='<path d="M22 '+tabY(s)+'H'+W+'" stroke="#8d6a62"/>'+h+'<text x="10" y="'+(tabY(s)+4)+'" text-anchor="middle" font-size="11" fill="#e6c6a0">'+'C C#D D#E F F#G G#A A#B '.substr(m%12*2,2).trim()+'</text>'});
  v.innerHTML=h+'<path d="M'+AQUI+' 12V100" stroke="#f3bd5b" stroke-width="2" opacity=".8"/>';BR.b.trecho=null}
function rola(x,i){
  const v=$('neck'),g=v.querySelector('.corre'),b=BR.b,cabe=(v.clientWidth||700)/PX;
  if(!b.trecho||x<b.trecho[0]+1&&b.trecho[0]>0||x+cabe>b.trecho[1]){
    const a=Math.max(0,x-4),z=x+cabe+12;b.trecho=[a,z];b.shown=null;let h='';
    D.bt.forEach((t,j)=>{if(t<a-1||t>z)return;h+='<path d="M'+(t*PX-9)+' '+tabY(6)+'V'+tabY(0)+'" stroke="#c9b59a" stroke-width="1.5"/><text x="'+(t*PX-6)+'" y="11" font-size="11" fill="#e6c6a0">'+(D.bars[j]||'')+'</text>'});
    D.b.forEach((n,j)=>{if(n[0]<a-1||n[0]>z)return;const p=b.fing[j],X=n[0]*PX,Y=tabY(p.s),w=p.f>9?17:11;h+='<g data-n="'+j+'"><rect x="'+(X-w/2)+'" y="'+(Y-6.5)+'" width="'+w+'" height="13" rx="4"/><text x="'+X+'" y="'+(Y+4.8)+'" text-anchor="middle" font-size="14" font-weight="700">'+p.f+'</text></g>'});
    g.innerHTML=h}
  g.setAttribute('transform','translate('+(AQUI-x*PX).toFixed(1)+' 0)');
  if(i!==b.shown){b.shown=i;for(const e of g.querySelectorAll('.soa'))e.classList.remove('soa');if(i!=null)for(const j of juntas('b',i))g.querySelector('[data-n="'+j+'"]')?.classList.add('soa')}}
/* refaz o que estiver à mostra: outra música tocada, outra afinação ou outra largura */
function bracos(){
  for(const k in BR){const x=BR[k],v=$(x.id);v.toggleAttribute('hidden',!x.ver);v.classList.toggle('tab',x.ver==='tab');if(!x.ver)continue;
    v.setAttribute('aria-label',x.ver==='tab'?'Tablatura da baixaria, violão de 7 cordas':k==='m'?'Braço do bandolim com a nota da melodia que está soando':'Braço do violão de 7 cordas com a nota da baixaria que está soando');
    x.fing=finger(k);x.shown=undefined;x.ver==='tab'?tabela():neck(k)}
  $('low').hidden=!BR.b.ver}

/* ---------- transporte ---------- */
let q=0,playing=false,t0=0,q0=0,ix={},bi=0,timer=0,wrap=null,rate=100,rg=null; // rg: trecho repetido {s,e,a,b}
const spd=()=>D.bpm*rate/6000,on=i=>$(i).getAttribute('aria-pressed')==='true';
const lo=(a,x)=>{let l=0,h=a.length;while(l<h){const m=l+h>>1;a[m][0]<x-1e-6?l=m+1:h=m}return l};
const barAt=x=>{let l=0,h=D.bt.length;while(l<h){const m=l+h>>1;D.bt[m]<=x+1e-4?l=m+1:h=m}return Math.max(0,l-1)};
const secAt=x=>{let i=0;while(i+1<D.sec.length&&D.sec[i+1][0]<=x+1e-6)i++;return i},barEnd=i=>i+1<D.bt.length?D.bt[i+1]:D.len;
const seekIx=x=>{for(const k in CH)ix[k]=lo(D[k],x);bi=lo(beats,x)};
let gate=0; // fim do pré-tempo, no relógio do áudio
function arm(x,delay=.08){
  const n=AC.currentTime;q0=x;t0=Math.max(n+delay,gate);seekIx(x);
  if(t0-n>.3){const sp=spd(),f=beats[Math.min(bi,beats.length-1)][0];for(let k=1;k<=2*TC+Math.ceil(f-x);k++){const q=f-k,at=t0+(q-x)/sp;if(q<x-1e-6&&at>n+.02&&x-q<=2*TC+.01)live.push(tick(at,Math.abs((q-D.off)%TC)<.01))}}}
const secs=()=>Math.max(0,Math.min(60,Math.round(+$('wait').value)||0));
function count(){const r=playing?t0-AC.currentTime:0,o=r>.09&&gate>0,c=$('count');if(o){const v=String(Math.ceil(r-.02));if(c.textContent!==v)c.textContent=v}if(c.hidden===o)c.hidden=!o}
function cut(){const n=AC.currentTime,o=out,a=live;o.end.gain.setTargetAtTime(0,n,.02);setTimeout(()=>{for(const s of a)try{s.stop()}catch{}o.end.disconnect()},400);live=[];out=rack(AC)}
function pump(){
  if(!playing)return;const sp=spd(),now=AC.currentTime,hz=now+(document.hidden?1.6:.22),lp=!!rg,end=lp?rg.e:D.len,T=x=>t0+(x-q0)/sp;
  for(let g=0;g<3;g++){
    for(const k in CH){const A=D[k];while(ix[k]<A.length&&A[ix[k]][0]<end-1e-6&&T(A[ix[k]][0])<hz){const n=A[ix[k]++];live.push(hit(AC,out[k],n[2],Math.max(now,T(n[0])),Math.max(.05,Math.min(n[1],lp?end-n[0]:99)/sp-.012),n[3],k,set[k],n[4],n[5]))}}
    while(bi<beats.length&&beats[bi][0]<end-1e-6&&T(beats[bi][0])<hz){const b=beats[bi++];if(on('click'))live.push(tick(Math.max(now,T(b[0])),b[1]))}
    if(lp&&T(end)<hz){const te=T(end),s=rg.s;wrap={te,s,end};t0=te;q0=s;seekIx(s)}else break}
  if(live.length>900)live=live.slice(-450);
  if(!lp&&now>T(D.len)+.6){stop();q=0;draw(true)}}
function pos(){if(!playing)return q;const n=AC.currentTime,sp=spd();if(wrap&&n<wrap.te)return Math.max(wrap.s,wrap.end-(wrap.te-n)*sp);return Math.min(D.len,Math.max(q0,q0+(n-t0)*sp))}
let busy=false;
async function start(noWait){
  try{AC=AC||new(self.AudioContext||self.webkitAudioContext)();if(!out)out=rack(AC);if(AC.state!=='running')await AC.resume()}catch(e){$('msg').textContent='O navegador não liberou o som. Aperte Tocar de novo.';return}
  if(busy)return;busy=true;$('play').setAttribute('aria-busy','true');$('msg').textContent='Carregando os instrumentos…';
  try{await ready();$('msg').textContent=''}catch(e){$('msg').textContent='Não foi possível carregar os instrumentos. Verifique a conexão e aperte Tocar de novo.';return}finally{busy=false;$('play').removeAttribute('aria-busy')}
  if(q>=D.len-.01)q=0;if(rg&&(q<rg.s-1e-3||q>rg.e-.05))q=rg.s;wrap=null;playing=true;gate=noWait!==true&&secs()?AC.currentTime+secs():0;arm(q);clearInterval(timer);timer=setInterval(pump,40);pump();ui();requestAnimationFrame(frame)}
function stop(){if(!playing)return;q=pos();playing=false;gate=0;clearInterval(timer);cut();ui();count()}
function go(x){q=Math.max(0,Math.min(D.len-.01,x));if(rg&&(q<rg.s-1e-3||q>=rg.e-1e-3))setLoop(false);wrap=null;if(playing){cut();arm(q)}free=0;draw(true)}
function ui(){$('play').innerHTML=playing?ICON.pause:ICON.play;$('play').setAttribute('aria-label',playing?'Pausar':'Tocar')}
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
let last={},free=0,drag=false,wide=true;
function dot(id,p,w){const k=wide?0:3,d=$(id);d.hidden=!p;if(!p)return;d.style.left=p[k]*100+'%';d.style.top=p[k+1]*100+'%';if(w){d.style.width='calc('+p[k+2]*100+'% + 10px)';d.style.marginLeft='calc('+-p[k+2]*50+'% - 5px)';d.style.height='max(22px,'+D.altoCifra[wide?0:1]*100+'% + 8px)'}}
function draw(force){
  const x=pos(),e=x+1e-4,hm=Math.max(0,lo(D.hm,e)-1),hb=lo(D.hb,e)-1,c=lo(D.ch,e)-1,b=barAt(x),s=secAt(x);
  if(force||hm!==last.hm){{const p=D.pos[D.hm[hm][1]];dot('dm',p);if(p)follow(p[wide?1:4])}}
  if((force||b!==last.b)&&!vista.ver.includes('m'))follow(D.lugares.get(D.bars[b])[wide?1:4]);
  const bn=lo(D.b,e)-1,snd=bn>=0&&x<D.b[bn][0]+D.b[bn][1]+.02;const hbv=snd?hb:-1;
  if(force||hbv!==last.hb)dot('db',hbv<0?null:D.pos[D.hb[hbv][1]]);
  for(const k in BR)if(BR[k].ver){const i=lo(D[k],e)-1,soa=i>=0&&x<D[k][i][0]+D[k][i][1]+.02?i:null;if(BR[k].ver==='tab')rola(x,soa);else lit(k,soa)}
  if(force||c!==last.c){dot('dc',c<0?null:D.pos[D.ch[c][2]],true);$('chord').textContent=c<0?'':D.ch[c][1].replace(/b(?=\d|$|\/|m|°|\()/g,'♭').replace(/#/g,'♯')}
  if(force||b!==last.b)$('where').textContent=(D.bars[b]?'Compasso '+D.bars[b]:'Anacruse')+(rg?' · repetindo '+rg.a+(rg.a===rg.b?'':' a '+rg.b):'');
  if(force||s!==last.s)[...$('form').children].forEach((el,i)=>{el.setAttribute('aria-current',i===s);if(i===s){const f=$('form');f.scrollLeft=el.offsetLeft-f.offsetLeft-f.clientWidth/2+el.clientWidth/2}});
  last={hm,hb:hbv,c,b,s};
  if(!drag)$('seek').value=x/D.len*1000;$('time').textContent=mmss(x/spd())+' / '+mmss(D.len/spd())}
function follow(y){if(!playing||performance.now()<free)return;const r=$('sheet').getBoundingClientRect(),py=r.top+y*r.height,dk=$('dock').getBoundingClientRect(),bot=dk.top>0?dk.top:innerHeight;
  if(py<50||py>bot-130)scrollBy({top:py-Math.max(70,bot*.22),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
function frame(){count();if(!playing)return;draw();requestAnimationFrame(frame)}
for(const e of['wheel','touchmove'])addEventListener(e,()=>{free=performance.now()+5000},{passive:true});
function art(){const w=$('sheet').clientWidth>=640,i=$('img');if(w===wide&&i.src)return;wide=w;i.style.aspectRatio=w?D.rw:D.rn;i.src=folha[w?'larga':'estreita']}
const num=(i,a,b,d)=>{const v=Math.round(+$(i).value);return $(i).value===''||!isFinite(v)?d:Math.max(a,Math.min(b,v))};
/* trecho: a passagem mais curta, na ordem em que a música é tocada, do compasso a ao b */
function range(a,b){let m=null;const x=pos();D.bars.forEach((v,i)=>{if(v!==a)return;const j=D.bars.indexOf(b,i);if(j<0)return;const l=j-i,d=x>=D.bt[i]-1e-3&&x<barEnd(j)?0:1;if(!m||l<m.l||l===m.l&&d<m.d)m={l,d,s:D.bt[i],e:barEnd(j),a,b}});return m}
function setLoop(v,ed){let a=num('la',1,MAX,1),b=num('lb',1,MAX,a);if(b<a){if(ed==='lb')a=b;else b=a}$('la').value=a;$('lb').value=b;ls.set('la',a);ls.set('lb',b);rg=v?range(a,b):null;$('loop').setAttribute('aria-pressed',!!rg)}
function setBpm(v){const x=pos();rate=v/D.bpm*100;$('bpm').value=v;ls.set('bpm',v);if(playing){cut();wrap=null;arm(x,.12)}draw()}

/* outro tom: a partitura, o som e o MIDI são montados de novo; os tempos não mudam, então a música segue de onde está */
const TONS=tons(D.tom);$('tom').innerHTML=TONS.map(([s,n])=>'<option value="'+s+'">Tom: '+n.replace('b','♭').replace('#','♯')+(s?'':' (original)')+'</option>').join('');$('tom').value=0;
function mudaTom(s){
  const x=Math.min(pos(),D.len);D=refaz(s);arquivos(s?TONS.find(t=>t[0]===s)[1]:'');$('tom').value=s;ls.set('tom',s);
  bracos();$('img').removeAttribute('src');art();if(playing){cut();wrap=null;arm(x,.12)}draw(true)}
$('tom').onchange=()=>mudaTom(+$('tom').value);
/* leitura: só o desenho é refeito; as notas são as mesmas, então o som nem para */
function mudaVista(){
  const s=+$('tom').value;D=refaz(s);arquivos(s?TONS.find(t=>t[0]===s)[1]:'');$('img').removeAttribute('src');art();leitura();free=0;draw(true)}
function leitura(){
  const l=Math.round(vista.letra*100),n=vista.porLinha,cabem=D.porLinha?.[wide?0:1];
  for(const[k]of PARTES)$('p'+k).setAttribute('aria-pressed',vista.ver.includes(k));
  $('img').alt='Partitura com '+PARTES.filter(([k])=>vista.ver.includes(k)).map(x=>x[1]).join(', ');
  $('letra').textContent=l+'%';$('lm').disabled=l<=LETRA[0];$('lp').disabled=l>=LETRA[1];
  $('linha').value=n;$('cabem').textContent=n&&cabem<n?'só '+(cabem===1?'cabe 1':'cabem '+cabem)+' nesta tela':'';$('cmel').value=vista.sib?vista.cifraSib?'sibc':'sib':'do';$('cbai').value=vista.fa?'fa':'sol'}
for(const[i,d]of[['lm',-1],['lp',1]])$(i).onclick=()=>{const l=Math.max(LETRA[0],Math.min(LETRA[1],Math.round(vista.letra*100)+d*LETRA[2]));vista.letra=l/100;ls.set('letra',l);mudaVista()};
$('linha').onchange=()=>{vista.porLinha=+$('linha').value;ls.set('linha',vista.porLinha);mudaVista()};
$('cmel').onchange=()=>{const v=$('cmel').value;vista.sib=v!=='do';vista.cifraSib=v==='sibc';ls.set('sib',vista.sib?1:0);ls.set('cifrasib',vista.cifraSib?1:0);mudaVista()};
$('cbai').onchange=()=>{vista.fa=$('cbai').value==='fa';ls.set('fa',vista.fa?1:0);mudaVista()};
/* partes que aparecem na partitura e no PDF; pelo menos uma */
for(const[k,nome]of PARTES)$('p'+k).onclick=()=>{
  const v=[...'mcb'].filter(x=>x===k?!vista.ver.includes(k):vista.ver.includes(x)).join('');if(!v)return;
  vista.ver=v;ls.set('partes',v);mudaVista()};
/* variações: a forma pode mudar, então a posição é a do mesmo ponto da música tocada */
const partes=()=>{$('form').innerHTML=D.sec.map((x,i)=>'<button data-i="'+i+'">'+x[1]+'</button>').join('')};
function mudaVersao(pauta,id){
  const antes=usa[pauta]||'';usa[pauta]=id;
  try{refaz(0);$('msg').textContent=''}catch(e){usa[pauta]=antes;$('var-'+pauta).value=antes;$('msg').textContent='Não dá para combinar estas versões: '+e.message+'.';return}
  const toca=playing;if(toca)stop();guarda.set(pauta,id);if(rg)setLoop(false);
  mudaTom(+$('tom').value);contaTempos();MAX=Math.max(...D.bars);for(const i of['la','lb']){$(i).max=MAX;if(+$(i).value>MAX)$(i).value=MAX}
  q=Math.min(q,D.len-.01);partes();draw(true);if(toca)start(true)}
for(const[pauta,rotulo]of[['melodia','Melodia'],['baixo','Baixaria'],['cifra','Cifra']]){
  const vs=VAR.filter(v=>v.pautas.includes(pauta));if(!vs.length&&!(semCifra&&pauta==='melodia'))continue;
  const l=document.createElement('label'),s=document.createElement('select');l.append(rotulo,s);if(!(META.semBase||semCifra&&pauta==='cifra'))s.add(new Option(META.versao||'Original',''));for(const v of vs)s.add(new Option(v.nome,v.id));
  s.id='var-'+pauta;s.value=usa[pauta]||'';s.onchange=()=>mudaVersao(pauta,s.value);$('versoes').append(l);$('versoes').hidden=false}

$('play').onclick=()=>playing?stop():start();
$('wait').value=Math.max(0,Math.min(60,+ls.get('wait',3)||0));$('wait').onchange=()=>{$('wait').value=secs();ls.set('wait',secs())};
for(const[i,d]of[['wm',-1],['wp',1]])$(i).onclick=()=>{$('wait').value=secs()+d;$('wait').onchange()};
partes();
$('form').onclick=e=>{const i=e.target.dataset.i;if(i!=null)go(D.sec[i][0])};
$('seek').oninput=e=>{drag=true;$('time').textContent=mmss(e.target.value/1000*D.len/spd())+' / '+mmss(D.len/spd())};
$('seek').onchange=e=>{drag=false;go(D.bt[barAt(e.target.value/1000*D.len)])};
const bpm=()=>Math.round(D.bpm*rate/100);
$('bpm').onchange=()=>setBpm(num('bpm',30,200,bpm()));$('bm').onclick=()=>setBpm(Math.max(30,num('bpm',30,200,bpm())-1));$('bp').onclick=()=>setBpm(Math.min(200,num('bpm',30,200,bpm())+1));
const applyLoop=(v,ed)=>{const x=pos();setLoop(v,ed);const y=rg&&(x<rg.s-1e-3||x>=rg.e-1e-3)?rg.s:x;q=y;wrap=null;if(playing){cut();arm(y)}free=0;draw(true)};
$('loop').onclick=()=>applyLoop(!rg);for(const i of['la','lb'])$(i).onchange=()=>applyLoop(!!rg,i);
for(const i of['bpm','la','lb','wait']){$(i).onfocus=e=>e.target.select();$(i).onkeydown=e=>{if(e.key==='Enter')e.target.blur()}}
$('click').onclick=()=>$('click').setAttribute('aria-pressed',!on('click'));
$('mel').value=mel;$('mel').onchange=async()=>{const p=playing;if(p)stop();mel=$('mel').value;ls.set('mel',mel);levels();if(p)start(true);else ready().catch(()=>{})};
$('low').onchange=()=>{ls.set('low',$('low').value);bracos();draw(true)};
for(const k in BR){const s=$('ver'+k);s.value=BR[k].ver;s.onchange=()=>{BR[k].ver=s.value;ls.set('ver'+k,s.value);bracos();draw(true)}}
const abas=[...document.querySelectorAll('#abas button')],aba=i=>{for(const b of abas){const v=b.dataset.aba===i;b.setAttribute('aria-pressed',v);$('aba-'+b.dataset.aba).classList.toggle('atual',v)}};
for(const b of abas)b.onclick=()=>aba(b.dataset.aba);aba('tocar');
$('more').onclick=()=>{const o=$('opts').classList.toggle('open');$('more').setAttribute('aria-expanded',o)};
$('sheet').onclick=e=>{const r=$('sheet').getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,k=wide?0:3;let b=0,m=1e9;
  const perto=(p,n)=>{if(!p)return;const dx=p[k]*r.width-px,dy=(p[k+1]*r.height-py)*2.4,d=dx*dx+dy*dy;if(d<m){m=d;b=n}};
  D.pos.forEach((p,i)=>perto(p,D.pbar[i]+1));if(vista.ver!=='mcb')D.lugares.forEach(perto);
  const x=pos(),o=D.bars.map((v,i)=>v===b?D.bt[i]:-1).filter(i=>i>=0);go(o.find(i=>i>=x-6)??o[0]);if(!playing)start()};
addEventListener('keydown',e=>{if(e.target.closest('input,select,button')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key===' '){e.preventDefault();playing?stop():start()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(D.bt[Math.min(D.bt.length-1,Math.max(0,barAt(pos())+(e.key==='ArrowRight'?1:-1)))])}});
const r0=Math.round(+ls.get('bpm',D.bpm));if(r0>=30&&r0<=200)rate=r0/D.bpm*100;$('bpm').value=bpm();for(const[i,d]of[['la',1],['lb',Math.min(4,MAX)]]){const v=+ls.get(i,d);$(i).max=MAX;$(i).value=v>=1&&v<=MAX?v:d}if(ls.get('low')==='35')$('low').value='35';
ui();levels();bracos();art();leitura();draw(true);const s0=+ls.get('tom',0);if(s0>0&&s0<12&&s0%1===0)mudaTom(s0);const ro=new ResizeObserver(()=>{bracos();art();leitura();draw(true)});ro.observe($('sheet'));ready().catch(()=>{});
