/* Saagee Ads - "Places near you" finder
   Type a town + distance in km -> lists every town/village within that distance, with a print button.
   Data: OpenStreetMap (Nominatim for the search, Overpass for nearby places). Distances are straight-line (aerial). */
(()=>{
const $=(s,r=document)=>r.querySelector(s);
const E=s=>String(s==null?'':s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const host=$('#areas .w');if(!host)return;
const MAX=50;
const OV=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];

const st=document.createElement('style');
st.textContent=`.nf{margin-top:56px;background:#fff;border:2px solid #ffd0e3;border-radius:22px;padding:30px;box-shadow:0 18px 40px #d6006f14}
.nf h3{margin:0 0 6px;font-size:clamp(22px,2.6vw,30px);font-weight:800;letter-spacing:-.5px}.nf h3 em{color:var(--pk)}
.nf>p{margin:0 0 22px;color:var(--mu);font-size:15px}
.nf form{display:flex;gap:12px;flex-wrap:wrap;align-items:stretch}
.nf input,.nf select{font:600 16px "Plus Jakarta Sans",sans-serif;color:var(--tx);border:2px solid #ffd0e3;border-radius:14px;padding:13px 16px;background:#fff;outline:none;min-width:0}
.nf input:focus,.nf select:focus{border-color:var(--pk)}
.nf #nfp{flex:2 1 240px}.nf .dk{flex:0 1 150px;display:flex;align-items:center;border:2px solid #ffd0e3;border-radius:14px;padding-right:14px;background:#fff}.nf .dk:focus-within{border-color:var(--pk)}.nf .dk input{border:0;width:100%;flex:1}.nf .dk span{font-weight:800;color:var(--pk2)}
.nf button{font:700 15px "Plus Jakarta Sans",sans-serif;border:0;border-radius:14px;padding:13px 26px;background:var(--pk);color:#fff;cursor:pointer;transition:.25s}.nf button:hover{background:var(--pk2)}.nf button:disabled{opacity:.55;cursor:wait}
.nf .op{display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-top:14px;color:var(--mu);font-size:14px}.nf .op label{display:flex;gap:8px;align-items:center;cursor:pointer}
.nf .ms2{margin-top:18px;color:var(--mu);font-size:14px}.nf .ms2 b{color:var(--tx)}
.nf .bar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin:22px 0 12px}.nf .bar strong{font-size:17px}
.nf .bar button{background:#fff;color:var(--pk);border:2px solid var(--pk);padding:10px 20px}.nf .bar button:hover{background:var(--pk);color:#fff}
.nf .tw{max-height:460px;overflow:auto;border:2px solid #ffe0ec;border-radius:14px}
.nf table{width:100%;border-collapse:collapse;font-size:15px}.nf th,.nf td{padding:10px 14px;text-align:left;border-bottom:1px solid #fde8f0}.nf th{position:sticky;top:0;background:#fff0f6;color:var(--pk2);font-size:12px;letter-spacing:1.5px;text-transform:uppercase}.nf td:last-child,.nf th:last-child{text-align:right;font-weight:800;color:var(--pk2)}.nf tr:hover td{background:#fff7fb}
.nf .er{color:#c0392b;font-weight:600}.nf .pk{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.nf .pk button{background:#fff0f6;color:var(--pk2);border:2px solid #ffd0e3;padding:8px 14px;font-size:13px}
.ar:not(.ed) span{cursor:pointer}
@media(max-width:600px){.nf{padding:20px}.nf button{flex:1 1 100%}.nf .dk{flex:1 1 100%}}`;
document.head.appendChild(st);

const box=document.createElement('div');box.className='nf rv in';
box.innerHTML=`<h3>Find places <em>near you</em></h3><p>Type a town, enter the distance in km, and see every town and village within that range. You can print the list.</p>
<form id="nff"><input id="nfp" placeholder="Town / village (e.g. Kulithalai)" autocomplete="off" required><div class="dk"><input id="nfd" type="number" min="1" max="${MAX}" step="1" value="30" required aria-label="Distance in km"><span>km</span></div><button id="nfb">Search</button></form>
<div class="op"><label><input type="checkbox" id="nfh" style="min-width:0;padding:0"> Include small hamlets</label><span>Max ${MAX} km</span></div>
<div class="ms2" id="nfs"></div><div id="nfr"></div>`;
$('.ar').insertAdjacentElement('afterend',box);

let centre=null,rows=[],radius=30,alts=[];
const R=Math.PI/180;
const km=(a,b,c,d)=>{const x=(c-a)*R,y=(d-b)*R,h=Math.sin(x/2)**2+Math.cos(a*R)*Math.cos(c*R)*Math.sin(y/2)**2;return 12742*Math.asin(Math.sqrt(h))};
const msg=(h,err)=>{$('#nfs').innerHTML=err?`<span class="er">${h}</span>`:h};
const TYPE={city:'City',town:'Town',village:'Village',hamlet:'Hamlet'};

async function geocode(q){
  const u='https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=in&accept-language=en&q='+encodeURIComponent(q);
  const r=await fetch(u);if(!r.ok)throw new Error('Search service busy');
  return r.json();
}
async function nearby(lat,lon,rad,hamlet){
  const t=hamlet?'city|town|village|hamlet':'city|town|village';
  const q=`[out:json][timeout:25];node(around:${Math.round(rad*1000)},${lat},${lon})[place~"^(${t})$"][name];out;`;
  let last;
  for(const ep of OV){
    try{const r=await fetch(ep,{method:'POST',body:'data='+encodeURIComponent(q)});if(!r.ok)throw new Error('busy');return (await r.json()).elements||[]}catch(e){last=e}
  }
  throw last||new Error('failed');
}

async function run(c){
  centre=c;const rad=Math.min(MAX,Math.max(1,+$('#nfd').value||30));radius=rad;
  msg(`Looking for places within <b>${rad} km</b> of <b>${E(c.short)}</b>...`);$('#nfr').innerHTML='';
  const els=await nearby(c.lat,c.lon,rad,$('#nfh').checked);
  rows=els.map(e=>({n:e.tags['name:en']||e.tags.name,ta:e.tags['name:ta']||(/[\u0B80-\u0BFF]/.test(e.tags.name)?e.tags.name:''),t:e.tags.place,d:km(c.lat,c.lon,e.lat,e.lon)}))
    .filter(x=>x.d>0.05&&x.d<=rad).sort((a,b)=>a.d-b.d);
  /* de-duplicate same name at nearly same distance */
  const seen=new Set();rows=rows.filter(x=>{const k=x.n.toLowerCase()+'|'+x.d.toFixed(1);if(seen.has(k))return false;seen.add(k);return true});
  show();
}
function show(){
  if(!centre)return;
  if(!rows.length){msg(`No places found within ${radius} km of <b>${E(centre.short)}</b>. Try a bigger distance or tick "small hamlets".`);$('#nfr').innerHTML='';return}
  msg(`Starting point: <b>${E(centre.full)}</b>`+(alts.length?`<div style="margin-top:8px">Not the right place? Try:</div><div class="pk">${alts.map((x,i)=>`<button type="button" data-i="${i}">${E(x.full.split(',').slice(0,3).join(','))}</button>`).join('')}</div>`:''));
  $('#nfr').innerHTML=`<div class="bar"><strong>${rows.length} places within ${radius} km of ${E(centre.short)}</strong><button type="button" id="nfpr">&#128424; Print list</button></div>
  <div class="tw"><table><thead><tr><th>#</th><th>Place</th><th>Tamil</th><th>Type</th><th>Km</th></tr></thead><tbody>${rows.map((x,i)=>`<tr><td>${i+1}</td><td>${E(x.n)}</td><td>${E(x.ta)}</td><td>${TYPE[x.t]||''}</td><td>${x.d.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
  <p style="color:var(--mu);font-size:13px;margin:10px 0 0">Distances are straight-line (as the crow flies). Road distance is usually 15-30% more.</p>`;
  $('#nfpr').onclick=print;
}
function print(){
  const w=window.open('','_blank');if(!w){alert('Please allow pop-ups to print');return}
  const d=new Date().toLocaleDateString('en-IN');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Places within ${radius} km of ${E(centre.short)}</title><style>
  body{font:14px/1.5 "Segoe UI",Arial,sans-serif;color:#222;margin:24px}h1{font-size:22px;margin:0}h2{font-size:15px;font-weight:600;color:#555;margin:4px 0 16px}
  table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px 10px;text-align:left}th{background:#f0f0f0}td:last-child,th:last-child{text-align:right}tr{page-break-inside:avoid}
  .f{margin-top:14px;font-size:12px;color:#777}@media print{body{margin:10mm}}</style></head><body>
  <h1>Saagee Ads &ndash; Places within ${radius} km of ${E(centre.short)}</h1><h2>${rows.length} places &middot; ${d} &middot; straight-line distance</h2>
  <table><thead><tr><th>#</th><th>Place</th><th>Tamil</th><th>Type</th><th>Km</th></tr></thead><tbody>${rows.map((x,i)=>`<tr><td>${i+1}</td><td>${E(x.n)}</td><td>${E(x.ta)}</td><td>${TYPE[x.t]||''}</td><td>${x.d.toFixed(1)}</td></tr>`).join('')}</tbody></table>
  <div class="f">Saagee Ads &middot; Kulithalai &middot; Map data &copy; OpenStreetMap contributors</div></body></html>`);
  w.document.close();w.focus();setTimeout(()=>w.print(),400);
}

$('#nff').onsubmit=async e=>{
  e.preventDefault();const b=$('#nfb'),q=$('#nfp').value.trim();if(!q)return;
  b.disabled=true;$('#nfr').innerHTML='';msg('Searching...');
  try{
    const g=await geocode(q+', Tamil Nadu').then(r=>r.length?r:geocode(q));
    if(!g.length){msg('Place not found. Check the spelling or try another nearby town.',1);return}
    const mk=x=>({lat:+x.lat,lon:+x.lon,full:x.display_name,short:x.display_name.split(',')[0]});
    alts=g.slice(1).map(mk);
    await run(mk(g[0]));
  }catch(x){msg('Could not load nearby places. Check your internet and try again in a minute.',1)}
  b.disabled=false;
};
/* tap a chip in "Areas we serve" to search it */
$('.ar').addEventListener('click',e=>{if(new URLSearchParams(location.search).has('edit'))return;const s=e.target.closest('span');if(!s)return;$('#nfp').value=s.textContent.trim();box.scrollIntoView({behavior:'smooth',block:'center'});$('#nff').requestSubmit()});
$('#nfs').addEventListener('click',async ev=>{const bt=ev.target.closest('button[data-i]');if(!bt)return;const c=alts[+bt.dataset.i];if(!c)return;alts=alts.filter(x=>x!==c);try{await run(c)}catch(x){msg('Could not load nearby places. Please try again in a minute.',1)}});
$('#nfh').addEventListener('change',()=>{if(centre)run(centre).catch(()=>msg('Could not reload. Please search again.',1))});
})();
