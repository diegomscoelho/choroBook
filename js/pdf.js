/* Gera o PDF da partitura no navegador: converte o desenho feito em gravura.js (caminhos, símbolos e textos) em PDF
   vetorial, folha A4, com o símbolo do app, título, autor e versões. Sem biblioteca externa. Letra: EB Garamond, que vai dentro do arquivo
   (fontes/, feita por tools/fontes.py); se não der para carregar, Times, que todo leitor de PDF tem. */
const TIMES={R:'250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500 500 500 500 500 500 500 500 500 500 278 278 564 564 564 444 921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 333 444 500 444 500 444 333 500 500 278 278 500 278 778 500 500 500 500 333 389 278 500 500 722 500 500 444 480 200 480 541',
  I:'250 333 420 500 500 833 778 214 333 333 500 675 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 675 675 675 500 920 611 611 667 722 611 611 722 722 333 444 667 556 833 667 722 611 722 611 500 556 722 611 833 611 556 556 389 278 389 422 500 333 500 500 444 500 444 278 500 500 278 278 444 278 722 500 500 500 500 389 389 278 500 444 667 444 444 389 400 275 400 541',
  B:'250 333 555 500 500 1000 833 278 333 333 500 570 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 570 570 570 500 930 722 667 722 722 667 611 778 778 389 500 778 667 944 722 778 611 778 722 556 667 722 722 1000 722 722 667 333 278 333 581 500 333 500 556 444 556 444 333 500 556 278 333 556 278 833 556 500 556 556 444 389 333 556 500 722 500 500 444 394 220 394 520'};
for(const k in TIMES)TIMES[k]=TIMES[k].split(' ').map(Number);
let FONTES=null; // as que foram carregadas: {B, R, I: {nome, larguras, caixa, ..., arquivo}}
const abre=async(u,tipo)=>{const r=await fetch(new URL('../'+u,import.meta.url));if(!r.ok)throw Error(u);return tipo==='json'?r.json():new Uint8Array(await r.arrayBuffer())};
/* símbolo e fontes, baixados só quando alguém pede o primeiro PDF */
let guardado=null;
const recursos=()=>guardado??=(async()=>{
  const tenta=p=>p.catch(()=>null),[logo,fontes]=await Promise.all([tenta(abre('icones/logo-pdf.jpg')),tenta((async()=>{
    const f=await abre('fontes/fontes.json','json');await Promise.all(Object.keys(f).map(async k=>{f[k].arquivo=await abre(`fontes/garamond-${k}.ttf`)}));return f})())]);
  if(!logo||!fontes)guardado=null; // tenta de novo no próximo
  return{logo,fontes}})();
