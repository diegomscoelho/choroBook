// Página inicial: busca por música, autor e tom. Nada é listado até digitar algo ou escolher um botão.
// Com partitura: musicas/index.json. Ainda sem partitura: musicas/catalogo.json.
import{pode,estado,alterna,quantas}from'./offline.js';
const $=i=>document.getElementById(i),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const NOTA={C:'Dó',D:'Ré',E:'Mi',F:'Fá',G:'Sol',A:'Lá',B:'Si'};
const nomeTom=t=>!t?'':NOTA[t[0]]+(t[1]==='b'?' bemol':t[1]==='#'?' sustenido':'')+(t.endsWith('m')?' menor':' maior');
const cifra=t=>t.replace('b','♭').replace('#','♯');
/* "dm", "Eb", "ré menor", "mi♭ maior" -> cifra do tom; letra ou nota sozinha não basta */
const lerTom=q=>{q=norm(q.replace('♭','b').replace('♯','#'));
  let m=q.match(/^([a-g])([#b]?)(m?)$/);if(m&&(m[2]||m[3]))return m[1].toUpperCase()+m[2]+m[3];
  m=q.match(/^(do|re|mi|fa|sol|la|si|[a-g])\s*(#|b|sustenido|bemol)?\s*(maior|menor)$/);if(!m)return null;
  const n={do:'C',re:'D',mi:'E',fa:'F',sol:'G',la:'A',si:'B'}[m[1]]||m[1].toUpperCase();
  return n+({'#':'#',sustenido:'#',b:'b',bemol:'b'}[m[2]]||'')+(m[3]==='menor'?'m':'')};
try{
  const ler=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r.json()};
  const [com,sem]=await Promise.all([ler('musicas/index.json'),ler('musicas/catalogo.json')]);
  const M=[...com,...sem].sort((a,b)=>a.titulo.localeCompare(b.titulo,'pt-BR',{ignorePunctuation:true}));
  for(const m of M){m.tom??='';m.autores=m.compositor.split(/, | e /);m.palavras=norm([m.titulo,m.compositor,m.tom,nomeTom(m.tom)].join(' ')).split(/[^a-z0-9#]+/)}
  const acha=q=>{const t=lerTom(q);if(t)return M.filter(m=>m.tom===t);
    const autor=M.filter(m=>m.autores.some(a=>norm(a)===norm(q)));if(autor.length)return autor;
    const p=norm(q).split(/[^a-z0-9#]+/).filter(Boolean);return p.length?M.filter(m=>p.every(x=>m.palavras.some(y=>y.startsWith(x)))):[]};
  const pintaBx=b=>{const e=estado(b.dataset.slug);b.dataset.e=e;b.setAttribute('aria-pressed',e==='sim');b.title=e==='sim'?'No aparelho; toque para tirar':e?'Baixando…':'Baixar para tocar sem internet'};
  const botaoBx=m=>{const b=el('button',null,'bx');b.type='button';b.dataset.slug=m.slug;b.setAttribute('aria-label','Sem internet: '+m.titulo);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="seta" d="M12 4v11m-5-5 5 5 5-5M5 20h14"/><path class="certo" d="m5 12.500 4.500 4.500L19 7.500"/></svg>';b.onclick=()=>alterna(m.slug);pintaBx(b);return b};
  const linhaMusica=m=>{const li=el('li'),c=el(m.slug?'a':'div'),t=el('b',m.titulo),tom=el('em',cifra(m.tom));
    if(m.slug)c.href='musica.html?m='+encodeURIComponent(m.slug);tom.title=nomeTom(m.tom);
    c.append(tom,t,el('span',[m.compositor,m.genero].filter(Boolean).join(' · ')));li.append(c);if(m.slug&&pode){li.className='mus';li.append(botaoBx(m))}return li};
  const linhaGrupo=(nome,n,busca)=>{const li=el('li'),b=el('button');b.type='button';b.append(el('b',nome),el('span',n+(n===1?' música':' músicas')));b.onclick=()=>{ver='';$('busca').value=busca;mostra();$('busca').focus()};li.append(b);return li};
  const conta=(xs,q,f)=>{const c=new Map();for(const x of xs)c.set(x,(c.get(x)||0)+1);const p=norm(q);return[...c].filter(([x])=>norm(f(x)).includes(p))};
  const partes=lista=>[[ 'Com partitura para tocar',lista.filter(m=>m.slug)],['Ainda sem partitura',lista.filter(m=>!m.slug)]].flatMap(([n,l])=>l.length?[el('li',n+' ('+l.length+')','sep'),...l.map(linhaMusica)]:[]);
  let ver='';
  const mostra=()=>{const q=$('busca').value.trim();let itens=[],msg='';
    if(ver==='autores')itens=conta(M.flatMap(m=>m.autores),q,x=>x).sort((a,b)=>a[0].localeCompare(b[0],'pt-BR')).map(([a,n])=>linhaGrupo(a,n,a));
    else if(ver==='tons')itens=conta(M.map(m=>m.tom).filter(Boolean),q,x=>x+' '+nomeTom(x)).sort((a,b)=>'CDEFGAB'.indexOf(a[0][0])-'CDEFGAB'.indexOf(b[0][0])||a[0].localeCompare(b[0])).map(([t,n])=>linhaGrupo(cifra(t)+' · '+nomeTom(t),n,nomeTom(t)));
    else if(ver==='baixadas'){itens=(q?acha(q):M).filter(m=>m.slug&&estado(m.slug)).map(linhaMusica);if(!itens.length)msg=q?'':'Nenhuma música baixada ainda.'}
    else if(q||ver==='musicas')itens=partes(q?acha(q):M);
    else msg=(sem.length?M.length+' músicas, ':'')+com.length+(sem.length?'':' músicas')+' com partitura para tocar. Digite acima ou escolha uma lista.';
    $('lista').replaceChildren(...itens);$('msg').textContent=msg||(itens.length?'':'Nada encontrado para “'+q+'”.');
    for(const b of $('ver').children){b.setAttribute('aria-pressed',b.dataset.v===ver);if(b.dataset.v==='baixadas')b.hidden=ver!=='baixadas'&&!quantas()}
    const u=new URLSearchParams();if(q)u.set('q',q);if(ver)u.set('ver',ver);history.replaceState(null,'',u.size?'?'+u:location.pathname)};
  const u=new URLSearchParams(location.search);$('busca').value=u.get('q')||'';ver=['musicas','autores','tons','baixadas'].includes(u.get('ver'))?u.get('ver'):'';
  $('busca').oninput=mostra;$('ver').onclick=e=>{const v=e.target.dataset.v;if(!v)return;ver=ver===v?'':v;mostra()};mostra();
  // a linha que saiu continua à vista em Baixadas até a lista mudar, para dar para voltar atrás
  addEventListener('offline-mudou',()=>{for(const b of document.querySelectorAll('.bx'))pintaBx(b);$('ver').querySelector('[data-v=baixadas]').hidden=ver!=='baixadas'&&!quantas()});
}catch(e){console.error(e);$('msg').textContent='Não foi possível carregar a lista. Verifique a conexão e recarregue a página.'}
