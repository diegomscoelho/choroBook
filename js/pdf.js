/* Gera o PDF da partitura no navegador: converte o desenho feito em gravura.js (caminhos, símbolos e textos) em PDF
   vetorial, folha A4, com título, autor e versões. Sem biblioteca externa. Fontes padrão do PDF: Times e Helvetica. */
const LARGURAS={R:'250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500 500 500 500 500 500 500 500 500 500 278 278 564 564 564 444 921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 333 444 500 444 500 444 333 500 500 278 278 500 278 778 500 500 500 500 333 389 278 500 500 722 500 500 444 480 200 480 541',
  I:'250 333 420 500 500 833 778 214 333 333 500 675 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 675 675 675 500 920 611 611 667 722 611 611 722 722 333 444 667 556 833 667 722 611 722 611 500 556 722 611 833 611 556 556 389 278 389 422 500 333 500 500 444 500 444 278 500 500 278 278 444 278 722 500 500 500 500 389 389 278 500 444 667 444 444 389 400 275 400 541',
  B:'250 333 555 500 500 1000 833 278 333 333 500 570 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 570 570 570 500 930 722 667 722 722 667 611 778 778 389 500 778 667 944 722 778 611 778 722 556 667 722 722 1000 722 722 667 333 278 333 581 500 333 500 556 444 556 444 333 500 556 278 333 556 278 833 556 500 556 556 444 389 333 556 500 722 500 500 444 394 220 394 520'};
for(const k in LARGURAS)LARGURAS[k]=LARGURAS[k].split(' ').map(Number);
const A4=[595.28,841.89],MARGEM=36,RODAPE=30,n2=v=>+v.toFixed(2)+'';
const CP1252={'€':128,'‚':130,'„':132,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153};
const limpa=t=>t.normalize('NFC').replace(/♯/g,'#').replace(/♭/g,'b');
const codigo=ch=>CP1252[ch]??(ch.charCodeAt(0)<256?ch.charCodeAt(0):63);
const cadeia=t=>'('+[...t].map(ch=>{const c=codigo(ch);return c>126||c<32?'\\'+c.toString(8).padStart(3,'0'):/[()\\]/.test(ch)?'\\'+ch:ch}).join('')+')';
const utf16=t=>'<FEFF'+[...Array(t.length).keys()].map(i=>t.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase()+'>';
const largura=(t,f,tam)=>[...t].reduce((s,ch)=>{const b=ch.normalize('NFD')[0].charCodeAt(0);return s+(LARGURAS[f][b-32]??500)},0)*tam/1000;

/* 'M1 2h3v4C...' do SVG -> operadores do PDF (o eixo y é virado na matriz da página) */
function caminho(d){
  const out=[];let x=0,y=0,x0=0,y0=0;
  for(const[,op,arg]of d.matchAll(/([MLCHVZmlchvz])([^MLCHVZmlchvz]*)/g)){
    const v=(arg.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g)||[]).map(Number),o=op.toUpperCase(),rel=op!==o&&o!=='Z';
    if(o==='Z'){out.push('h');x=x0;y=y0;continue}
    const passo={M:2,L:2,C:6,H:1,V:1}[o];
    for(let i=0;i<v.length;i+=passo){
      const p=v.slice(i,i+passo);
      if(o==='H'){x=p[0]+(rel?x:0);out.push(n2(x)+' '+n2(y)+' l');continue}
      if(o==='V'){y=p[0]+(rel?y:0);out.push(n2(x)+' '+n2(y)+' l');continue}
      if(rel)for(let j=0;j<p.length;j+=2){p[j]+=x;p[j+1]+=y}
      [x,y]=p.slice(-2);out.push(p.map(n2).join(' ')+(o==='C'?' c':o==='M'&&i===0?' m':' l'));if(o==='M'&&i===0){x0=x;y0=y}}}
  return out.join('\n')}
const caixa=d=>{const v=(d.match(/-?(?:\d+\.?\d*|\.\d+)/g)||[]).map(Number),xs=v.filter((_,i)=>i%2===0),ys=v.filter((_,i)=>i%2);return[Math.min(...xs)-1,Math.min(...ys)-1,Math.max(...xs)+1,Math.max(...ys)+1].map(n2).join(' ')};

