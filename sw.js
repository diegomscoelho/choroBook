// Faz o app abrir sem internet. Com rede, vale sempre a versão do site, e o que passa por aqui fica guardado;
// sem rede (ou com sinal ruim), vale a cópia guardada. Quem baixa tudo de uma vez é js/offline.js.
const NOME='chorobook-1',ESPERA=3000; // o mesmo NOME em js/offline.js
let ruimAte=0; // depois de uma demora, usa direto a cópia por meio minuto
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('chorobook-')&&k!==NOME)await caches.delete(k);
  await self.clients.claim()})()));
/* endereço com que o arquivo é guardado: sem ?m=..., e index.html como ./ */
const chave=u=>{u=new URL(u);u.search=u.hash='';return u.href.replace(/index\.html$/,'')};
async function responde(e){
  const c=await caches.open(NOME),url=new URL(e.request.url),fora=url.origin!==location.origin,k=fora?e.request.url:chave(url),copia=await c.match(k);
  const rede=async()=>{const r=await fetch(e.request);if(r.status===200)await c.put(k,r.clone()).catch(()=>{});return r};
  if(copia&&(fora||k.endsWith('.mp3')))return copia; // fontes e sons não mudam a toda hora
  if(!copia)return rede();
  if(!navigator.onLine||Date.now()<ruimAte)return copia;
  const pedido=rede();e.waitUntil(pedido.catch(()=>{}));
  let t;const demora=new Promise(ok=>{t=setTimeout(()=>{ruimAte=Date.now()+30000;ok(copia)},ESPERA)});
  try{const r=await Promise.race([pedido,demora]);return r.status>=500?copia:r}catch{return copia}finally{clearTimeout(t)}
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||e.request.headers.has('range'))return;
  if(u.href.startsWith(self.registration.scope)||/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))e.respondWith(responde(e));
});
