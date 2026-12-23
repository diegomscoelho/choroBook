// Player compartilhado: a música vem de musicas/<slug>/ (?m=slug), montada em gravura.js; os sons, de sons/.
import{montar,midi,tons,juntar,PAUTAS}from'./gravura.js';
import{pdf}from'./pdf.js';
const $=i=>document.getElementById(i),slug=new URLSearchParams(location.search).get('m')||'',dir='musicas/'+slug+'/';
const ler=async(u,como='json')=>{const r=await fetch(u);if(!r.ok)throw Error(u+': '+r.status);return r[como]()};
let D,INST,refaz,VAR=[],usa={},META; // usa: variação escolhida em cada pauta (melodia, baixo, cifra); sem ela, a versão base
const guarda={get(p){try{return localStorage.getItem('choro-'+slug+'-var-'+p)||''}catch{return''}},set(p,v){try{localStorage.setItem('choro-'+slug+'-var-'+p,v)}catch{}}};
try{if(!/^[a-z0-9-]+$/.test(slug))throw Error('slug');const[meta,txt,glifos,inst]=await Promise.all([ler(dir+'musica.json'),ler(dir+'transcricao.txt','text'),ler('js/glifos.json'),ler('sons/instrumentos.json')]);INST=inst;META=meta;
  VAR=await Promise.all((meta.variacoes||[]).map(async v=>({...v,txt:await ler(dir+'variacoes/'+v.id+'.txt','text')})));
  for(const p of PAUTAS)if(VAR.some(v=>v.pautas.includes(p)&&v.id===guarda.get(p)))usa[p]=guarda.get(p);
  refaz=s=>montar(meta,juntar(txt,PAUTAS.filter(p=>usa[p]).map(p=>({pauta:p,txt:VAR.find(v=>v.id===usa[p]).txt}))),glifos,s);try{D=refaz(0)}catch(e){if(!PAUTAS.some(p=>usa[p]))throw e;usa={};D=refaz(0)}}
catch(e){
  // endereço antigo, de quando a mesma música tinha mais de uma entrada
  if(!e.transcricao){const m=(await ler('musicas/index.json').catch(()=>[])).find(m=>m.antigos?.includes(slug));if(m){location.replace('musica.html?m='+m.slug);await new Promise(()=>{})}}
  $('titulo').textContent=e.transcricao?'Erro na transcrição':'Música não encontrada';if(e.transcricao)$('erro').textContent=e.message;$('erro').hidden=false;throw e}
document.title=D.titulo+' · Choro Book';$('titulo').textContent=D.titulo;$('sub').textContent=[D.compositor,D.genero].filter(Boolean).join(' · ');
const arquivo=(x,type)=>URL.createObjectURL(new Blob([x],{type}));
let folha={};
function arquivos(tom=''){
  for(const u of[folha.larga,folha.estreita,folha.mid])if(u)URL.revokeObjectURL(u);
  folha={larga:arquivo(D.larga,'image/svg+xml'),estreita:arquivo(D.estreita,'image/svg+xml'),mid:arquivo(midi(D),'audio/midi')};$('mid').href=folha.mid;arquivo.nome=[slug,...new Set(PAUTAS.map(p=>usa[p]).filter(Boolean))].join('-')+(tom&&'-'+tom.replace('#','s'));$('mid').download=arquivo.nome+'.mid'}
