const NOMES={megasena:'Mega-Sena',lotofacil:'Lotofácil',quina:'Quina',lotomania:'Lotomania',timemania:'Timemania',duplasena:'Dupla Sena',diadesorte:'Dia de Sorte',supersete:'Super Sete',maismilionaria:'+Milionária'};
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
// rede primeiro; sem internet, usa a última cópia
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open('app').then(k=>k.put(e.request,c))}return r}).catch(async()=>await caches.match(e.request)||Response.error()))});
async function verificar(){
 const meta=await caches.open('meta'),g=await meta.match('avisos');if(!g)return;const a=await g.json();
 const st=await(await fetch('dados/status.json',{cache:'no-store'})).json(),hoje=new Date().toLocaleDateString('pt-BR');
 const avisar=(t,b,tag)=>self.registration.showNotification(t,{body:b,tag,icon:'icon-192.png'});
 for(const l of a.lots){const s=st[l];if(!s||!s.concurso)continue;
  if(a.novo&&a.visto[l]&&s.concurso>a.visto[l])await avisar(NOMES[l]+': saiu o concurso '+s.concurso,'Abra o app para conferir seus jogos.','n'+l+s.concurso);
  a.visto[l]=Math.max(a.visto[l]||0,s.concurso);
  if(a.sorteio&&s.proximo==hoje&&a.dia[l]!=hoje){await avisar(NOMES[l]+': sorteio hoje','Concurso '+(s.concurso+1),'s'+l);a.dia[l]=hoje}}
 await meta.put('avisos',new Response(JSON.stringify(a)));
}
self.addEventListener('periodicsync',e=>{if(e.tag=='resultados')e.waitUntil(verificar())});
self.addEventListener('message',e=>{if(e.data=='verificar')e.waitUntil(verificar().catch(()=>{}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(w=>w[0]?w[0].focus():clients.openWindow('./')))});