const A4=[595.28,841.89],MARGEM=36,RODAPE=44,n2=v=>+v.toFixed(2)+'';
const CP1252={'€':128,'‚':130,'„':132,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153};
const limpa=t=>t.normalize('NFC').replace(/♯/g,'#').replace(/♭/g,'b');
const codigo=ch=>CP1252[ch]??(ch.charCodeAt(0)<256?ch.charCodeAt(0):63);
const cadeia=t=>'('+[...t].map(ch=>{const c=codigo(ch);return c>126||c<32?'\\'+c.toString(8).padStart(3,'0'):/[()\\]/.test(ch)?'\\'+ch:ch}).join('')+')';
const utf16=t=>'<FEFF'+[...Array(t.length).keys()].map(i=>t.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase()+'>';
const largura=(t,f,tam)=>[...t].reduce((s,ch)=>{if(FONTES?.[f])return s+(FONTES[f].larguras[codigo(ch)-32]??500);const b=ch.normalize('NFD')[0].charCodeAt(0);return s+(TIMES[f][b-32]??500)},0)*tam/1000;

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

/* reparte as linhas em folhas, o máximo em cada uma, com a mesma distância entre uma linha e a seguinte na música inteira
   (da última pauta de uma à primeira da outra); o que sobra fica no fim da última folha.
   linhas: [T, B, cima, baixo] = pauta de cima, pauta de baixo e o que passa delas. Devolve {ps: linhas de cada folha, ys: altura de T na folha, sobra: branco no fim de cada uma} */
const UTIL=A4[1]-MARGEM-RODAPE;
function reparte(linhas,topo,sp){
  const alt=linhas.map(l=>l[1]-l[0]);
  const enche=d=>{
    const ps=[[]],ys=[],sobra=[];let y=topo+linhas[0][2];
    linhas.forEach((l,i)=>{
      if(ps.at(-1).length&&y+alt[i]+l[3]>UTIL+.01){ps.push([]);y=l[2]}
      ps.at(-1).push(i);ys.push(y);y+=alt[i];sobra[ps.length-1]=UTIL-y-l[3];y+=d});
    return{ps,ys,sobra,d}};
  const minima=Math.max(6.5*sp,...linhas.slice(1).map((l,i)=>linhas[i][3]+l[2]+.8*sp)),r=enche(minima); // a menor distância em que nada se encosta
  let melhor=r;for(let d=minima+1;d<=Math.max(minima,13*sp);d++){const q=enche(d);if(q.ps.length>r.ps.length||q.ps.some((p,i)=>p.length!==r.ps[i].length))break;melhor=q} // abre, igual em todas, enquanto couberem as mesmas linhas
  return melhor}
/* escolhe compassos por linha e tamanho da nota: poucas folhas, sem muito branco no fim e sem fugir muito do espaçamento ideal */
function diagrama(opcoes,topo){
  let melhor=null;
  for(const o of opcoes.sort((a,b)=>a.custo-b.custo)){
    if(melhor&&o.custo+.4>=melhor.custo)break; // nem com uma folha só e cheia ganharia
    const d=o.desenha(),r=reparte(d.sistemas.map(s=>s.slice(2)),topo,o.sp),custo=o.custo+.4*r.ps.length+r.sobra.reduce((s,b,i)=>s+Math.max(0,b)/UTIL*(i===r.ps.length-1?1:2.5),0);
    if(!melhor||custo<melhor.custo)melhor={...r,desenho:d,custo,n:o.n,sp:o.sp}}
  return melhor}

/* largura e altura de um JPEG, lidas do próprio arquivo */
function medeJpeg(b){
  for(let i=2;i<b.length;){const m=b[i+1];if(m>=0xC0&&m<=0xC3)return[b[i+7]<<8|b[i+8],b[i+5]<<8|b[i+6]];i+=2+(b[i+2]<<8|b[i+3])}
  throw Error('JPEG sem medidas')}
async function comprime(bytes){
  if(typeof CompressionStream==='undefined')return null;
  try{return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())}catch{return null}}

/* folhas: largura útil -> diagramações possíveis (paraFolhas, em gravura.js); o desenho de cada uma: {itens, sistemas:[[primeiro item, y, T, B, cima, baixo]], glifos:Map(nome->[id, caminho]), extra:nome->caminho}
   info: {titulo, autor, sub, linha} */