/* texto dentro de um sistema de eixos com y para baixo */
const escreve=(t,x,y,fonte,tam)=>`BT /${fonte} ${n2(tam)} Tf 1 0 0 -1 ${n2(x)} ${n2(y)} Tm ${cadeia(t)} Tj ET`;
const SIMBOLO={'✻':'estrela','⊕':'coda'};
function item(s,usa){
  const at=k=>s.match(new RegExp('[ ]'+k+'="([^"]*)"'))?.[1];
  if(s.startsWith('<use')){const m=s.match(/translate\((\S+) (\S+)\)scale\((\S+)\)/);return`q ${m[3]} 0 0 ${m[3]} ${m[1]} ${m[2]} cm /${at('href').slice(1)} Do Q`}
  if(s.startsWith('<path')){const d=caminho(at('d'));return at('stroke')?`${at('stroke-width')} w\n${d}\nS`:d+'\nf'}
  const t=limpa(s.replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&amp;/g,'&')),tam=+at('font-size'),helv=/Helvetica/.test(at('font-family'));
  const fonte=helv?'H':+at('font-weight')>=700?'B':at('font-style')==='italic'?'I':'R',lf=helv?'R':fonte;
  const partes=t.split(/([✻⊕])/).filter(Boolean),larg=p=>SIMBOLO[p]?tam:largura(p,lf,tam),total=partes.reduce((a,p)=>a+larg(p),0);
  let x=+at('x')-(at('text-anchor')==='end'?total:at('text-anchor')==='middle'?total/2:0);const y=+at('y'),out=[];
  for(const p of partes){if(SIMBOLO[p]){const e=n2(tam/10.5);out.push(`q ${e} 0 0 ${e} ${n2(x+(p==='⊕'?tam*.45:tam*.1))} ${n2(y-(p==='⊕'?tam*.32:0))} cm /${usa(SIMBOLO[p])} Do Q`)}else out.push(escreve(p,x,y,fonte,tam));x+=larg(p)}
  return out.join('\n')}

/* reparte as linhas em folhas e abre um pouco o espaço entre elas para a música chegar ao pé da página.
   Devolve {ps: linhas de cada folha, vaos: espaço a mais entre as linhas de cada folha, branco: quanto sobra, somado, em folhas} */
const UTIL=A4[1]-MARGEM-RODAPE,VAO=.3; // VAO: abertura máxima, em relação à altura média das linhas
function reparte(alturas,topo){
  const enche=lim=>{const ps=[[]];let h=topo;alturas.forEach((a,i)=>{if(h+a>lim+.01&&ps.at(-1).length){ps.push([]);h=0}ps.at(-1).push(i);h+=a});return ps};
  const maximo=VAO*alturas.reduce((a,b)=>a+b,0)/alturas.length;
  const mede=ps=>{
    let branco=0;const vaos=ps.map((is,p)=>{const sobra=UTIL-(p?0:topo)-is.reduce((s,i)=>s+alturas[i],0),v=is.length>1?Math.max(0,Math.min(maximo,sobra/(is.length-1))):0;branco+=Math.max(0,sobra-v*(is.length-1))/UTIL;return v});
    return{ps,vaos,branco}};
  let melhor=mede(enche(UTIL)); // o máximo de linhas em cada folha: se sobrar branco, é só no fim da última
  if(melhor.branco>.01)for(let lim=UTIL*.6;lim<UTIL;lim+=8){const ps=enche(lim);if(ps.length!==melhor.ps.length)continue;const m=mede(ps);if(m.branco<=.01){melhor=m;break}} // ou reparte por igual, se assim todas ficam cheias
  return melhor}
/* escolhe compassos por linha e tamanho da nota: poucas folhas, cheias até o fim, sem fugir muito do espaçamento ideal */
function diagrama(opcoes,topo){
  let melhor=null;
  for(const o of opcoes.sort((a,b)=>a.custo-b.custo)){
    if(melhor&&o.custo+.4>=melhor.custo)break; // nem com uma folha só e cheia ganharia
    const d=o.desenha(),alturas=d.sistemas.map(([,y],i)=>(d.sistemas[i+1]?.[1]??d.H)-y),r=reparte(alturas,topo),custo=o.custo+.4*r.ps.length+2.5*r.branco;
    if(!melhor||custo<melhor.custo)melhor={...r,d,alturas,custo,n:o.n,sp:o.sp}}
  return melhor}

async function comprime(bytes){
  if(typeof CompressionStream==='undefined')return null;
  try{return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())}catch{return null}}

/* folhas: largura útil -> diagramações possíveis (paraFolhas, em gravura.js); o desenho de cada uma: {itens, sistemas:[[primeiro item, y]], H, glifos:Map(nome->[id, caminho]), extra:nome->caminho, recuo}
   info: {titulo, autor, sub, linha} */