arquivos();
/* PDF feito na hora, com a versão e o tom escolhidos */
$('pdf').onclick=async()=>{
  const b=$('pdf');if(b.disabled)return;b.disabled=true;
  try{
    const nome=p=>VAR.find(v=>v.id===usa[p])?.nome||META.versao||'original',ps=[['melodia','melodia'],['baixo','7 cordas'],['cifra','cifra']].map(([p,r])=>[r,nome(p)]);
    const tom=+$('tom').value?tons(D.tom).find(t=>t[0]===+$('tom').value)[1]:D.tom,uma=ps.every(x=>x[1]===ps[0][1]);
    const linha=!VAR.length?META.fonte:uma?'Versão: '+ps[0][1]:ps.map(([r,n])=>r+': '+n).join(' · ').replace(/^m/,'M');
    const u=arquivo(await pdf(D.desenho,{titulo:D.titulo,autor:D.compositor,sub:[D.genero,'tom: '+tom,Math.round(D.bpm*rate/100)+' bpm'].filter(Boolean).join(' · '),linha}),'application/pdf');
    const a=document.createElement('a');a.href=u;a.download=arquivo.nome+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);$('msg').textContent=''}
  catch(e){console.error(e);$('msg').textContent='Não foi possível gerar o PDF.'}finally{b.disabled=false}};
