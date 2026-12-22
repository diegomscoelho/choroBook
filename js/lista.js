const $=i=>document.getElementById(i);
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
try{
  const r=await fetch('musicas/index.json');if(!r.ok)throw Error(r.status);
  const itens=(await r.json()).sort((a,b)=>a.titulo.localeCompare(b.titulo,'pt-BR')).map(m=>{
    const li=document.createElement('li'),a=document.createElement('a'),t=document.createElement('b'),s=document.createElement('span');
    a.href='musica.html?m='+encodeURIComponent(m.slug);t.textContent=m.titulo;s.textContent=[m.compositor,m.genero,m.fonte].filter(Boolean).join(' · ');
    a.append(t,s);li.append(a);return{li,chave:norm(m.titulo+' '+m.compositor)}});
  $('lista').append(...itens.map(x=>x.li));$('msg').textContent='';
  $('busca').hidden=itens.length<6; // a busca só aparece quando a lista cresce
  $('busca').oninput=()=>{const q=norm($('busca').value.trim());let n=0;for(const x of itens){x.li.hidden=!x.chave.includes(q);n+=!x.li.hidden}$('msg').textContent=n?'':'Nenhuma música encontrada.'};
}catch{$('msg').textContent='Não foi possível carregar a lista. Verifique a conexão e recarregue a página.'}