export async function pdf(folhas,info){
  const topo=info.linha?62:50,{d:desenho,ps,vaos,alturas}=diagrama(folhas(A4[0]-2*MARGEM),topo);
  const{itens,sistemas}=desenho,glifos=new Map(desenho.glifos),usa=nome=>{if(!glifos.has(nome))glifos.set(nome,['e'+glifos.size,desenho.extra(nome)]);return glifos.get(nome)[0]};
  const conteudos=ps.map((is,p)=>{
    const o=[`1 0 0 -1 0 ${A4[1]} cm`,'1 J'];let y=MARGEM;
    if(p===0){
      const T=limpa(info.titulo),meio=(t,yy,f,tam)=>o.push(escreve(t,(A4[0]-largura(t,f,tam))/2,yy,f,tam)),tam=Math.min(22,22*(A4[0]-2*MARGEM)/largura(T,'B',22));
      meio(T,MARGEM+16,'B',tam);
      const autor=limpa(info.autor||''),sub=limpa(info.sub||''),livre=A4[0]-2*MARGEM-largura(sub,'R',10.5)-20,ta=Math.min(10.5,10.5*livre/Math.max(1,largura(autor,'R',10.5)));
      o.push(escreve(sub,MARGEM,MARGEM+36,'R',10.5),escreve(autor,A4[0]-MARGEM-largura(autor,'R',ta),MARGEM+36,'R',ta));
      if(info.linha){const l=limpa(info.linha),tl=Math.min(8.5,8.5*(A4[0]-2*MARGEM)/largura(l,'I',8.5));o.push('0.35 g',escreve(l,MARGEM,MARGEM+50,'I',tl),'0 g')}
      y+=topo}
    for(const i of is){
      const[a,ys]=sistemas[i],b=sistemas[i+1]?.[0]??itens.length;
      o.push(`q 1 0 0 1 ${n2(MARGEM-(p?desenho.recuo/2:0))} ${n2(y-ys)} cm`,...itens.slice(a,b).map(s=>item(s,usa)),'Q');y+=alturas[i]+vaos[p]}
    if(ps.length>1){const r=limpa(info.titulo)+' - '+(p+1)+'/'+ps.length;o.push('0.35 g',escreve(r,(A4[0]-largura(r,'R',8.5))/2,A4[1]-20,'R',8.5))}
    return o.join('\n')});
  // objetos do arquivo
  const lat=s=>Uint8Array.from(s,c=>c.charCodeAt(0)&255),pedacos=[],pos=[0];let tam=0;
  const poe=x=>{const b=typeof x==='string'?lat(x):x;pedacos.push(b);tam+=b.length};
  const objs=[],novo=(dic,fluxo)=>objs.push([dic,fluxo]);
  const G=[...glifos.values()],nG=8,nP=nG+G.length,F=[['R','Times-Roman'],['I','Times-Italic'],['B','Times-Bold'],['H','Helvetica']];
  novo('<</Type/Catalog/Pages 2 0 R>>');
  novo(`<</Type/Pages/Count ${ps.length}/Kids[${ps.map((_,i)=>nP+2*i+' 0 R').join(' ')}]>>`);
  novo(`<</Title ${utf16(info.titulo)}/Author ${utf16(info.autor||'')}/Creator(Choro Book)>>`);
  for(const[,nome]of F)novo(`<</Type/Font/Subtype/Type1/BaseFont/${nome}/Encoding/WinAnsiEncoding>>`);
  for(const[,d]of G)novo(`/Type/XObject/Subtype/Form/BBox[${caixa(d)}]/Resources<<>>`,caminho(d)+'\nf');
  const rec=`<</Font<<${F.map(([f],i)=>`/${f} ${4+i} 0 R`).join('')}>>/XObject<<${G.map(([id],i)=>`/${id} ${nG+i} 0 R`).join('')}>>>>`;
  conteudos.forEach((c,i)=>{novo(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${A4.join(' ')}]/Resources${rec}/Contents ${nP+2*i+1} 0 R>>`);novo('',c)});
  poe('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  for(let i=0;i<objs.length;i++){
    const[dic,fluxo]=objs[i];pos.push(tam);poe(`${i+1} 0 obj\n`);
    if(fluxo===undefined)poe(dic);
    else{const cru=lat(fluxo),z=await comprime(cru),b=z||cru;poe(`<<${dic}/Length ${b.length}${z?'/Filter/FlateDecode':''}>>\nstream\n`);poe(b);poe('\nendstream')}
    poe('\nendobj\n')}
  const xref=tam;
  poe(`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+pos.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${objs.length+1}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  const tudo=new Uint8Array(tam);let q=0;for(const b of pedacos){tudo.set(b,q);q+=b.length}
  return tudo}