for(const i of['corpo','dock','mid','pdf'])$(i).hidden=false;
const TC=D.tempos||2;let MAX=Math.max(...D.bars); // tempos por compasso, último compasso
/* andamento, trecho e tom são guardados por música; o resto vale para todas */
const KEY=k=>'choro-'+(['bpm','la','lb','tom'].includes(k)?slug+'-':'')+k;
const ls={get(k,d){try{return localStorage.getItem(KEY(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(KEY(k),v)}catch{}}};
const NN=['Dó','Dó♯','Ré','Mi♭','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Si♭','Si'];
const ICON={play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>',pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>'};
/* canais: melodia, 7 cordas, cifra */
const CH={m:{n:'Melodia',c:'#c8371f',t:'#fff',pan:.18,g:.9},b:{n:'7 cordas',c:'#0b8280',t:'#fff',pan:-.25,g:1.3},c:{n:'Cifra',c:'#f3bd5b',t:'#32101b',pan:.35,g:.72}};
for(const k in CH){const v=+ls.get('w'+k,80);CH[k].vol=v>=0&&v<=100?v:80;CH[k].on=ls.get('o'+k,'1')!=='0'}
let beats;const contaTempos=()=>{beats=[];D.bt.forEach((t,i)=>{if(i||!D.off)for(let k=0;k<D.tb[i];k++)beats.push([t+k,k?0:1])})};contaTempos();

/* ---------- som: gravações reais, uma por nota ou a cada poucas notas ---------- */
let AC=null,out=null,live=[],bank={},mel=ls.get('mel','clarinete');if(!INST[mel])mel='clarinete';
const load=n=>bank[n]??=(async()=>{
  const r=await fetch('sons/'+n+'.mp3');if(!r.ok)throw Error(r.status);const raw=await r.arrayBuffer(),c=new(self.OfflineAudioContext||self.webkitOfflineAudioContext)(1,1,44100);
  const a=await new Promise((ok,no)=>{const p=c.decodeAudioData(raw,ok,no);p?.catch?.(no)}),x=a.getChannelData(0),sr=a.sampleRate;
  return INST[n].map(([m,t,d])=>{const i0=Math.floor((t+.03)*sr),i1=Math.min(x.length,Math.floor((t+d)*sr));let i=i0;while(i<i0+.2*sr&&Math.abs(x[i])<.012)i++;return{m,buf:a,at:Math.max(0,i/sr-.002),end:i1/sr-.02}})})().catch(e=>{delete bank[n];throw e});
let set={};
const ready=async()=>{const[g,m]=await Promise.all([load('violao'),load(mel)]);set={m,b:g,c:g}};
const level=k=>{const x=CH[k];return x.on?x.g*(k==='m'?MG[mel]:1)*(x.vol/80)**2:0},MG={clarinete:1.8,flauta:1.7,violao:.95};
function rack(c){
  const o={end:c.createGain()},cp=c.createDynamicsCompressor();cp.threshold.value=-12;cp.ratio.value=3;o.end.connect(cp);cp.connect(c.destination);
  const L=Math.floor(c.sampleRate*1.3),ir=c.createBuffer(2,L,c.sampleRate);let r=7;
  for(let k=0;k<2;k++){const a=ir.getChannelData(k);let z=0;for(let j=0;j<L;j++){r=(r*16807)%2147483647;z+=.35*((r/2147483647-.5)-z);a[j]=z*Math.exp(-j/(c.sampleRate*.24))}}
  const cv=c.createConvolver(),w=c.createGain();cv.buffer=ir;w.gain.value=.2;o.end.connect(cv);cv.connect(w);w.connect(cp);
  for(const k in CH){const g=c.createGain(),p=c.createStereoPanner(),e=c.createBiquadFilter();g.gain.value=level(k);p.pan.value=CH[k].pan;e.type='highpass';e.frequency.value=k==='m'?120:35;g.connect(e);e.connect(p);p.connect(o.end);o[k]=g}
  o.end.gain.value=1.05;return o}
let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647-.5;
function hit(c,o,m,at,dur,v,k,S=set[k]){
  const wind=k==='m'&&mel!=='violao',n=m+(k==='m'&&mel==='flauta'?12:0);let z=S[0];for(const x of S)if(Math.abs(x.m-n)<Math.abs(z.m-n))z=x;
  const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter(),rate=2**((n-z.m)/12),max=(z.end-z.at)/rate;
  at+=Math.max(0,rnd()*.008);v*=1+rnd()*.12;s.buffer=z.buf;s.playbackRate.value=rate;f.type='lowpass';f.frequency.value=wind?3500+v*7000:2200+v*v*11000;
  const len=Math.min(max-.05,wind?Math.max(.05,dur*.94):dur),rel=wind?.02:.06;
  g.gain.setValueAtTime(v,at);if(wind&&len>.35){g.gain.linearRampToValueAtTime(v*.86,at+len)}else g.gain.setValueAtTime(v,at+len);g.gain.setTargetAtTime(0,at+len,rel);
  s.connect(f);f.connect(g);g.connect(o);s.start(at,z.at);s.stop(at+Math.min(max,len+rel*7));return s}
function tick(at,v){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=v?1760:1175;g.gain.setValueAtTime(v?.16:.09,at);g.gain.exponentialRampToValueAtTime(.0008,at+.05);o.connect(g);g.connect(out.end);o.start(at);o.stop(at+.06);return o}
function levels(){for(const k in CH){const x=CH[k];if(out)out[k].gain.setTargetAtTime(level(k),AC.currentTime,.015);$('o'+k).setAttribute('aria-pressed',x.on);$('d'+k).classList.toggle('off',level(k)===0);ls.set('w'+k,x.vol);ls.set('o'+k,x.on?1:0)}}
$('mix').innerHTML=Object.entries(CH).map(([k,x])=>'<div style="--c:'+x.c+';--t:'+x.t+'"><button class="on" id="o'+k+'">'+x.n+'</button><input type="range" id="v'+k+'" min="0" max="100" value="'+x.vol+'" aria-label="Volume: '+x.n+'"></div>').join('');
for(const k in CH){$('o'+k).onclick=()=>{CH[k].on=!CH[k].on;levels()};$('v'+k).oninput=e=>{CH[k].vol=+e.target.value;levels()}}

/* ---------- digitação sugerida ---------- */
let fing=[],shown=null;
function finger(){
  const S=[+$('low').value,40,45,50,55,59,64],A=D.b;let prev=[],bk=[];
  A.forEach((n,i)=>{const c=[];let nota=n[2];while(nota<S[0])nota+=12;while(nota>76)nota-=12; // fora do braço: mostra na oitava que cabe
    S.forEach((o,s)=>{const f=nota-o;if(f>=0&&f<=12)c.push({s,f})});const gap=i?n[0]-A[i-1][0]:9;
    const cur=c.map(x=>{let b=1e9,bj=0,bh=2;const own=(x.f>5?(x.f-5)*.7:0)+(x.f?.15:0);if(!prev.length)return{...x,h:x.f||2,cost:own,j:0};
      prev.forEach((p,j)=>{const h=x.f?Math.max(Math.min(p.h,x.f),x.f-3,1):p.h,k=p.cost+own+Math.abs(h-p.h)*(gap<.6?1.1:.6)+Math.abs(x.s-p.s)*.12;if(k<b){b=k;bj=j;bh=h}});return{...x,h:bh,cost:b,j:bj}});
    bk.push(cur);prev=cur});
  let j=prev.reduce((m,x,i)=>x.cost<prev[m].cost?i:m,0);for(let i=bk.length-1;i>=0;i--){fing[i]=bk[i][j];j=bk[i][j].j}}
function neck(){
  const v=$('neck'),W=v.clientWidth||700,H=v.clientHeight||90,L=30,T=9,B=H-17,fx=f=>L+(W-L-8)*f/12,sy=s=>B-4-(B-T-8)*s/6;
  let h='<rect x="'+L+'" y="'+T+'" width="'+(W-L-8)+'" height="'+(B-T)+'" fill="#1d090f"/>';
  for(let f=1;f<=12;f++)h+='<path d="M'+fx(f)+' '+T+'V'+B+'" stroke="#c9b59a" stroke-width="1.6"/>';
  for(const f of[3,5,7,9,12])h+='<text x="'+(fx(f)+fx(f-1))/2+'" y="'+(H-3)+'" text-anchor="middle" font-size="13" fill="#e6c6a0">'+f+'</text>';
  h+='<rect x="'+(L-4)+'" y="'+T+'" width="4" height="'+(B-T)+'" fill="#fdf3dd"/>';
  for(let s=0;s<7;s++)h+='<path d="M'+(L-4)+' '+sy(s)+'H'+(W-8)+'" stroke="'+(s<4?'#d8a958':'#f6ead8')+'" stroke-width="'+(2.6-s*.28)+'"/>';
  v.innerHTML=h+'<g id="fd"></g>';v._=[fx,sy,L];shown=null}
function lit(i){if(i===shown)return;shown=i;const[fx,sy,L]=$('neck')._,x=i==null?0:fing[i];if(!x){$('fd').innerHTML='';return}
  const nm=NN[D.b[i][2]%12],cx=x.f?(fx(x.f)+fx(x.f-1))/2:L-15,cy=sy(x.s);
  $('fd').innerHTML='<circle cx="'+cx+'" cy="'+cy+'" r="12" fill="#1fb5b0" stroke="#fdf3dd" stroke-width="2"/><text x="'+cx+'" y="'+(cy+4)+'" text-anchor="middle" font-size="'+(nm.length>3?8.5:nm.length>2?9.5:11)+'" font-weight="700" fill="#10201f">'+nm+'</text>'}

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
    for(const k in CH){const A=D[k];while(ix[k]<A.length&&A[ix[k]][0]<end-1e-6&&T(A[ix[k]][0])<hz){const n=A[ix[k]++];live.push(hit(AC,out[k],n[2],Math.max(now,T(n[0]))+(k==='c'?n[4]*.007:0),Math.max(.05,Math.min(n[1],lp?end-n[0]:99)/sp-.012),n[3],k))}}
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
function dot(id,p,w){const k=wide?0:3,d=$(id);d.hidden=!p;if(!p)return;d.style.left=p[k]*100+'%';d.style.top=p[k+1]*100+'%';if(w){d.style.width='calc('+p[k+2]*100+'% + 10px)';d.style.marginLeft='calc('+-p[k+2]*50+'% - 5px)'}}
function draw(force){
  const x=pos(),e=x+1e-4,hm=Math.max(0,lo(D.hm,e)-1),hb=lo(D.hb,e)-1,c=lo(D.ch,e)-1,b=barAt(x),s=secAt(x);
  if(force||hm!==last.hm){dot('dm',D.pos[D.hm[hm][1]]);follow(D.pos[D.hm[hm][1]][wide?1:4])}
  const bn=lo(D.b,e)-1,snd=bn>=0&&x<D.b[bn][0]+D.b[bn][1]+.02;const hbv=snd?hb:-1;
  if(force||hbv!==last.hb)dot('db',hbv<0?null:D.pos[D.hb[hbv][1]]);
  lit(snd?bn:null);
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
  finger();shown=null;$('img').removeAttribute('src');art();if(playing){cut();wrap=null;arm(x,.12)}draw(true)}
$('tom').onchange=()=>mudaTom(+$('tom').value);
/* variações: a forma pode mudar, então a posição é a do mesmo ponto da música tocada */
const partes=()=>{$('form').innerHTML=D.sec.map((x,i)=>'<button data-i="'+i+'">'+x[1]+'</button>').join('')};
function mudaVersao(pauta,id){
  const antes=usa[pauta]||'';usa[pauta]=id;
  try{refaz(0);$('msg').textContent=''}catch(e){usa[pauta]=antes;$('var-'+pauta).value=antes;$('msg').textContent='Não dá para combinar estas versões: '+e.message+'.';return}
  const toca=playing;if(toca)stop();guarda.set(pauta,id);if(rg)setLoop(false);
  mudaTom(+$('tom').value);contaTempos();MAX=Math.max(...D.bars);for(const i of['la','lb']){$(i).max=MAX;if(+$(i).value>MAX)$(i).value=MAX}
  q=Math.min(q,D.len-.01);partes();draw(true);if(toca)start(true)}
for(const[pauta,rotulo]of[['melodia','Melodia'],['baixo','7 cordas'],['cifra','Cifra']]){
  const vs=VAR.filter(v=>v.pautas.includes(pauta));if(!vs.length)continue;
  const l=document.createElement('label'),s=document.createElement('select');l.append(rotulo,s);s.add(new Option(META.versao||'Original',''));for(const v of vs)s.add(new Option(v.nome,v.id));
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
$('low').onchange=()=>{ls.set('low',$('low').value);finger();shown=null;draw(true)};
$('more').onclick=()=>{const o=$('opts').classList.toggle('open');$('more').setAttribute('aria-expanded',o)};
$('sheet').onclick=e=>{const r=$('sheet').getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,k=wide?0:3;let b=0,m=1e9;
  D.pos.forEach((p,i)=>{const dx=p[k]*r.width-px,dy=(p[k+1]*r.height-py)*2.4,d=dx*dx+dy*dy;if(d<m){m=d;b=D.pbar[i]+1}});
  const x=pos(),o=D.bars.map((v,i)=>v===b?D.bt[i]:-1).filter(i=>i>=0);go(o.find(i=>i>=x-6)??o[0]);if(!playing)start()};
addEventListener('keydown',e=>{if(e.target.closest('input,select,button')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key===' '){e.preventDefault();playing?stop():start()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(D.bt[Math.min(D.bt.length-1,Math.max(0,barAt(pos())+(e.key==='ArrowRight'?1:-1)))])}});
const r0=Math.round(+ls.get('bpm',D.bpm));if(r0>=30&&r0<=200)rate=r0/D.bpm*100;$('bpm').value=bpm();for(const[i,d]of[['la',1],['lb',Math.min(4,MAX)]]){const v=+ls.get(i,d);$(i).max=MAX;$(i).value=v>=1&&v<=MAX?v:d}if(ls.get('low')==='35')$('low').value='35';
ui();levels();finger();neck();art();draw(true);const s0=+ls.get('tom',0);if(s0>0&&s0<12&&s0%1===0)mudaTom(s0);const ro=new ResizeObserver(()=>{neck();art();draw(true)});ro.observe($('sheet'));ready().catch(()=>{});
