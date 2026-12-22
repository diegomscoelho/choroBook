// Carregado no <head>, antes de a página aparecer, para não piscar branco no modo escuro.
{
  const raiz=document.documentElement;
  try{if(localStorage.getItem('choro-tema')==='escuro')raiz.dataset.theme='dark'}catch{}
  addEventListener('DOMContentLoaded',()=>{
    const b=document.getElementById('tema'),escuro=()=>raiz.dataset.theme==='dark',rotulo=()=>{b.textContent=escuro()?'Modo claro':'Modo escuro'};
    rotulo();
    b.onclick=()=>{if(escuro())delete raiz.dataset.theme;else raiz.dataset.theme='dark';try{localStorage.setItem('choro-tema',escuro()?'escuro':'claro')}catch{}rotulo()};
  });
}
