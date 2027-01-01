/* Monta uma música a partir de musica.json (título, tom, bpm...) e transcricao.txt (notas e forma):
   desenha as duas partituras (SVG), a sequência tocada e o MIDI. Nada disso fica gravado em arquivo.

Compasso:  número | melodia | baixo | cifra        (o compasso 0 é a anacruse)
Notas:     nome + oitava + duração, na altura que soa (E3s, C#5e, A4e.):
           t = fusa, s = semicolcheia, e = colcheia, q = semínima, h = mínima, w = semibreve, g = apojatura, r = pausa;
           "." = pontuada (".." = duas vezes), 3 = tercina (E4e3), ! = fermata, ~ = ligada à próxima, E5+G#5e = notas juntas,
           x = acorde seco, marcado com x (xe), * = nota do baixo junto com acorde seco (D2e*).
           Duas vozes na mesma pauta: "voz de cima ; voz de baixo". No baixo, "xe re rq ; rs E4s D4s ..." = ritmo em x e baixaria.
Pauta:     R = compasso de pausa, S = pausa também da cifra, =5 = igual ao compasso 5;
           no baixo, "/" = só cifra (toca um baixo simples), "-" = só cifra, sem baixo na partitura.
Cifra:     o 1º acorde vale do início; os outros levam o tempo: "Fm Bbm7@1 Eb7@2".
           Sem @, em 2/4, o 2º acorde entra no 2º tempo. "-" = sem acompanhamento.
Cabeçalho: compasso (2, 3 ou 4 tempos; 4 = 2/2; 1.5 = 3/8; sem ele, 2; "2 37=3 38=2" muda no meio), formula (opcional: 4/4, para escrever 4/4 em vez de 2/2 nos compassos de 4 tempos), armadura (compasso=sustenidos, ou bemóis com sinal de menos),
           ordem (partes e compassos na ordem em que tocam), linhas (opcional: primeiro compasso de cada linha),
           abre/fecha (ritornelos), dupla, casa1, casa2, letras, segno, paracoda, paraestrela (sem ela, junto do paracoda), estrela, coda, textos,
           fim (tempo em que o último compasso para).
Variações: musicas/<slug>/variacoes/<id>.txt, listadas em "variacoes" no musica.json. Trazem só o que muda na versão base:
           "22 | melodia | baixo | cifra" troca os campos preenchidos (campo vazio = como na base); "39=3 | melodia" cria o compasso 39
           a partir do 3 da base, já com as trocas; "39=/ | melodia | | cifra" cria sem copiar nada (melodia em pausa, baixo simples da
           cifra), para a versão de forma própria; linha de cabeçalho substitui a da base, e vazia ("coda:") a retira.
           "0 | | baixo" cria uma anacruse que a base não tem (com ela, ponha também armadura e ordem a partir do 0).
           O player pega de cada variação só a coluna escolhida (melodia, baixo ou cifra) e o cabeçalho.
           Variações que mudam a forma só combinam entre si se usarem a mesma forma e a mesma numeração.
           "desdobra: sim" escreve a música por extenso, na ordem de "ordem", com os compassos renumerados (gravação em que cada repetição
           é tocada de um jeito); esvazie abre, fecha, casa1, casa2, segno, paracoda, coda e textos. Letras e barras duplas saem da ordem.
O baixo é escrito em clave de sol com 8 embaixo (uma oitava acima do que soa).
Leitura:   o leitor pode mudar só o desenho, sem mexer no som (ver VISTA): melodia para instrumento em si bemol, baixo em clave de fá,
           tamanho das letras, compassos por linha e quais partes aparecem (melodia, cifra, baixaria). */
/* letra: tamanho de cifras, letras de ensaio, números e textos (1 = normal); porLinha: compassos por linha (0 = automático);
   sib: melodia escrita um tom acima, para instrumento em si bemol; cifraSib: com ela, também as cifras; fa: baixo em clave de fá, na altura que soa;
   ver: partes que aparecem, m = melodia, c = cifra, b = baixaria; só a cifra vira uma pauta com uma barra por tempo */