export async function pdf(folhas,info,rec=recursos()){
  const{logo,fontes}=await rec;FONTES=fontes;
  const LOGO=[50,62],topo=76,{desenho,ps,ys}=diagrama(folhas(A4[0]-2*MARGEM),topo);
  const{itens,sistemas}=desenho,glifos=new Map(desenho.glifos),usa=nome=>{if(!glifos.has(nome))glifos.set(nome,['e'+glifos.size,desenho.extra(nome)]);return glifos.get(nome)[0]};
  const conteudos=ps.map((is,p)=>{
    const o=[`1 0 0 -1 0 ${A4[1]} cm`,'1 J'];
    const meio=(t,yy,f,tam,x=A4[0]/2)=>o.push(escreve(t,x-largura(t,f,tam)/2,yy,f,tam)),UTILX=A4[0]-2*MARGEM,cabe=(t,f,tam,w)=>Math.min(tam,tam*w/Math.max(1,largura(t,f,tam)));
    if(p===0){ // símbolo à esquerda, título no centro, gênero embaixo dele e autor à direita
      const T=limpa(info.titulo),autor=limpa(info.autor||''),sub=limpa(info.sub||''),lado=logo?LOGO[0]+12:0;
      if(logo)o.push(`q ${LOGO[0]} 0 0 ${-LOGO[1]} ${MARGEM} ${MARGEM-10+LOGO[1]} cm /logo Do Q`);
      let tt=cabe(T,'B',29,UTILX-2*lado),xt=A4[0]/2;if(tt<22&&lado){tt=Math.min(22,cabe(T,'B',29,UTILX-lado));xt+=lado/2} // título comprido: usa também o lado direito
      meio(T,MARGEM+20,'B',tt,xt);
      const ts=cabe(sub,'I',12.5,UTILX*.45),livre=UTILX/2-largura(sub,'I',ts)/2-14,ta=cabe(autor,'B',14,livre);
      if(ta>=9.5){meio(sub,MARGEM+41,'I',ts);o.push(escreve(autor,A4[0]-MARGEM-largura(autor,'B',ta),MARGEM+41,'B',ta))}
      else{const tb=cabe(autor,'B',13,UTILX-lado);meio(sub,MARGEM+36,'I',ts);o.push(escreve(autor,A4[0]-MARGEM-largura(autor,'B',tb),MARGEM+53,'B',tb))} // autores demais: linha só deles
      if(info.linha){const l=limpa(info.linha);o.push('0.35 g');meio(l,A4[1]-27,'I',cabe(l,'I',9,UTILX));o.push('0 g')}}
    for(const i of is){
      const[a,,T]=sistemas[i],b=sistemas[i+1]?.[0]??itens.length;
      o.push(`q 1 0 0 1 ${n2(MARGEM)} ${n2(MARGEM+ys[i]-T)} cm`,...itens.slice(a,b).map(s=>item(s,usa)),'Q')}
    if(ps.length>1){o.push('0.35 g');meio(limpa(info.titulo)+' – '+(p+1)+'/'+ps.length,A4[1]-16,'R',9);o.push('0 g')}
    return o.join('\n')});
  // objetos do arquivo
  const lat=s=>Uint8Array.from(s,c=>c.charCodeAt(0)&255),pedacos=[],pos=[0];let tam=0;
  const poe=x=>{const b=typeof x==='string'?lat(x):x;pedacos.push(b);tam+=b.length};
  const objs=[],novo=(dic,fluxo)=>objs.push([dic,fluxo]);
  const G=[...glifos.values()],F=[['R','Times-Roman'],['I','Times-Italic'],['B','Times-Bold'],['H','Helvetica']],emb=F.filter(([f])=>fontes?.[f]),nG=8,nF=nG+G.length,nL=nF+2*emb.length,nP=nL+(logo?1:0);
  novo('<</Type/Catalog/Pages 2 0 R>>');
  novo(`<</Type/Pages/Count ${ps.length}/Kids[${ps.map((_,i)=>nP+2*i+' 0 R').join(' ')}]>>`);
  novo(`<</Title ${utf16(info.titulo)}/Author ${utf16(info.autor||'')}/Creator(Choro Book)>>`);
  for(const[f,nome]of F){const e=emb.findIndex(z=>z[0]===f),z=fontes?.[f];
    novo(e<0?`<</Type/Font/Subtype/Type1/BaseFont/${nome}/Encoding/WinAnsiEncoding>>`:`<</Type/Font/Subtype/TrueType/BaseFont/CHOROB+${z.nome}/Encoding/WinAnsiEncoding/FirstChar 32/LastChar 255/Widths[${z.larguras.join(' ')}]/FontDescriptor ${nF+2*e} 0 R>>`)}
  for(const[,d]of G)novo(`/Type/XObject/Subtype/Form/BBox[${caixa(d)}]/Resources<<>>`,caminho(d)+'\nf');
  emb.forEach(([f],i)=>{const z=fontes[f];
    novo(`<</Type/FontDescriptor/FontName/CHOROB+${z.nome}/Flags ${f==='I'?98:34}/FontBBox[${z.caixa.join(' ')}]/ItalicAngle ${z.angulo}/Ascent ${z.sobe}/Descent ${z.desce}/CapHeight ${z.maiuscula}/StemV ${z.haste}/FontFile2 ${nF+2*i+1} 0 R>>`);
    novo(`/Length1 ${z.arquivo.length}`,z.arquivo)});
  if(logo){const[w,h]=medeJpeg(logo);novo(`/Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`,{pronto:logo})}
  const usos=`<</Font<<${F.map(([f],i)=>`/${f} ${4+i} 0 R`).join('')}>>/XObject<<${G.map(([id],i)=>`/${id} ${nG+i} 0 R`).join('')}${logo?`/logo ${nL} 0 R`:''}>>>>`;
  conteudos.forEach((c,i)=>{novo(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${A4.join(' ')}]/Resources${usos}/Contents ${nP+2*i+1} 0 R>>`);novo('',c)});
  poe('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  for(let i=0;i<objs.length;i++){
    const[dic,fluxo]=objs[i];pos.push(tam);poe(`${i+1} 0 obj\n`);
    if(fluxo===undefined)poe(dic);
    else if(fluxo.pronto){poe(`<<${dic}/Length ${fluxo.pronto.length}>>\nstream\n`);poe(fluxo.pronto);poe('\nendstream')}
    else{const cru=typeof fluxo!=='string'?fluxo:lat(fluxo),z=await comprime(cru),b=z||cru;poe(`<<${dic}/Length ${b.length}${z?'/Filter/FlateDecode':''}>>\nstream\n`);poe(b);poe('\nendstream')}
    poe('\nendobj\n')}
  const xref=tam;
  poe(`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+pos.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${objs.length+1}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  const tudo=new Uint8Array(tam);let q=0;for(const b of pedacos){tudo.set(b,q);q+=b.length}
  return tudo}