/* limpo: o estilo do PDF, com traços mais finos e a cifra maior, em letra manuscrita, sempre por cima da melodia */
const VISTA={limpo:false,letra:1,porLinha:0,sib:false,cifraSib:false,fa:false,ver:'mcb'};
const SP0=4.23; // espaço da pauta em que os glifos foram desenhados
const DUR={t:.125,s:.25,e:.5,q:1,h:2,w:4},VIGAS={t:3,s:2,e:1},IDX={C:0,D:1,E:2,F:3,G:4,A:5,B:6},SEMI={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const ALT={'':0,'#':1,b:-1,'##':2,bb:-2},QUINTAS='FCGDAEB';
const LARGA=538.58,ESTREITA=306.14,GRAVE=36; // largura dos dois desenhos (computador e celular); nota mais grave do violão (7ª em Dó)
const ACORDES={ // aberturas escolhidas à mão; as outras saem de abertura()
  'Am':[57,60,64],'E7':[62,64,68],'Dm':[57,62,65],'B7':[57,59,63],'A':[57,61,64],
  'F#7':[58,64,66],'Bm':[59,62,66],'D':[57,62,66],'D#°':[57,60,66],'Eb°':[57,60,66],
  'C':[55,60,64],'G7':[59,65,67],'F':[57,60,65],'F#°':[57,63,66],'A7':[57,61,67],
  'D7':[60,62,66],'Gm':[58,62,67],'Dm7':[60,62,65],'C7':[58,60,64],'Em':[59,64,67],
  'Bm7':[57,59,62],'Em7':[62,64,67],'Gm7':[58,65,67],'Bb7':[58,62,68],'Bb':[58,62,65]};
const soma=a=>a.reduce((x,y)=>x+y,0),arr=(v,d)=>Math.round(v*10**d)/10**d,seq=(a,b)=>Array.from({length:Math.max(0,b-a)},(_,i)=>a+i);
const lista=Array.isArray,esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'),erro=t=>{throw Object.assign(Error(t),{transcricao:true})};
const iguais=(a,b)=>a.length===b.length&&a.every((p,i)=>midiDe(p)===midiDe(b[i])),mesma=(p,q)=>p[0]===q[0]&&p[1]===q[1]&&p[2]===q[2];
const passo=p=>7*p[2]+IDX[p[0]],segundas=ps=>ps.some(p=>ps.some(q=>passo(q)-passo(p)===1)); // notas vizinhas não cabem na mesma coluna
const midiDe=p=>12*(p[2]+1)+SEMI[p[0]]+p[1],temF=x=>'qhw'.includes(x.f);
const VOZES=['m','m2','b','b2'],soa=x=>x.ps.length>0||x.x; // m2 e b2: segunda voz de cada pauta
const TENSAO={'4':5,'11':5,'b5':6,'#5':8,'b9':1,'9':2,'#9':3,'add9':2,'#11':6,'b13':8,'13':9,'6':9,'7M':11};

function abertura(a){
  a=a.split('/')[0];if(ACORDES[a])return ACORDES[a];
  const m=a.match(/^([A-G])([#b]?)(m?)(°?)(7M|[67]?)((?:\([^()]+\))*)$/);if(!m)erro('cifra desconhecida: '+a);
  const r=SEMI[m[1]]+ALT[m[2]],xs=m[6].split(/[(),]+/).filter(Boolean);for(const x of xs)if(!(x in TENSAO))erro('cifra desconhecida: '+a);
  const terca=xs.includes('4')?5:m[3]||m[4]?3:4,setima=m[4]||m[5]==='6'?9:m[5]==='7M'?11:m[5]?10:xs.includes('7M')||xs.includes('add9')?null:0;
  const resto=xs.filter(x=>x!=='4').map(x=>TENSAO[x]),quinta=m[4]?6:7; // as tensões tomam o lugar da quinta
  const sons=[terca,...(xs.includes('4')&&!resto.length?[0]:resto.length?resto:[quinta]),setima];
  if(setima===null&&resto.length===1)sons.push(quinta);
  return[...new Set(sons.filter(i=>i!==null))].map(i=>55+(r+i-55+120)%12).sort((p,q)=>p-q)}
function baixoDe(a){const m=a.match(/\/([A-G])([#b]?)$/)||a.match(/^([A-G])([#b]?)/),r=36+SEMI[m[1]]+ALT[m[2]];return r<38?r+12:r}

/* ---------- leitura ---------- */
function notas(txt,onde){
  const out=[];let t=0;
  for(const tok of txt.split(/\s+/).filter(Boolean)){
    const m=tok.match(/^(r|x|[A-G](?:##|bb|#|b)?\d(?:\+[A-G](?:##|bb|#|b)?\d)*)([tseqhwg])(\.{0,2})(3?)(\*?)(!?)(~?)$/);if(!m)erro(onde+': nota inválida: '+tok);
    const n={t:arr(t,6),graca:m[2]==='g',f:m[2],p:m[3].length,tri:!!m[4],x:m[1]==='x'||!!m[5],fermata:!!m[6],liga:!!m[7],ps:[]};
    n.d=n.graca?0:DUR[m[2]]*[1,1.5,1.75][m[3].length]*(m[4]?2/3:1);
    if(m[1]!=='r'&&m[1]!=='x')for(const q of m[1].split('+')){const h=q.match(/^([A-G])(##|bb|#|b|)(\d)$/);n.ps.push([h[1],ALT[h[2]],+h[3]])}
    t+=n.d;if(Math.abs(t-Math.round(t*8)/8)<1e-6)t=Math.round(t*8)/8;
    out.push(n)}
  return out}
function faixa(txt){const o=new Set();for(const x of txt.split(/\s+/).filter(Boolean)){const[a,b]=x.split('-');for(let n=+a;n<=+(b||a);n++)o.add(n)}return o}
function ler(txt){
  const cab={},bruto=new Map(),comp=new Map();
  for(const l of txt.split(/\r?\n/)){
    if(!l.trim()||l.startsWith('#'))continue;
    if(/^\d+\s*\|/.test(l)){const p=l.split('|').map(x=>x.trim());bruto.set(+p[0],[p[1]||'',p[2]||'',p[3]||''])}
    else{const i=l.indexOf(':');if(i<0)erro('linha não entendida: '+l);cab[l.slice(0,i)]=l.slice(i+1).trim()}}
  const nums=[...bruto.keys()],ini=nums[0];
  if(!nums.length||ini>1||nums.some((n,i)=>n!==ini+i))erro('a numeração dos compassos tem falhas');
  for(const k of['armadura','ordem'])if(!cab[k])erro('falta "'+k+':" no cabeçalho');
  const[base,...mudas]=(cab.compasso||'2').split(/\s+/),TC=+base,muda=mudas.map(x=>x.split('=').map(Number)); // compasso inicial e mudanças
  if(![TC,...muda.flat()].every(x=>x>=0))erro('compasso inválido: '+cab.compasso+' (use o número de tempos: 3, não 3/4)');
  const campo=(n,i)=>{for(let q=0;bruto.get(n)?.[i].startsWith('=');q++){if(q>50)erro('compasso '+n+': cópia em círculo');n=+bruto.get(n)[i].slice(1)}return bruto.get(n)?.[i]??erro('cópia de um compasso que não existe: '+n)};
  for(const n of nums){
    const c={n},onde='compasso '+n;
    for(const[v,i]of[['m',0],['b',1]]){let x=campo(n,i);if(x==='x')x='xe. xs rq';const vs=x.split(';').map(y=>y.trim());if(vs.length>2)erro(onde+': mais de duas vozes na pauta');c[v]=['/','-','R','S'].includes(x)?x:notas(vs[0],onde);if(vs[1])c[v+'2']=notas(vs[1],onde)}
    c.tc=muda.filter(([k])=>k<=n).at(-1)?.[1]??TC;const tot=VOZES.filter(v=>lista(c[v])).map(v=>soma(c[v].map(z=>z.d)));
    c.len=n===0?arr(tot[0],4):c.tc;
    if(tot.some(z=>Math.abs(z-c.len)>1e-4))erro(onde+' com '+tot.map(z=>arr(z,3)).join(' e ')+' tempos, em vez de '+c.len);
    c.muda=bruto.get(n)[2]==='-';
    c.c=(c.muda?'':bruto.get(n)[2]).split(/\s+/).filter(Boolean).map((x,i)=>{const[a,t]=x.split('@');abertura(a);if(i&&!t&&c.tc!==2)erro(onde+': falta o tempo em '+a);return[+(t||i),a]});
    comp.set(n,c)}
  return{cab,comp,TC}}

/* ---------- variações ---------- */
/* junta a versão base e as variações escolhidas numa transcrição só; vars: [{pauta,txt}] */
export const PAUTAS=['melodia','baixo','cifra'];
export function juntar(base,vars){
  if(!vars.length)return base;
  const cab=new Map(),comp=new Map(),novos=new Map(),forma=new Map();
  const le=(txt,col)=>{const ehBase=col===undefined;for(const l of txt.split(/\r?\n/)){
    if(!l.trim()||l.startsWith('#'))continue;
    const m=l.match(/^(\d+)(?:=(\d+|\/))?\s*(?:\||$)(.*)$/);
    if(!m){const i=l.indexOf(':');if(i<0)erro('linha não entendida: '+l);const k=l.slice(0,i),v=l.slice(i+1).trim();if(!ehBase){if((forma.get(k)??v)!==v)erro('as variações escolhidas não têm a mesma forma');forma.set(k,v)}v?cab.set(k,v):cab.delete(k);continue}
    const n=+m[1],p=m[3].split('|').map(x=>x.trim()),campos=[0,1,2].map(i=>ehBase||i===col?p[i]||'':'');
    if(ehBase)comp.set(n,campos);
    else if(m[2]){const de=m[2]==='/'?'/':+m[2],v=novos.get(n)||{de,vazio:de==='/'&&(n===0?anacruseVazia(p):['R','/','-']),campos:['','','']};if(v.de!==de)erro('compasso '+n+': as variações escolhidas não têm a mesma forma');v.campos=v.campos.map((x,i)=>campos[i]||x);novos.set(n,v)}
    else{if(n===0&&!comp.has(0)){if(campos.some(Boolean))comp.set(0,anacruseVazia(campos).map((x,i)=>campos[i]||x));else if(/^ordem:.*\s0(-|\s|$)/m.test(txt)&&(p[0]||p[1]))comp.set(0,anacruseVazia(p));continue}
      if(!comp.has(n))erro('variação do compasso '+n+', que não existe na base');comp.set(n,comp.get(n).map((x,i)=>campos[i]||x))}}};
  le(base);for(const v of vars)le(v.txt,PAUTAS.indexOf(v.pauta));
  const fim=new Map(comp);for(const[n,v]of novos){const c=v.vazio||comp.get(v.de);if(!c)erro('cópia de um compasso que não existe: '+v.de);fim.set(n,c.map((x,i)=>v.campos[i]||x))}
  if(cab.has('desdobra'))desdobrar(cab,fim);
  return[...[...cab].map(([k,v])=>k+': '+v),...[...fim].sort((a,b)=>a[0]-b[0]).map(([n,c])=>n+' | '+c.join(' | '))].join('\n')}

/* anacruse que só existe na variação: as outras pautas ganham pausas do mesmo tamanho */
function anacruseVazia(campos){
  const c=campos[0]||campos[1];if(!c)erro('a anacruse precisa de notas');
  let d=arr(soma(notas(c.split(';')[0],'compasso 0').map(x=>x.d)),4);const p=[];
  for(const[f,v]of[['q',1],['e',.5],['s',.25],['t',.125]])while(d>=v-1e-4){p.unshift('r'+f);d-=v} // pausas curtas antes, para fechar no tempo
  return[p.join(' '),p.join(' '),'-']}
/* escreve a música por extenso, na ordem em que toca: numera os compassos de 1 em diante e refaz ordem, letras, barras duplas e armadura */
function desdobrar(cab,comp){
  if(/=/.test(cab.get('compasso')||''))erro('desdobra: não aceita mudança de compasso');
  const arm=(cab.get('armadura')||'').split(/\s+/).filter(Boolean).map(x=>x.split('=').map(Number)).sort((a,b)=>a[0]-b[0]),armDe=n=>(arm.filter(([k])=>k<=n).at(-1)||arm[0])[1];
  const campo=(n,i)=>{for(let q=0;;q++){const x=comp.get(n)?.[i]??erro('ordem: o compasso '+n+' não existe');if(!x.startsWith('='))return x;if(q>50)erro('compasso '+n+': cópia em círculo');n=+x.slice(1)}};
  const novo=new Map(),ordem=[],letras=[],dupla=[],armadura=[];let t=1;
  const poe=(k,n)=>{novo.set(k,[0,1,2].map(i=>campo(n,i)));const a=armDe(n);if(!armadura.length||+armadura.at(-1).split('=')[1]!==a)armadura.push(k+'='+a)};
  for(const p of cab.get('ordem').split('|')){const[nome,...tr]=p.trim().split(/\s+/),ini=t;for(const x of tr)for(const n of faixa(x))n===0?poe(0,0):poe(t++,n);
    ordem.push(nome+' '+(ini===1&&novo.has(0)?0:ini)+'-'+(t-1));letras.push(ini+'='+nome);dupla.push(t-1)}
  comp.clear();for(const[k,v]of novo)comp.set(k,v);
  for(const k of['desdobra','linhas'])cab.delete(k);
  cab.set('ordem',ordem.join(' | '));cab.set('letras',letras.join(' '));cab.set('armadura',armadura.join(' '));if(dupla.length>1)cab.set('dupla',dupla.slice(0,-1).join(' '))}

/* ---------- outro tom ---------- */
/* Tudo anda o mesmo número de quintas (f), o que conserva a escrita: terça continua terça, sensível continua sensível. */
const quinta=(l,a)=>QUINTAS.indexOf(l)-1+7*a,deQuinta=i=>[QUINTAS[((i+1)%7+7)%7],Math.floor((i+1)/7)],nomeNota=([l,a])=>l+(a<0?'b'.repeat(-a):'#'.repeat(a));
function quintas(tom,s){ // s semitons acima, com a armadura mais simples para o tom
  if(!s)return 0;
  const m=tom.match(/^([A-G])([#b]?)(m?)/),k=quinta(m[1],ALT[m[2]])-(m[3]?3:0);
  return[0,1,2].map(j=>s*7%12-12*j).sort((a,b)=>Math.abs(k+a)-Math.abs(k+b))[0]}
/* os 12 tons, a partir de Dó: [semitons acima do original, nome] */
export const tons=tom=>seq(0,12).map(s=>{const m=tom.match(/^([A-G])([#b]?)(m?)/);return[s,nomeNota(deQuinta(quinta(m[1],ALT[m[2]])+quintas(tom,s)))+m[3],(SEMI[m[1]]+ALT[m[2]]+s+12)%12]}).sort((a,b)=>a[2]-b[2]);
const simples=(l,a,f)=>{let i=quinta(l,a)+f;const x=deQuinta(i)[1];if(Math.abs(x)>Math.max(1,Math.min(2,Math.abs(a))))i-=12*Math.sign(x);return deQuinta(i)};
const mudaNotas=(ps,f,d)=>ps.map(p=>{const[l,a]=simples(p[0],p[1],f);return[l,a,Math.round((midiDe(p)+d-SEMI[l]-a)/12)-1]}); // f quintas no nome, d semitons na altura
const mudaCifra=(a,f)=>a.replace(/^([A-G])([#b]?)/,(_,l,q)=>{let r=simples(l,ALT[q],f);if(['E#','B#','Cb','Fb'].includes(nomeNota(r)))r=deQuinta(quinta(...r)-12*Math.sign(r[1]));return nomeNota(r)}).replace(/\/([A-G])([#b]?)$/,(_,l,q)=>'/'+nomeNota(simples(l,ALT[q],f)));
/* armadura andando f0 quintas, sem passar de 6 acidentes: [armadura nova, quintas que andam no compasso n] */
function armaduraNova(armadura,f0){
  const arm=armadura.split(/\s+/).map(x=>x.split('=').map(Number)).sort((a,b)=>a[0]-b[0]);
  const trechos=arm.map(([n,k])=>[n,k+f0>6?f0-12:k+f0<-6?f0+12:f0,k]);
  return[trechos.map(([n,f,k])=>n+'='+(k+f)).join(' '),n=>(trechos.filter(([a])=>a<=n).at(-1)||trechos[0])[1]]}
/* só para o desenho: melodia um tom acima, como lê um instrumento em si bemol; o som sai da transcrição, que não muda */
function paraSib(M,cifras){
  const[armaduraMel,fDe]=armaduraNova(M.cab.armadura,2),comp=new Map();
  for(const[n,c]of M.comp){const d={...c};for(const v of['m','m2'])if(lista(c[v]))d[v]=c[v].map(x=>({...x,ps:mudaNotas(x.ps,fDe(n),2)}));if(cifras)d.c=c.c.map(([t,a])=>[t,mudaCifra(a,fDe(n))]);comp.set(n,d)}
  return{...M,cab:{...M.cab,armaduraMel},comp}}
function transpor(M,tom,s){
  const f0=quintas(tom,s),[armadura,fDe]=armaduraNova(M.cab.armadura,f0);M.cab.armadura=armadura;
  const cs=[...M.comp.values()];
  // para cima ou para baixo: o que deixa mais notas na região normal do instrumento
  const lado=(vs,lo,hi)=>{const ms=cs.flatMap(c=>vs.flatMap(v=>lista(c[v])?c[v].flatMap(x=>x.ps.map(midiDe)):[])),custo=d=>ms.filter(m=>m+d<lo||m+d>hi).length+Math.abs(d)*ms.length/60;return custo(s)<=custo(s-12)?s:s-12};
  const dm=lado(['m','m2'],55,88),db=lado(['b','b2'],GRAVE,64);
  const muda=(x,f,d)=>{x.ps=mudaNotas(x.ps,f,d)};
  // baixaria: a frase que passaria da corda mais grave sobe inteira uma oitava
  const frases=[],de=new Map();let frase=[];const fecha=()=>{if(frase.length)frases.push(frase);frase=[]};
  const sobeOitava=()=>{
    for(const q of frases){q.sobe=Math.min(...q.flatMap(([x])=>x.ps.map(midiDe)))+db<GRAVE;for(const[x]of q)de.set(x,q)}
    // frases emendadas por ligadura (até a 2ª casa, por exemplo) sobem juntas
    const ns=M.cab.ordem.split('|').flatMap(p=>p.trim().split(/\s+/).slice(1).flatMap(t=>[...faixa(t)])),vb=n=>{const c=M.comp.get(n),b=c&&(c.b2||c.b);return lista(b)?b:[]};
    const pares=ns.slice(1).map((n,i)=>[vb(ns[i]).at(-1),vb(n)[0]]).filter(([a,b])=>a?.liga&&de.has(a)&&de.has(b)).map(([a,b])=>[de.get(a),de.get(b)]);
    for(let mudou=true;mudou;){mudou=false;for(const[a,b]of pares)if(a.sobe!==b.sobe)a.sobe=b.sobe=mudou=true}
    for(const q of frases)for(const[x,f]of q)muda(x,f,q.sobe?db+12:db)};
  for(const c of cs){
    const f=fDe(c.n);
    for(const v of['m','m2'])if(lista(c[v]))for(const x of c[v])muda(x,f,dm);
    const b=c.b2||c.b;if(!lista(b))fecha();else for(const x of b)if(x.ps.length)frase.push([x,f]);else fecha();
    if(c.b2&&lista(c.b))for(const x of c.b)if(x.ps.length)muda(x,f,db);
    c.c=c.c.map(([t,a])=>[t,mudaCifra(a,f)])}
  fecha();sobeOitava()}

/* ---------- partitura ---------- */
let GL,LARG,CAB;
function glifos(g){
  GL=g;LARG={};
  for(const k in GL){const n=GL[k].match(/-?[\d.]+/g).map(Number),x=n.filter((_,i)=>i%2===0);LARG[k]=[Math.min(...x)/SP0,Math.max(...x)/SP0]}
  CAB=LARG.cabeca[1]}

class Desenho{
  constructor({cab,comp,TC},largura,sp,quebras,vista=VISTA,grade=null){ // grade: compassos de largura fixa, para o PDF (ver Grade)
    Object.assign(this,{cab,comp,TC,vista,grade,L:vista.letra,W:largura/sp,sp,o:[],pos:new Map(),usados:new Map(),sets:{},mapas:{},cols:new Map(),folga:9,y:1});
    const v=vista.ver,so=v.includes('m')&&v.includes('b')?null:v.includes('b')?'b':v.includes('m')||vista.cifraSib&&vista.sib?'m':'b'; // so: a pauta única, quando não são as duas; na cifra sozinha, só a armadura vem dela
    this.so=so;this.vozes=VOZES.filter(k=>v.includes(k[0]));this.comCifra=v.includes('c');this.barras=v==='c';
    this.ns=[...comp.keys()];this.primeiro=this.ns[0];this.ultimo=this.ns.at(-1);
    const arm=k=>[...this.mapa(k)].map(([n,v])=>[n,+v]).sort((a,b)=>a[0]-b[0]);
    this.arm=arm('armadura');this.arms={b:this.arm,m:cab.armaduraMel?arm('armaduraMel'):this.arm}; // a melodia em si bemol tem armadura própria
    if(this.arm[0][0]>this.primeiro)erro('a armadura precisa começar no compasso '+this.primeiro);
    for(const n of this.ns)this.acidentes(n);
    if(!quebras)return;
    quebras.forEach((a,i)=>this.sistema(seq(a,quebras[i+1]??this.ultimo+1)));
    this.H=this.y+1}
  set(k){return this.sets[k]??=faixa(this.cab[k]??(k==='paraestrela'&&this.cab.estrela?this.cab.paracoda:'')??'')}
  mapa(k){return this.mapas[k]??=new Map((this.cab[k]||'').split(/\s+/).filter(Boolean).map(x=>{const[a,b]=x.split('=');return[+a,b]}))}
  tem(k,n){return this.set(k).has(n)}
  f(v){return(v*this.sp).toFixed(2)}
  g(nome,x,y,e=1){if(!this.usados.has(nome))this.usados.set(nome,'g'+this.usados.size);
    this.o.push(`<use href="#${this.usados.get(nome)}" transform="translate(${this.f(x)} ${this.f(y)})scale(${(e*this.sp/SP0).toFixed(3)})"/>`)}
  ret(x,y,w,h){this.o.push(`<path d="M${this.f(x)} ${this.f(y)}h${this.f(w)}v${this.f(h)}h${this.f(-w)}z"/>`)}
  pol(pts){this.o.push('<path d="M'+pts.map(([x,y])=>this.f(x)+' '+this.f(y)).join('L')+'z"/>')}
  curva(d,w=.12){this.o.push(`<path fill="none" stroke="#000" stroke-linecap="round" stroke-width="${this.f(w)}" d="${d.replace(/-?[\d.]+(?:e-?\d+)?/g,m=>this.f(+m))}"/>`)}
  letra(t,x,y,tam,atr){this.o.push(`<text x="${this.f(x)}" y="${this.f(y)}" ${atr} font-size="${this.f(tam)}">${esc(t)}</text>`)}
  texto(t,x,y,anc='end'){this.letra(t,x,y,2.1*this.L,`text-anchor="${anc}" font-family="serif" font-style="italic"`)}

  get clavefa(){return this.vista.fa&&!this.barras}
  temArm(n){return this.arm.some(([k])=>k===n)}
  armadura(n,p){return this.arms[p].filter(([k])=>k<=n).at(-1)[1]}
  mudaTempo(n){return n!==this.primeiro&&this.comp.get(n).tc!==this.comp.get(n-1).tc}
  poeTempo(x,ys,tc){const corta=tc===4&&this.cab.formula!=='4/4';
    for(const y0 of ys)for(const[q,dy]of[[corta?'2':String(tc%1?tc*2:tc),2],[corta?'2':tc%1?'8':'4',4]])
      if('t'+q in GL)this.g('t'+q,x,y0+dy);else this.letra(q,x,y0+dy-.08,2.75,'font-family="serif" font-weight="900"')}
  /* sinais da mudança de armadura no compasso n, na pauta p: bequadros do que caiu e armadura nova */
  troca(n,p){
    const k=this.armadura(n,p);if(!this.temArm(n)||n===this.primeiro)return[[],k];
    const a=this.armadura(n-1,p);if(a===k)return[[],0];
    return[seq(0,Math.abs(a)).filter(i=>a*k<=0||i>=Math.abs(k)).map(i=>[a,i]),k]}
  /* as duas pautas juntas: {m, b, q}, com q = quantos sinais ocupa a maior; no começo da linha a armadura sempre aparece */
  trocas(n,inicio){
    const t={};for(const p of['m','b'])t[p]=this.so&&p!==this.so?[[],0]:inicio?[this.troca(n,p)[0],this.armadura(n,p)]:this.troca(n,p);
    return{...t,q:Math.max(...[t.m,t.b].map(([cai,k])=>cai.length+Math.abs(k)))}}
  poeArmadura(x,T,B,tr){
    if(this.so)return this.sinaisArmadura(x,T+(this.so==='b'&&this.clavefa?1:0),...tr[this.so]);
    return Math.max(this.sinaisArmadura(x,T,...tr.m),this.sinaisArmadura(x,B+(this.vista.fa?1:0),...tr.b))}
  sinaisArmadura(x,y0,cai,k){
    const A={1:[0,1.5,-.5,1,2.5,.5,2],'-1':[2,.5,2.5,1,3,1.5,3.5]};
    for(const[s,i,nome]of[...cai.map(([a,i])=>[a>0?1:-1,i,'n']),...seq(0,Math.abs(k)).map(i=>[k>0?1:-1,i,k>0?'#':'b'])]){this.g(nome,x,y0+A[s][i]);x+=1.05}
    return x}
  letrasCifra(a){
    const out=[];let ext=false;const limpo=this.vista.limpo;
    for(const ch of a){
      ext=ext||ch==='(';const sinal=ch==='#'||ch==='b',e=(ext?.72:1)*this.L*(limpo?sinal?1.3:ch==='°'?1.5:1:1),nome=(limpo&&!sinal&&'k'+ch in GL?'k':'c')+ch,w=(nome in GL?LARG[nome][1]-LARG[nome][0]:{M:1.95,a:1.28,d:1.28,',':.65}[ch]||1.12)*e+.22*e;
      out.push([ch,nome,e,({'°':limpo?.75:-.75,'#':-.75,b:-.45}[ch]||0)*e-(ext?.75*this.L:0),w]);if(ch===')')ext=false}
    return out}
  /* posições rítmicas do compasso: [tempo, espaço fixo antes, largura elástica] */
  colunas(n){
    if(this.cols.has(n))return this.cols.get(n);
    const c=this.comp.get(n),vozes=this.vozes.map(v=>c[v]).filter(lista),cifras=this.comCifra?c.c:[],s=new Set([0]);
    for(const v of vozes)for(const x of v)s.add(x.t);for(const[t]of cifras)s.add(t);
    if(this.barras||this.vozes.includes('b')&&(c.b==='/'||c.b==='-'))for(let i=0;i<Math.min(c.tc,c.len);i++)s.add(i);
    let sobra=0;const ts=[...s].sort((a,b)=>a-b),cols=ts.map((t,i)=>{
      const aqui=vozes.flat().filter(x=>x.t===t&&!x.graca);
      const larga=sobra;sobra=aqui.some(x=>segundas(x.ps))?CAB*.7:0;
      const ac=Math.max(0,...aqui.map(x=>(x.sinais.length?1.25+1.05*Math.max(0,...x.recuo):0)+(x.sinais.some(q=>Math.abs(q)===2)?.5:0)));
      const gr=Math.max(0,...vozes.map(v=>soma(v.filter(x=>x.t===t&&x.graca).map(x=>1.7+(x.sinais.length?1:0)))));
      return[t,(ac||.1)+gr+larga,1.3+(((ts[i+1]??c.len)-t)/.25)**.55]});
    cifras.forEach(([t,a],q)=>{ // cifras vizinhas não se tocam
      const i=cols.findIndex(z=>z[0]===t),t2=c.c[q+1]?.[0];let j=t2===undefined?-1:cols.findIndex(z=>z[0]===t2);if(j<0)j=cols.findIndex(z=>z[0]===null);if(j<0)j=cols.length;
      const falta=soma(this.letrasCifra(a).map(z=>z[4]))+.7-(cols[i][2]*.72+soma(cols.slice(i+1,j).map(z=>z[1]+z[2]*.72))+(j<cols.length?cols[j][1]:0));
      if(falta>0){if(j<cols.length)cols[j][1]+=falta;else cols.push([null,falta,0])}});
    this.cols.set(n,cols);return cols}
  acidentes(n){
    for(const pauta of['m','b']){
      const k=this.armadura(n,pauta),base={};for(const c of k>0?QUINTAS.slice(0,k):[...QUINTAS].reverse().slice(0,-k))base[c]=k>0?1:-1;
      const est={},fila=[];
      for(const v of[pauta,pauta+'2']){const voz=this.comp.get(n)[v],av=this.comp.get(n-1)?.[v],ant=lista(av)?av.at(-1):null;if(lista(voz))voz.forEach((x,i)=>fila.push([x,i===0&&ant?.liga?ant:null]))}
      fila.sort((a,b)=>a[0].t-b[0].t);
      for(const[x,ant]of fila){x.sinais=[];x.mostra=[];x.recuo=[];
        for(const p of x.ps){
          const ch=p[0]+p[2],vale=est[ch]??base[p[0]]??0,liga=ant&&ant.ps.some(q=>mesma(p,q)); // ligada do compasso anterior: não repete
          const m=p[1]!==vale&&!liga;x.mostra.push(m);if(m)x.sinais.push(p[1]);if(!liga)est[ch]=p[1]}
        x.ps.forEach((p,i)=>x.recuo.push(x.mostra[i]?x.ps.slice(0,i).filter((q,j)=>x.mostra[j]&&Math.abs(passo(p)-passo(q))<6).length:0))}}} // acidentes próximos, um ao lado do outro
  /* largura fixa, soma elástica e tudo o que vem antes do primeiro compasso */
  medidas(ns){
    const a0=ns[0],arm=this.trocas(a0,true);
    const x=1.8+.8+3.3+arm.q*1.05+(arm.q?.5:0)+(a0===this.primeiro||this.mudaTempo(a0)?2.6:0);
    const ini=ns.map(n=>{const q=n!==a0&&this.temArm(n)?this.trocas(n).q:0;return(this.tem('abre',n)?2.3:.9)+(q?q*1.05+.5:0)+(n!==a0&&this.mudaTempo(n)?2.6:0)});
    const fim=ns.map(n=>this.tem('fecha',n)?1.7:.5),cols=ns.map(n=>this.colunas(n));
    const fixo=soma(ini)+soma(fim)+soma(cols.flat().map(c=>c[1])),elast=soma(cols.flat().map(c=>c[2]));
    return{arm,x,cols,ini,fim,f:(this.W-.6-x-fixo)/elast}}
  /* grade do PDF, com n compassos por linha, todas começando na mesma margem: {s: largura do compasso, cab: espaço da clave e da armadura,
     s1 e x1: o mesmo na primeira linha, que ainda leva a fórmula de compasso e a anacruse (x1 já conta com elas), anac: largura da anacruse,
     dentro: a anacruse ocupa o lugar de um compasso, ini: primeiro compasso de cada linha,
     casas: compassos cheios demais, que ocupam mais de um lugar, fs: aperto de cada compasso} */
  medeGrade(n){
    const ns=this.ns,a=ns[0]===0?1:0,resto=ns.slice(a),pre=k=>this.medidas([k]).x,partes=(k,inicio)=>{const m=this.medidas(inicio||k===ns[0]?[k]:[k-1,k]),i=m.ini.length-1;return[m.ini[i]+m.fim[i]+soma(m.cols[i].map(z=>z[1])),soma(m.cols[i].map(z=>z[2]))]};
    const anac=a?soma(partes(0,true)):0,monta=dentro=>{
      let casas=new Map(),g;
      for(let volta=0;volta<3;volta++){
        const ini=[ns[0]];let usado=dentro?1:0;
        resto.forEach((k,i)=>{const c=casas.get(k)||1;if(usado+c>n&&(i||a)&&k!==ini.at(-1)){ini.push(k);usado=0}usado+=c});
        const cab=Math.max(...ini.slice(1).map(pre),0),x1=pre(ns[0])+anac,s1=(this.W-.6-x1)/(n-(dentro?1:0)),s=ini[1]?(this.W-.6-cab)/n:s1,comeca=new Set(ini);
        const mede=k=>{const[fixo,elast]=partes(k,comeca.has(k)),larg=ini[1]&&k>=ini[1]?s:s1;let c=casas.get(k)||1;const f=q=>(q*larg-fixo)/elast;return[c,f]};
        g={n,ini,cab,x1,s,s1,anac,dentro,casas,fs:resto.map(k=>{const[c,f]=mede(k);return f(c)})};
        const novas=new Map(casas);for(const k of resto){let[c,f]=mede(k);while(c<n&&f(c)<.6)c++;if(c>1)novas.set(k,c)}
        if([...novas].every(([k,c])=>casas.get(k)===c))break;casas=novas}
      return g};
    let g=monta(false);if(a&&n>1&&anac>.45*g.s)g=monta(true);
    return g}
  sistema(ns){
    (this.inicios??=[]).push([this.o.length,this.y*this.sp]); // onde começa cada linha, para o PDF
    const M=this.medidas(ns),a0=ns[0],G=this.grade,L=1.8;let R=this.W-.6,larg=null;this.folga=Math.min(this.folga,M.f);
    if(G){ // compassos de largura fixa: a linha acaba onde acaba o último, sem esticar
      const um=a0===this.primeiro,an=a0===0?1:0;
      larg=ns.map((n,i)=>an&&!i?G.anac:(um?G.s1:G.s)*(G.casas.get(n)||1));M.x=um?G.x1-G.anac:G.cab;R=M.x+soma(larg)}
    const corre=(T,B,ym,yc,yt)=>{
      let x=M.x;
      ns.forEach((n,i)=>{
        const x0=x,xs=new Map(),f=larg?(larg[i]-M.ini[i]-M.fim[i]-soma(M.cols[i].map(z=>z[1])))/soma(M.cols[i].map(z=>z[2])):M.f;x+=M.ini[i];
        for(const[t,antes,w]of M.cols[i]){x+=antes;if(t!==null)xs.set(t,x);x+=w*f}
        x+=M.fim[i];if(larg)x=x0+larg[i];if(i===ns.length-1)x=R;
        this.compasso(n,x0,x,xs,T,B,i===0,ym,yc,yt)});
      for(const v of this.vozes)this.ligas(ns,v,R)};
    // 1ª passada só mede até onde vão notas, hastes e vigas; a 2ª desenha
    const qtd=this.o.length,pos=new Map(this.pos);
    this.ext={m:[0,4],b:[0,4]};corre(0,0,0,0,0);
    const[mt,mb]=this.ext.m,[bt,bb]=this.ext.b;this.o.length=qtd;this.pos=pos;
    const marcas=ns.some(n=>['casa1','casa2','segno','paracoda','paraestrela','estrela','coda'].some(q=>this.tem(q,n))||this.mapa('letras').has(n));
    const mais=Math.max(0,this.L-1),um=this.so,limpo=this.vista.limpo,emCima=this.comCifra&&(um||limpo),hc=limpo?2.8:2.3,fio=limpo?.08:.11;let sobe,T,yc,B,yt,cima,baixo; // emCima: numa pauta só, a cifra vai por cima dela
    const temTexto=ns.some(n=>this.mapa('textos').has(n));
    if(um){
      const topo=Math.min(mt,bt),fundo=Math.max(mb,bb),dc=Math.max(1.3,-topo+(limpo?1.15:.8)),alto=emCima?dc+hc*this.L:-topo; // dc: da pauta à cifra
      sobe=emCima?alto+.5:Math.max(3.1,-topo+.9);
      T=B=this.y+(marcas?sobe+3.2+2.5*mais:Math.max(3.6+1.7*mais,alto+1));yc=T-dc;yt=B+Math.max(7.4,fundo+2.4)+1.4*mais;
      cima=Math.max(marcas?sobe+2.6+2.5*mais:0,a0>1?3.5+1.7*mais:0,alto);baixo=Math.max(fundo-4,um==='b'&&!this.barras&&!this.vista.fa?3.4:0,temTexto?yt-B-3.4:0)}
    else{
    const dc=Math.max(1.3,-mt+1.15),alto=emCima?dc+hc*this.L:-mt;
    sobe=emCima?alto+.5:Math.max(3.1,-mt+.9);T=this.y+(marcas?sobe+3.2+2.5*mais:Math.max(3.6+1.7*mais,alto+1)); // linha de cima da melodia
    if(emCima){yc=T-dc;B=T+Math.max(8.6,mb-bt+1.4)}
    else{yc=T+Math.max(9.3,mb+2.4)+1.8*mais;B=this.comCifra?yc+Math.max(1.9,-bt+.7)+.4*mais:T+Math.max(9,mb-bt+1.2)}yt=B+Math.max(7.4,bb+2.4)+1.4*mais; // cifras, linha de cima do baixo, textos
    cima=Math.max(marcas?sobe+2.6+2.5*mais:0,a0>1?3.5+1.7*mais:0,alto);baixo=Math.max(bb-4,temTexto?yt-B-3.4:0,0)}
    // para o PDF: linha de cima da melodia, linha de baixo do baixo e o que passa delas para cima e para baixo
    this.inicios.at(-1).push(...[T,B+4,cima,baixo].map(v=>v*this.sp));
    const pautas=um?[T]:[T,B];
    for(const y0 of pautas)for(let i=0;i<5;i++)this.ret(L,y0+i-fio/2,R-L,fio);
    if(!um){this.ret(L-.7,T-.3,.45,B+4.6-T);this.g('ponta_cima',L-.7,T-.3);this.g('ponta_baixo',L-.7,B+4.3)}this.ret(L-.08,T,.16,B+4-T);
    if(a0>1&&limpo)this.letra(String(a0),L,T-1.5,1.75*this.L,'text-anchor="start" font-family="serif" font-weight="700"');
    else if(a0>1){let x=L-.2;for(const d of String(a0)){if('n'+d in GL)this.g('n'+d,x,T-1.9,this.L);else this.texto(d,x,T-1.9,'start');x+=1.15*this.L}}
    else if(this.vista.sib&&(this.vozes.includes('m')||this.barras&&um==='m'))this.letra('Si♭',L-.2,T-1.9,2.1,'text-anchor="start" font-family="serif" font-style="italic"');
    let x=L+.8;if(um!=='b'||this.barras)this.g('clave',x,T+3);
    if(um==='m'||this.barras);else if(this.vista.fa)this.g('clavefa',x,B+1);else{this.g('clave',x,B+3);this.g('oito',x+1,B+7.2)}
    x=this.poeArmadura(x+3.3,T,B,M.arm);
    if(a0===this.primeiro||this.mudaTempo(a0))this.poeTempo(x+(M.arm.q?.5:0),pautas,this.comp.get(a0).tc);
    corre(T,B,T-sobe,yc,yt);
    this.y=Math.max(B+4+3.6,B+Math.max(bb,um?mb:0)+1.2,temTexto?yt+.8:0)}
  ligas(ns,v,R){
    const s=ns.flatMap(n=>{const z=this.comp.get(n)[v];return lista(z)?z.filter(x=>!x.graca).map(x=>[n,x]):[]});
    s.forEach(([n,x],i)=>{
      const sg=x.cima===false?-1:1,arco=(a,b,y)=>{if(x.x&&!x.ps.length)y-=.2;const h=Math.min(1.5,.55+(b-a)*.07);if((this.so||this.vista.limpo)&&sg<0){const e=this.ext[v[0]];e[0]=Math.min(e[0],y-.75-h*.75)}this.curva(`M${a} ${y+sg*.75}C${a+(b-a)*.25} ${y+sg*(.75+h)} ${a+(b-a)*.75} ${y+sg*(.75+h)} ${b} ${y+sg*.75}`,.16)};
      if(x.liga&&soa(x)){const p=s[i+1]?.[1];if(p&&soa(p)&&iguais(p.ps,x.ps))arco(x.X+CAB*.7,p.X+CAB*.3,x.Y);else arco(x.X+CAB*.7,Math.min(x.X+3,R),x.Y)}
      const av=this.comp.get(n-1)?.[v];
      if(i===0&&n===ns[0]&&lista(av)){const a=av.at(-1);if(a.liga&&soa(x)&&iguais(a.ps,x.ps))arco(x.X-1.7,x.X+CAB*.3,x.Y)}})}
  compasso(n,x0,x1,xs,T,B,primeiro,ym,yc,yt){
    const c=this.comp.get(n),alto=B+4-T,arm=this.trocas(n),pautas=this.so?[T]:[T,B],pontos=x=>{for(const y0 of pautas){this.g('ponto',x,y0+1.5);this.g('ponto',x,y0+2.5)}};
    this.pos.set('k,'+n,[x0+.8,T+2,0]); // começo do compasso, para achar o lugar mesmo sem notas
    if(!primeiro&&this.temArm(n)&&arm.q)x0=this.poeArmadura(x0+.6,T,B,arm)-.1;
    if(!primeiro&&this.mudaTempo(n)){this.poeTempo(x0+.6,pautas,c.tc);x0+=2.6}
    if(this.tem('abre',n)){const a=x0+(primeiro?.1:0);this.ret(a,T,.5,alto);this.ret(a+.8,T,.16,alto);pontos(a+1.25)}
    if(this.tem('fecha',n)||n===this.ultimo){this.ret(x1-.5,T,.5,alto);this.ret(x1-.96,T,.16,alto);if(this.tem('fecha',n))pontos(x1-1.65)}
    else{const f=this.vista.limpo?.12:.16;this.ret(x1-f,T,f,alto);if(this.tem('dupla',n))this.ret(x1-.6,T,f,alto)}
    for(const[k,d]of[['casa1','v1'],['casa2','v2']])if(this.tem(k,n)){
      this.ret(x0+.15,ym-2,x1-x0-(this.tem(k,n+1)?.15:.5),.12);
      if(!this.tem(k,n-1)){this.ret(x0+.15,ym-2,.12,1.7);this.g(d,x0+.7,ym-.2);this.g('v.',x0+1.9,ym-.2)}}
    let mx=x0+.2;
    if(this.tem('segno',n)){
      const a=mx+1,b=ym-1;
      this.curva(`M${a+.7} ${b-.75}C${a+.3} ${b-1.4} ${a-.9} ${b-1.2} ${a-.65} ${b-.45}C${a-.4} ${b+.1} ${a+.5} ${b-.1} ${a+.65} ${b+.5}C${a+.8} ${b+1.2} ${a-.4} ${b+1.4} ${a-.7} ${b+.75}`,.3);
      this.curva(`M${a+.9} ${b-1.2}L${a-.9} ${b+1.2}`,.14);this.g('ponto',a-1.15,b+.1);this.g('ponto',a+.75,b-.1);mx+=2.9}
    if(this.tem('coda',n)){this.g('coda',mx+1.4,ym-.9);if(this.mapa('letras').has(n))mx+=3.6}
    if(this.mapa('letras').has(n)){
      const q=this.mapa('letras').get(n),l='s'+q,z=this.L,w=(l in GL?LARG[l][1]:Math.max(2,[...q].reduce((s,c)=>s+(/[ilt.1 ]/.test(c)?.9:/[mwMW]/.test(c)?2.4:1.5),0)))*z;
      if(l in GL)this.g(l,mx+.4,ym,z);else this.letra(q,mx+.4,ym,2.7*z,'font-family="serif" font-weight="700"');
      const a=mx,b=ym-2*z-.4,e=w+.8,h=2*z+.8;this.curva(`M${a} ${b}L${a+e} ${b}L${a+e} ${b+h}L${a} ${b+h}L${a} ${b}`)}
    if(this.tem('estrela',n))this.g('estrela',mx,ym);
    const ve=this.tem('paraestrela',n);if(this.tem('paracoda',n))this.g('coda',x1-(ve?4.6:1.9),ym-.9);if(ve)this.g('estrela',x1-2.4,ym);
    if(this.mapa('textos').has(n))this.texto(this.mapa('textos').get(n).replace(/_/g,' '),x1-.4,yt);
    for(const[v,Y,desl]of[['m',T,0],['b',B,this.vista.fa?12:7]]){ // desl: graus que a clave desloca em relação à de sol
      if(this.barras){if(v==='m'&&n>0)for(let t=0;t<c.tc;t++)if(xs.has(t))this.g('barra',xs.get(t),T+2);continue}
      if(!this.vozes.includes(v))continue;
      const dois=lista(c[v+'2']);
      if(lista(c[v]))this.voz(c[v],xs,Y,v,n,desl,!dois?0:c[v].every(x=>!x.ps.length)&&v==='b'?2:-1);
      else if(c[v]==='R'||c[v]==='S')this.ret((xs.get(0)+x1)/2-1,Y+1,1.3,.5);
      else for(let t=0;t<c.tc;t++)if(xs.has(t))this.g('barra',xs.get(t),Y+2);
      if(dois)this.voz(c[v+'2'],xs,Y,v+'2',n,desl,v==='m'?1:0,c[v])}
    if(this.comCifra)for(const[t,a]of c.c)this.pos.set('c,'+n+','+t,this.cifra(a,xs.get(t),yc))}
  cifra(a,x,y){
    const x0=x;
    for(const[ch,nome,e,dy,w]of this.letrasCifra(a)){if(nome in GL)this.g(nome,x-LARG[nome][0]*e,y+dy,e);else this.letra(ch,x,y+dy,2.3*e,'font-family="Helvetica,Arial,sans-serif"');x+=w}
    const w=x-.22-x0;return[x0+w/2,y-.85*this.L,w]}
  sinal(alt,x,y,e=1){
    if(alt===2)for(const q of[1,-1])this.curva(`M${x+.05} ${y-.42*q*e}L${x+.9*e} ${y+.42*q*e}`,.2);
    else if(alt===-2){this.g('b',x-.7*e,y,e);this.g('b',x+.1,y,e)}
    else this.g({1:'#','-1':'b',0:'n'}[alt],x,y,e)}
  /* dir: -1 = voz de cima (hastes para cima), 1 = voz de baixo, 2 = ritmo em x por cima da pauta, 0 = voz única */
  voz(v,xs,Y,qual,n,desl,dir=0,outra=[]){
    const ext=this.ext[qual[0]],yx=dir===2?Y-1.8:Y+2,yp=dir===2?-3.8:dir*2,ve=(...ys)=>{for(const y of ys){ext[0]=Math.min(ext[0],y-Y);ext[1]=Math.max(ext[1],y-Y)}};
    const yn=p=>Y+4-(7*p[2]+IDX[p[0]]+desl-30)/2,G=CAB*.62;
    v.forEach((x,i)=>{
      let X=xs.get(x.t);
      if(!soa(x)){
        if(temF(x)&&x.f!=='q')this.ret(X,Y+(x.f==='w'?1:1.5)+yp,1.3,.5);else this.g({t:'p16',s:'p16',e:'p8',q:'p4'}[x.f],X,Y+2+yp);
        for(let k=0;k<x.p;k++)this.g('ponto',X+1.5+k*.6,Y+1.5+yp);if(dir)ve(Y+yp+.5,Y+yp+3.5);
        Object.assign(x,{X,topo:Y+yp+.5,fundo:Y+yp+3.5});return}
      if(outra.some(z=>z.t===x.t&&z.ps.some(q=>x.ps.some(p=>passo(q)-passo(p)===1))))X+=CAB; // esbarraria na outra voz
      let ys=x.ps.map(yn);
      if(x.graca){
        const depois=v.slice(i).filter(z=>z.t===x.t),alvo=depois.find(z=>!z.graca)||erro('compasso '+n+': apojatura sem nota depois'),y=ys[0];
        X-=(alvo.sinais?.length?1.25:0)+soma(depois.filter(z=>z.graca).map(z=>1.6+(z.sinais.length?1:0)))-(x.sinais.length?1:0);
        this.g('cabeca',X,y,.62);for(let l=Y-1;l>=y-.01;l--)this.ret(X-.2,l-.05,G+.4,.1);
        const h=X+G-.1,fila=v.filter(z=>z.t===x.t&&z.graca);this.ret(h,y-2.2,.1,2.1);
        if(fila.length===1)this.g('bandeira_cima',h,y-2.2,.62);
        else if(x!==fila[0]){const a=fila[0].haste,b=[h+.1,y-2.2];for(const q of[0,.5])this.pol([[a[0],a[1]+q],[b[0],b[1]+q],[b[0],b[1]+q+.28],[a[0],a[1]+q+.28]])}
        x.haste=[h,y-2.2];if(x.sinais.length)this.sinal(x.ps[0][1],X-.85,y,.65);
        if(x===fila[0]){const z=xs.get(x.t);this.curva(`M${X+.3} ${y+.7}C${X+.8} ${y+1.2} ${z-.5} ${y+1.2} ${z-.1} ${y+.7}`,.1)}
        ve(y-2.4,y+1)
      }else{
        if(x.x){if(x.f==='h')this.curva(`M${X+CAB/2} ${yx-.6}L${X+CAB+.1} ${yx}L${X+CAB/2} ${yx+.6}L${X-.1} ${yx}L${X+CAB/2} ${yx-.6}`,.2);else this.g('x',X,yx);ys=[...ys,yx]}
        x.lado=segundas(x.ps);const direita=x.ps.map(p=>x.lado&&x.ps.some(q=>passo(p)-passo(q)===1)&&!x.ps.some(q=>passo(p)-passo(q)===2&&x.ps.some(z=>passo(p)-passo(z)===1)));
        x.ps.forEach((p,q)=>{const y=ys[q],m=y-Y,Xn=X+(direita[q]?CAB-.13:0);
          if(temF(x)&&x.f!=='q')this.meia(Xn,y);else this.g('cabeca',Xn,y);
          if(x.mostra[q])this.sinal(p[1],X-1.2-1.05*x.recuo[q]-(outra.length&&X!==xs.get(x.t)?CAB:0),y);if(x.mostra[q]&&this.vista.limpo)ve(y-1.4);
          for(let k=0;k<x.p;k++)this.g('ponto',X+(x.lado?CAB:0)+CAB+.4+k*.6,y-(Math.abs(m-Math.round(m))>.01?0:.5));
          for(let l=Y+5;l<=y+.01;l++)this.ret(X-.35,l-.06,CAB+.7,.12);
          for(let l=Y-1;l>=y-.01;l--)this.ret(X-.35,l-.06,CAB+.7,.12)});
        if(x.x&&!x.ps.length&&x.p)this.g('ponto',X+1.7,yx-.5);
        ve(Math.min(...ys)-.6,Math.max(...ys)+.6)}
      Object.assign(x,{X,Y:ys[0],ys,topo:Math.min(...ys)-.5,fundo:Math.max(...ys)+.5});if(x.ps.length)this.pos.set(qual+','+n+','+i,[X+CAB/2,ys[0],CAB])});
    // hastes: um grupo por tempo; em 2/4, quatro colcheias seguidas ficam juntas
    const reais=v.filter(x=>!x.graca),so8=this.comp.get(n).tc===2&&reais.every(x=>(x.ps.length||x.x)&&x.f==='e'&&!x.p&&!x.tri),grupos=new Map();let corte=0;
    for(const x of reais){
      if(!soa(x)){corte++;continue}
      const ch=temF(x)?'q'+x.t:corte+','+(so8?0:Math.floor(x.t+1e-6));if(!grupos.has(ch))grupos.set(ch,[]);grupos.get(ch).push(x)}
    for(const gr of grupos.values()){
      const baixo=gr.map(x=>Math.max(...x.ys)),topo=gr.map(x=>Math.min(...x.ys)),meio=Y+2,cima=dir===1?false:dir?true:Math.max(...baixo)-meio>meio-Math.min(...topo),sg=cima?-1:1;
      const hx=gr.map(x=>x.X+(cima||x.lado?CAB-.13:0)),[pe,ponto]=cima?[baixo,topo]:[topo,baixo]; // de onde sai a haste; cabeça mais próxima da viga
      for(const x of gr){x.cima=cima;x.gr=gr}
      const alcanca=(x,p)=>{x.topo=Math.min(x.topo,p);x.fundo=Math.max(x.fundo,p)};
      if(gr.length===1){
        if(gr[0].f==='w')continue;
        let p=ponto[0]+sg*3.4;if(!dir)p=cima?Math.min(p,meio):Math.max(p,meio);alcanca(gr[0],p);this.ret(hx[0],Math.min(p,pe[0]),.13,Math.abs(p-pe[0]));
        for(let q=0;q<(VIGAS[gr[0].f]||0);q++)this.g(cima?'bandeira_cima':'bandeira_baixo',hx[0],p-sg*.85*q);
        ve(p);continue}
      const inc=Math.max(-1,Math.min(1,(ponto.at(-1)-ponto[0])*.45))/(hx.at(-1)-hx[0]),base=ponto.map((y,i)=>y+sg*3.1-inc*(hx[i]-hx[0]));
      const y0=cima?Math.min(...base):Math.max(...base),linha=h=>y0+inc*(h-hx[0]);
      const viga=(a,b,k)=>{const q=-sg*.78*k,e=-sg*.48;this.pol([[a,linha(a)+q],[b,linha(b)+q],[b,linha(b)+q+e],[a,linha(a)+q+e]])};
      hx.forEach((h,i)=>{const p=linha(h);alcanca(gr[i],p);gr[i].centro=[h,p];this.ret(h,Math.min(p,pe[i]),.13,Math.abs(p-pe[i]))});
      ve(linha(hx[0]),linha(hx.at(-1)));viga(hx[0],hx.at(-1)+.13,0);
      for(const nivel of[2,3])for(let i=0;i<gr.length;i++){
        if(VIGAS[gr[i].f]<nivel)continue;
        let j=i;while(j+1<gr.length&&VIGAS[gr[j+1].f]>=nivel)j++;
        if(j>i)viga(hx[i],hx[j]+.13,nivel-1);else if(i===0)viga(hx[i],hx[i]+1.1,nivel-1);else viga(hx[i]-1,hx[i]+.13,nivel-1);
        i=j}}
    // tercinas: só o número quando a viga junta tudo; com pausa ou figuras separadas, também o colchete
    for(let i=0;i<reais.length;i++){
      if(!reais[i].tri)continue;
      const q=[];let d=0;do{q.push(reais[i]);d+=reais[i].d}while(Math.abs(d*2-Math.round(d*2))>1e-3&&reais[i+1]?.tri&&++i);
      const cima=(q.find(soa)??q[0]).cima??true,junto=q.every(x=>x.gr&&x.gr===q[0].gr),meio=q.length===3&&q[1].centro;
      if(junto&&meio){const y=meio[1]+(cima?-.5:1.5);this.g('n3',meio[0]-.4,y,.8);ve(y-1.1,y+.2);continue}
      const a=q[0].X,b=q.at(-1).X+CAB,m=(a+b)/2,y=cima?Math.min(...q.map(x=>x.topo))-.6:Math.max(...q.map(x=>x.fundo))+1.6;
      this.g('n3',m-.4,y,.8);ve(y-1.1,y+.3);
      if(!junto){const l=y-.5,p=cima?.6:-.6;this.curva(`M${a} ${l+p}L${a} ${l}L${m-.8} ${l}`);this.curva(`M${m+.9} ${l}L${b} ${l}L${b} ${l+p}`)}}
    for(const x of v)if(x.fermata){
      const a=x.X+CAB/2,y=Math.min(Y-.7,x.topo-.6);this.curva(`M${a-1.2} ${y}C${a-1.1} ${y-1.8} ${a+1.1} ${y-1.8} ${a+1.2} ${y}`,.22);this.g('ponto',a-.25,y-.2);ve(y-1.7)}}
  /* cabeça de mínima: elipse inclinada com furo */
  meia(x,y){
    const elipse=(a,b,ang,volta)=>{const c=Math.cos(ang),q=Math.sin(ang);
      return'M'+seq(0,24).map(i=>{const t=volta*i*Math.PI/12,u=a*Math.cos(t),w=b*Math.sin(t);return this.f(x+CAB/2+u*c+w*q)+' '+this.f(y+u*q-w*c)}).join('L')+'z'};
    this.o.push(`<path d="${elipse(CAB/2+.03,.46,-.42,1)}${elipse(CAB/2-.1,.24,-.6,-1)}"/>`)}
  paraPdf(){return{W:this.W*this.sp,H:this.H*this.sp,itens:this.o,sistemas:this.inicios,glifos:new Map([...this.usados].map(([k,i])=>[k,[i,GL[k]]])),extra:k=>GL[k]}}
  svg(){
    const w=this.f(this.W),h=this.f(this.H);
    return`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>`+[...this.usados].map(([k,i])=>`<path id="${i}" d="${GL[k]}"/>`).join('')+'</defs>\n'+this.o.join('\n')+'\n</svg>\n'}
}

/* escolhe as linhas: pelo menos 4 compassos, de preferência começando nas partes */
function quebrar(M,vista){
  const POR_LINHA=vista.letra>1?2:4; // letras maiores pedem linhas com menos compassos
  const A=new Desenho(M,LARGA,4.23,null,vista),E=new Desenho(M,ESTREITA,3.4,null,vista),fim=A.ultimo+1,partes=A.mapa('letras'),melhor=new Map([[fim,[0,null]]]);
  for(let a=fim-POR_LINHA;a>=A.primeiro;a--)for(let b=a+POR_LINHA+(a===0?1:0);b<=Math.min(fim,a+9);b++){
    if(!melhor.has(b))continue;
    const ns=seq(a,b),fa=A.medidas(ns).f,fe=E.medidas(ns).f;
    const custo=melhor.get(b)[0]+Math.log(Math.max(fa,.05)/1.3)**2+6*Math.max(0,.78-fe)+.12*ns.slice(1).filter(n=>partes.has(n)).length+.02;
    if(!melhor.has(a)||custo<melhor.get(a)[0])melhor.set(a,[custo,b])}
  if(!melhor.has(A.primeiro))return[A.primeiro]; // música com menos de 4 compassos: uma linha só
  const out=[A.primeiro];while(melhor.get(out.at(-1))[1]!==fim)out.push(melhor.get(out.at(-1))[1]);
  return out}

/* n compassos por linha, a pedido: as notas crescem quando sobra espaço e diminuem quando falta; se nem assim couber, usa menos compassos */
function quebrarEm(M,largura,n,vista,tamanhos,folga){
  const ns=[...M.comp.keys()],anacruse=ns[0]===0?1:0,total=ns.length-anacruse,D=tamanhos.map(sp=>[sp]);
  for(;;n--){
    const linhas=seq(0,Math.ceil(total/n)).map(i=>i*n),resto=total-linhas.at(-1);
    if(linhas.length>1&&resto<n/2)linhas[linhas.length-1]=linhas.at(-2)+Math.ceil((n+resto)/2); // última linha curta demais: divide com a anterior
    const ini=linhas.map((i,j)=>j?ns[i+anacruse]:ns[0]);let f;
    for(const d of D){d[1]??=new Desenho(M,largura,d[0],null,vista);f=Math.min(...ini.map((a,j)=>d[1].medidas(seq(a,ini[j+1]??ns.at(-1)+1)).f));if(f>=folga)return[ini,d[0],n]}
    if(f>=.45||n===1)return[ini,D.at(-1)[0],n]}}

/* diagramações possíveis para o PDF, com a largura útil da folha: compassos todos do mesmo tamanho, n por linha; pdf.js escolhe a que melhor enche as folhas.
   Cada uma: {n, sp: tamanho da nota, custo: quanto se afasta do espaçamento ideal, desenha()} */
function paraFolhas(M,vista,largura){
  const IDEAL=4.7;vista={...vista,limpo:true};
  if(vista.ver.includes('m')&&[...M.comp.values()].every(c=>!lista(c.b)&&!lista(c.b2)))vista.ver=vista.ver.replace('b',''); // sem baixaria escrita, a pauta do baixo só teria barras: fica de fora
  const out=[],pedido=vista.porLinha,max=Math.max(1,M.comp.size-(M.comp.has(0)?1:0));let reserva=null;
  const tamanhos=pedido?[6.4,5.8,5.2,4.8,4.5,4.3,4.1,3.9,3.7,3.5,3.2,2.9,2.6]:[4.9,4.7,4.5,4.3,4.1,3.9,3.7,3.5];
  for(let n=Math.min(pedido||8,max);n>=1&&!(pedido&&out.length);n--)for(const sp of tamanhos){
    const g=new Desenho(M,largura,sp,null,vista).medeGrade(n),fs=[...g.fs].sort((a,b)=>a-b),min=fs[0],meio=fs[fs.length>>1];
    const o={n,sp,custo:6*Math.log(sp/IDEAL)**2+.5*Math.log(Math.max(meio,.05)/1.55)**2+2*Math.max(0,.75-min)+(g.casas.size&&.6+3*g.casas.size/fs.length),
      desenha:()=>new Desenho(M,largura,sp,g.ini,vista,g).paraPdf()};
    if(min>=.5)out.push(o);else if(!reserva||min>reserva[0])reserva=[min,o]}
  return out.length?out:[reserva[1]]}

/* acordes secos do compasso; os ligados entre si viram um só */
function secosDe(c){
  const out=[];if(!lista(c.b))return out;
  c.b.forEach((x,i)=>{if(!x.x)return;const a=c.b[i-1];if(a?.x&&a.liga&&!x.ps.length)out.at(-1).d+=x.d;else out.push({t:x.t,d:x.d,ps:x.ps})});
  return out}

/* ---------- pandeiro ----------
   Levada medida golpe a golpe numa gravação de pandeiro de choro a 90 bpm (medianas de cerca de 120 compassos): força de cada toque e
   quanto cada semicolcheia adianta ou atrasa, em tempos. As letras são os toques; o número identifica o toque em sons/instrumentos.json. */
const TOQUE={p:62,o:70,j:54,l:42,G:64}; // p polegar preso, o ponta dos dedos, j platinela, l golpe leve, G grave solto
const BALANCO=[0,.031,-.057,-.061,0,.037,-.052,-.059],FORCA=[.94,.92,1,.96,1,1,.98,.96];
const LEVADA='pojlGojG',VIRADA=['pojlGGpG','poGppoGG']; // variações do fim da frase e do fim da parte
/* golpes de um compasso: [tempo, toque, força] */
function pandeiro(TC,fim){
  if(TC===3)return[[0,'G',.9],[.5,'o',.8],[1,'j',.9],[1.5,'o',.8],[2,'j',.8],[2.5,'o',.9]];
  if(TC===1.5)return[[0,'G',.9],[.5,'j',.85],[1,'j',.75]];
  const e=TC/2; // no 2/2 a levada ocupa o compasso inteiro
  return[...(fim?VIRADA[fim-1]:LEVADA)].map((g,i)=>[(i*.25+BALANCO[i])*e,g,FORCA[i]])}

/* ---------- batida do violão que faz a cifra ----------
   Mão direita: o polegar (p) toca os bordões; indicador, médio e anelar (d) tocam juntos as três cordas de cima.
   p: [tempo, 0 = baixo da cifra ou 5 = baixo alternado, duração, força]; d: [tempo, duração, força, espalha (arpejado de leve), dedo (só ele: 1 i, 2 m, 3 a)].
   Tempos de um compasso 2/4 (no 2/2 tudo dobra) ou 3/4; vários compassos se alternam. A do choro foi medida num violão de 7 cordas sozinho, a 60 bpm
   (playalong de Acariciando): polegar forte, que soa quase três semicolcheias; dedos nas outras três, a do meio mais fraca (às vezes falta) e a última curta,
   abafada e um fio adiantada. O 3-3-2 do baião vem de gravações do Regional Choro da Terra; as outras seguem o desenho usual do gênero, de ouvido a conferir. */
const BATIDAS={
  choro:[{p:[[0,0,.72,.84],[1,5,.72,.78]],d:[[.25,.3,.5],[.5,.18,.34],[.74,.16,.53],[1.25,.36,.5],[1.74,.16,.53]]},
         {p:[[0,0,.72,.84],[1,5,.72,.78]],d:[[.25,.3,.5],[.5,.18,.34],[.74,.16,.53],[1.25,.3,.48],[1.5,.18,.34],[1.74,.16,.53]]}],
  cancao:[{p:[[0,0,1,.68],[1,5,1,.58]],d:[[.25,.75,.88,0,1],[.5,.5,.92,0,2],[.75,.25,1,0,3],[1.5,.5,.62,1]]}],
  samba:[{p:[[0,0,.95,.56],[1,5,.95,.76]],d:[[0,.3,.5],[.5,.4,.52],[1.25,.3,.6],[1.75,.4,.56]]},
         {p:[[0,0,.95,.56],[1,5,.95,.76]],d:[[.25,.3,.54],[.75,.45,.6],[1.5,.4,.54]]}],
  maxixe:[{p:[[0,0,.95,.74],[1,5,.95,.68]],d:[[.25,.4,.58],[.75,.22,.5],[1,.35,.46],[1.5,.35,.54]]}],
  polca:[{p:[[0,0,.6,.72],[1,5,.6,.66]],d:[[.5,.2,.56],[.75,.18,.44],[1.5,.3,.56]]}],
  schottisch:[{p:[[0,0,.8,.72],[1,5,.8,.66]],d:[[.5,.35,.54],[1.5,.35,.54]]}],
  baiao:[{p:[[0,0,.7,.76],[.75,0,.7,.68]],d:[[.25,.2,.4],[.75,.25,.56],[1,.25,.42],[1.5,.4,.62]]}],
  frevo:[{p:[[0,0,.6,.72],[1,5,.6,.68]],d:[[.5,.25,.54],[1,.25,.44],[1.5,.25,.58]]}],
  valsa:[{p:[[0,0,2.9,.76]],d:[[1,.75,.62,1],[2,.7,.54,1]]},{p:[[0,5,2.9,.68]],d:[[1,.75,.62,1],[2,.7,.54,1]]}],
  valsinha:[{p:[[0,0,2.9,.74]],d:[[.5,2.4,.88,0,1],[1,1.9,.92,0,2],[1.5,1.4,1,0,3],[2,.9,.9,0,2],[2.5,.45,.82,0,1]]},
            {p:[[0,5,2.9,.68]],d:[[1,.85,.62,1],[2,.85,.54,1]]}], // valsa lenta: dedilhado num compasso, batido no outro
  mazurca:[{p:[[0,0,.95,.7]],d:[[1,.7,.62],[2,.6,.46]]}],
  tres:[{p:[[0,0,1.4,.74]],d:[[.5,.35,.48],[1,.35,.44]]}]}; // 3/8
function batida(genero,TC,bpm){
  const g=(genero||'').toLowerCase();
  if(TC===1.5)return BATIDAS.tres;
  if(TC===3)return/mazurca/.test(g)?BATIDAS.mazurca:bpm<=100?BATIDAS.valsinha:BATIDAS.valsa;
  return BATIDAS[/^choro/.test(g)?'choro':/bai[ãa]o|forr[óo]/.test(g)?'baiao':/can[çc][ãa]o/.test(g)?'cancao':/samba|partido/.test(g)?'samba':/maxixe|tango|lundu/.test(g)?'maxixe':/polca/.test(g)?'polca':/schott|x[óo]tis/.test(g)?'schottisch':/frevo|marcha/.test(g)?'frevo':'choro']}
/* baixo alternado: a quinta do acorde; na cifra com baixo trocado, a fundamental */
function alternado(a){
  const r=baixoDe(a),f=baixoDe(a.split('/')[0]);if(f!==r)return f;
  const q=/°|b5/.test(a)?6:/#5/.test(a)?8:7;return r+q<=47?r+q:r+q-12}

/* ---------- som: a sequência tocada, em tempos ---------- */
function tocar({cab,comp},num,meta){
  const D={m:[],b:[],c:[],p:[],hm:[],hb:[],ch:[],bars:[],bt:[],tb:[],sec:[]};let acorde=null,T=0,ja=-1;const pend=Object.fromEntries(VOZES.map(v=>[v,new Map()]));let presas=[]; // presas: acorde seco ligado ao compasso seguinte
  const partes=cab.ordem.split('|').map(p=>p.trim().split(/\s+/)),ordem=partes.flatMap((p,i)=>p.slice(1).flatMap(tr=>[...faixa(tr)].map(n=>[i,n])));
  const temCifra=[...comp.values()].some(c=>c.c.length);let frase=0; // frase: compassos desde o começo da parte
  ordem.forEach(([i,n],j)=>{
    const c=comp.get(n)||erro('ordem: o compasso '+n+' não existe'),ultimo=j===ordem.length-1,lim=ultimo&&cab.fim?+cab.fim:99;
    if(i!==ja){ja=i;frase=0;D.sec.push([T,partes[i][0]])}
    if(n>0)frase++;
    const TC=c.tc;D.bars.push(n);D.bt.push(T);D.tb.push(TC);
    for(const v of VOZES){const k0=v[0],guia=v==='m'||v==='b2'||v==='b'&&!c.b2; // guia: a voz que a marca na partitura segue
      if(!lista(c[v])){pend[v]=new Map();continue}
      for(let q=0;q<c[v].length;q++){
        const x=c[v][q];if(x.t>=lim)break;
        if(!x.ps.length){pend[v]=new Map();continue}
        const k=num.get(v+','+n+','+q);
        if(x.graca){const fila=c[v].filter(z=>z.t===x.t&&z.graca);D[k0].push([arr(Math.max(0,T+x.t-.1*(fila.length-fila.indexOf(x))),4),.1,midiDe(x.ps[0]),.5,k]);continue}
        const novo=new Map();
        for(const m of x.ps.map(midiDe)){
          let ev=pend[v].get(m);
          if(ev)ev[1]=arr(ev[1]+x.d,4); // ligada: só prolonga
          else{ev=[arr(T+x.t,4),arr(x.d,4),m,x.t===0?.8:x.t%1===0?.74:.66,k];D[k0].push(ev)}
          if(x.liga)novo.set(m,ev)}
        pend[v]=novo;if(guia)D['h'+k0].push([arr(T+x.t,4),k])}}
    for(const[t,a]of c.c)D.ch.push([T+t,a,num.get('c,'+n+','+t)]);
    const em=t=>c.c.filter(([u])=>u<=t+1e-6).at(-1)?.[1]??acorde;
    // golpes: [tempo, duração, força, espalha, dedo]; baixos: [tempo, duração, força, alterna]
    let golpes=[],baixos=[];
    if(n>0&&c.b!=='S'&&!c.muda){
      const secos=secosDe(c),corta=secos[0]?.t<1&&c.b.every(x=>!x.ps.length)?0:Math.min(99,...secos.map(x=>x.t)); // ritmo que começa com pausa curta: ela cala o acompanhamento
      if(ultimo&&!cab.fim){golpes=[[0,TC*.9,.56,1]];baixos=[[0,TC*.95,.76]]}
      else{
        const bs=batida(meta.genero,TC,meta.bpm),x=bs[(frase-1)%bs.length],e=TC===4?2:1;
        golpes=x.d.map(([t,d,...r])=>[t*e,d*e,...r]);baixos=x.p.map(([t,alt,d,v])=>[t*e,d*e,v,alt])}
      baixos=baixos.filter(b=>b[0]<corta-1e-6);golpes=golpes.filter(g=>g[0]<corta-1e-6);
      for(const[t]of c.c)if(t<corta&&!baixos.some(b=>Math.abs(b[0]-t)<.01))baixos.push([t,.5,.6]); // acorde novo: o polegar marca
      golpes.push(...secos.map(x=>[x.t,x.d,x.t%1===0?.62:.54]));
      const so=(c.b2?[]:secos).filter(x=>!x.ps.length).map(x=>[x.t,x.d,.68]);
      if(c.b==='R')baixos=[];
      else if(lista(c.b))baixos=[...(c.b.some(x=>x.ps.length)?baixos.map(([t,d,v,alt])=>[t,d,v*.62,alt,1]):[]),...so]; // com baixaria, o polegar fica leve e sai do grave
      else baixos.push(...so)}
    // acorde ligado ao do compasso anterior: não toca de novo, só dura mais
    const cont=presas.length&&golpes[0]?.[0]===0&&lista(c.b)&&c.b[0].x&&!c.b[0].ps.length;
    if(cont){for(const e of presas)e[1]=arr(e[1]+golpes[0][1],4);golpes.shift();baixos=baixos.filter(b=>b[0]>0)}
    const antes=D.c.length,fimSeco=lista(c.b)&&c.b.at(-1).x&&c.b.at(-1).liga?c.len-1e-6:Infinity;
    const troca=t=>c.c.find(([u])=>u>t+1e-6)?.[0]??99; // nada soa por cima do acorde seguinte
    for(const[t,dur,v,espalha,dedo]of golpes)if(t<lim&&em(t)){
      const ab=abertura(em(t)),d=Math.min(dur,Math.max(.12,troca(t)-t));
      (dedo?[ab[Math.min(dedo,ab.length)-1]]:ab).forEach((m,i)=>D.c.push([arr(T+t,4),arr(d,4),m,v,dedo||Math.min(3,i+1),espalha?1:0]))}
    for(const[t,dur,v,alt,sobe]of baixos)if(t<lim&&em(t)){
      const novo=c.c.some(([u])=>Math.abs(u-t)<.01);let r=alt&&!(novo&&t>0)?alternado(em(t)):baixoDe(em(t));if(r<GRAVE)r+=12;if(sobe&&r<40)r+=12;
      D.c.push([arr(T+t,4),arr(Math.min(dur,Math.max(.2,troca(t)-t)),4),r,v,0,0])}
    if(!(cont&&!golpes.length&&fimSeco<9))presas=D.c.slice(antes).filter(e=>e[0]+e[1]>=T+fimSeco);
    // pandeiro: cala nas pausas do acompanhamento, acentua os acordes secos e faz virada no fim da frase e da parte
    if(n>0){
      const secos=secosDe(c).map(x=>x.t),corta=secos.length?Math.min(...secos):99,resto=ordem.length-1-j;
      if(ultimo&&!cab.fim)D.p.push([T,.5,TOQUE.G,1]);
      else if(c.b!=='S'&&!(c.muda&&temCifra)){
        const fim=resto&&ordem[j+1][0]!==i?2:frase%8===0?1:0;
        for(const[t,g,v]of[...pandeiro(TC,fim).filter(([t])=>t<corta-.1),...secos.map(t=>[t,'G',1])])if(t<lim)D.p.push([arr(T+t,4),.25,TOQUE[g],v])}}
    if(c.c.length)acorde=em(99);T=arr(T+c.len,4)});
  for(const v of['m','b','c','p'])D[v].sort((a,b)=>a[0]-b[0]);
  return{...D,len:T}}

// sem o pandeiro: o MIDI padrão não tem esse som, e os aparelhos tocam conga e meia-lua no lugar
export function midi(D){
  const B=s=>[...s].map(c=>c.charCodeAt(0)),be=(n,q)=>seq(0,q).map(i=>n>>>8*(q-1-i)&255);
  const vlq=n=>{const b=[n&127];while(n>>=7)b.unshift(n&127|128);return b};
  const bloco=ev=>{
    ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2][0]-b[2][0]||a[2][1]-b[2][1]);
    const d=[];let ant=0;for(const[t,,e]of ev){d.push(...vlq(t-ant),...e);ant=t}
    d.push(0,255,47,0);return[...B('MTrk'),...be(d.length,4),...d]};
  const TC=D.tempos,out=[bloco([[0,0,[255,81,3,...be(Math.round(6e7/D.bpm),3)]],[0,0,[255,88,4,TC===4?2:TC,TC===4?1:2,24,8]],...D.tb.flatMap((t,i)=>t===(D.tb[i-1]??TC)?[]:[[Math.round(D.bt[i]*480),0,[255,88,4,t===4?2:t%1?t*2:t,t===4?1:t%1?3:2,24,8]]])])];
  [['Melodia',71,D.m],['Baixaria',24,D.b],['Cifra',24,D.c]].forEach(([nome,prog,ns],ch)=>{
    const ev=[[0,0,[255,3,nome.length,...B(nome)]],[0,0,[192|ch,prog]]];
    for(const[t,d,m,v]of ns){const a=Math.round(t*480);ev.push([a,2,[144|ch,m,Math.round(v*120)]],[Math.max(a+1,Math.round((t+d)*480)-8),1,[128|ch,m,0]])}
    out.push(bloco(ev))});
  return new Uint8Array([...B('MThd'),0,0,0,6,0,1,...be(out.length,2),1,224,...out.flat()])}

/* tudo o que o player usa: notas, posições na partitura e os dois desenhos; s = semitons acima do tom original (0 a 11); vista: como o leitor quer ver (VISTA) */
export function montar(meta,txt,g,s=0,vista){
  glifos(g);vista={...VISTA,...vista};
  const M=ler(txt);if(s)transpor(M,meta.tom,s);const V=vista.sib?paraSib(M,vista.cifraSib):M; // V: o que se lê; M: o que soa
  let A,E,porLinha=null;
  if(vista.porLinha){
    const[la,sa,na]=quebrarEm(V,LARGA,vista.porLinha,vista,[6.4,5.8,5.2,4.7,4.23,3.8,3.4,3],1.15),[le,se,ne]=quebrarEm(V,ESTREITA,vista.porLinha,vista,[5.6,5,4.5,4,3.6,3.2,2.8,2.4],.9);
    A=new Desenho(V,LARGA,sa,la,vista);E=new Desenho(V,ESTREITA,se,le,vista);porLinha=[na,ne]}
  else{
    const linhas=M.cab.linhas&&!s&&vista.letra<=1&&vista.ver==='mcb'?M.cab.linhas.split(/\s+/).map(Number):quebrar(V,vista);A=new Desenho(V,LARGA,4.23,linhas,vista);
    for(const sp of[3.4,3.2,3,2.8]){E=new Desenho(V,ESTREITA,sp,linhas,vista);if(E.folga>=.75)break}} // celular: nota menor só quando alguma linha fica apertada
  const chaves=['m','b','c'].flatMap(o=>vista.ver.includes(o)?[...A.pos.keys()].filter(k=>k[0]===o):o==='c'?[...V.comp].flatMap(([n,c])=>c.c.map(([t])=>'c,'+n+','+t)):[]);
  const lugar=k=>!A.pos.has(k)?null:[A,E].flatMap((D,i)=>{const p=D.pos.get(k);return[p[0]/D.W,p[1]/D.H,k[0]==='c'?p[2]/D.W:i?.0164:.0102]}); // nas notas, meia largura
  const pos=chaves.map(lugar),lugares=new Map([...V.comp.keys()].map(n=>[n,lugar('k,'+n)])); // pos: null na cifra que não aparece; lugares: onde começa cada compasso
  const som=tocar(M,new Map(chaves.map((k,i)=>[k,i])),meta);
  if(V!==M)for(const x of som.ch){const[,n,t]=chaves[x[2]].split(',');x[1]=V.comp.get(+n).c.find(z=>z[0]===+t)[1]} // o nome mostrado no player é o da partitura
  return{...meta,...som,tempos:M.TC,off:M.comp.get(0)?.len||0,pos,lugares,pbar:chaves.map(k=>+k.split(',')[1]-1),rw:A.W/A.H,rn:E.W/E.H,larga:A.svg(),estreita:E.svg(),folhas:largura=>paraFolhas(V,vista,largura),porLinha,altoCifra:[A,E].map(X=>1.7*vista.letra/X.H)}}
