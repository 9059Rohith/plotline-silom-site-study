import './style.css';
import {demo,area} from './model.js';
import {scene} from './scene.js';
import {editor} from './editor.js';
const $=id=>document.getElementById(id);
const n=(x,d=0)=>x.toLocaleString('en',{maximumFractionDigits:d,minimumFractionDigits:d});
const m2=x=>n(x,1)+' m²';
const site=await fetch('./data/silom.json').then(r=>{if(!r.ok)throw Error('Site data unavailable');return r.json()});
let p=demo(),front=0,selected=0,result=null,version=0,timer;
const view=scene($('scene'),site),compute=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
const names=['Compact bar','Stepped terrace'];
function icon(i){
  const pts=i?'6,27 23,34 42,24 24,17':'5,24 25,31 43,22 23,14';
  return '<svg aria-hidden="true" viewBox="0 0 50 40" class="glyph"><polygon points="'+pts+'" fill="#b5cba8" stroke="#36674f"/>'+
    (i?'<path d="m6 27 0-8 17 7 0 8m0-8 19-10v8M6 19l17-8 19 5-19 10Z" fill="#89ad8d" stroke="#36674f"/><path d="m14 15 0-6 13-6 11 4v7l-12 7Z" fill="#b2caaa" stroke="#36674f"/>':'<path d="m5 24 0-12 20 7v12m0-12 18-9v12" fill="#83aa8b" stroke="#36674f"/><path d="m5 12 18-9 20 7-18 9Z" fill="#b8cfac" stroke="#36674f"/>')+'</svg>';
}
function frontList(){const el=$('front');el.replaceChildren(...p.map((_,i)=>new Option('Edge '+(i+1)+' → '+((i+1)%p.length+1),i)));el.value=front}
function showMetric(id,v,u){$(id).innerHTML=v+(u?' <em>'+u+'</em>':'')}
function display(){
  if(!result)return;const active=result.alternatives?.[selected];view.update(p,result,selected,$('envelope').checked,front);
  showMetric('parcel',n(area(p)),'m²');showMetric('gfa',active?n(active.gfa):'—','m²');
  showMetric('height',active?n(active.height,1):'—','m');showMetric('open',active?n(100*active.open/area(p),1):'—','%');
  $('options').innerHTML=names.map((name,i)=>{const v=result.alternatives?.[i];return '<button class="card" data-design="'+i+'" aria-pressed="'+(i===selected)+'">'+icon(i)+'<span>'+name+'<small>'+(v?n(v.gfa)+' m² · '+v.count+' floors':'No viable plates')+'</small></span></button>'}).join('');
  $('options').querySelectorAll('button').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.design);display()});
  if(!active){$('status').textContent='No fit';$('checks').innerHTML='<p class="empty"></p>';$('checks').firstChild.textContent=result.error||'No connected floor plate of at least 16 m² fits the selected constraints.';$('floors').textContent='No floors.';return}
  $('status').textContent=active.checks.filter(c=>c[1]).length+' / '+active.checks.length+' passed';
  const detail=([s,pass,a,b])=>{
    if(s==='Floor area ratio')return n(a,2)+' used / '+b+' allowed';
    if(s==='Boundary clearance')return n(a,1)+' m side/rear · '+n(b,1)+' m front minimum';
    if(s==='Street height plane')return 'All roof vertices ≤ 2 × distance to far road boundary';
    if(s==='Low-rise study class')return n(a,1)+' m high · GFA ceiling '+n(b)+' m²';
    return m2(a)+' provided / '+m2(b)+' required';
  };
  $('checks').innerHTML=active.checks.map(c=>'<div class="row"><span class="'+(c[1]?'mark':'fail')+'">'+(c[1]?'✓':'×')+'</span><strong>'+c[0]+'</strong><small>'+detail(c)+'</small></div>').join('');
  $('floors').innerHTML=active.sizes.map((v,i)=>'<div class="row"><span></span><strong>Floor '+(i+1)+'</strong><small>'+m2(v)+'</small></div>').join('')+'<div class="row"><span></span><strong>Total GFA</strong><small>'+m2(active.gfa)+'</small></div>';
}
function run(){const id=++version;clearTimeout(timer);$('status').textContent='Calculating';$('widthLabel').textContent=$('width').value+' m';
  timer=setTimeout(()=>compute.postMessage({id,p,front,width:Number($('width').value),type:$('use').value}),35)}
compute.onmessage=({data})=>{if(data.id===version){result=data.value;display()}};
compute.onerror=()=>{$('status').textContent='Calculation unavailable'};
const openMap=editor(site,(points,f)=>{p=points;front=f;frontList();run()});
$('edit').onclick=()=>openMap(p,front);$('front').onchange=e=>{front=+e.target.value;run()};
$('width').oninput=$('use').onchange=run;$('envelope').onchange=display;$('surroundings').onchange=e=>view.context(e.target.checked);
$('in').onclick=()=>view.zoom(1.25);$('out').onclick=()=>view.zoom(.8);$('fit').onclick=()=>view.fit();
for(const mode of ['orbit','plan'])$(mode).onclick=()=>{for(const v of ['orbit','plan'])$(v).setAttribute('aria-pressed',String(mode===v));view.view(mode)};
$('sourcesContent').innerHTML='<h3>Zone and building class</h3><p>The screen assumes พ.5 commercial zoning and no FAR bonus. Base FAR is 10:1 and the zone requires uncovered space of at least 3% of total gross floor area. A parcel drawn here is a scenario. A title survey, the official zoning overlay and any site-specific restrictions still need verification.</p><h3>Street and boundary geometry</h3><p>One straight public street meets the selected edge. With a right-of-way under 10 m, the model reserves 6 m from its centre. At 10–20 m it reserves one tenth of the width from the near boundary; above 20 m it reserves 2 m. The roof at every vertex must sit below twice its horizontal distance to the opposite road boundary. Openings on private boundaries require 2 m up to 9 m building height and 3 m above. Clear space around the building is at least 1 m up to 15 m and 2 m above. Low residential exemptions are conservatively omitted.</p><h3>Open space and area</h3><p>Apartments reserve 30% of the plot; offices reserve 10%. The national open-space test also compares uncovered land to the largest storey. All floors contribute to GFA, including ground level. Terraces recede within the floor below. Uncovered area is parcel area minus the ground footprint. Each concept allocates about 62% of uncovered land to a planted rear garden. A polygon cut separates planting from the street-side entrance apron; the check measures its actual area. Section 22 requires at least half of the open area to be permeable for trees. Future hardscape must preserve this allocation.</p><h3>What the envelope means</h3><p>The wireframe shows the outer plate possible at each floor height before allocating the shared floor-area and open-space budgets. Its levels cannot all be filled simultaneously. The two options are connected, supported floor stacks checked against both budgets. Sixteen square metres is the smallest study plate. Standard floor heights are 3.10 m and 3.65 m. Study cutoffs are 22.9 m in height and 1,999 m² GFA, or 999 m² at 15 m or higher. These keep the study in a small, low-rise design class; they are not a district-wide maximum.</p><h3>Mapped context and due diligence</h3><p>The geometry comes from an OpenStreetMap snapshot. Street render widths are approximate; the editable right-of-way controls the assessment. Known heights are used first, then storey counts × 3.2 m, then 8 m as a context estimate. Buildings intersecting the design parcel are hidden as a redevelopment assumption. Waterway, road-widening and rail easements, protected sites, fire access, accessibility, parking, daylight, title restrictions and overrides are outside this screen. An architect must verify them for a specific proposal.</p><ul class="sources-list"><li><a href="https://webportal.bangkok.go.th/public/user_files_editor/76/law/y10.pdf">Bangkok Comprehensive Plan B.E. 2556 · section 22, พ.5 commercial</a></li><li><a href="https://data.go.th/en/dataset/http-3d-cpd-bangkok-go-th">BMA land-use dataset · FAR and OSR fields</a></li><li><a href="https://webportal.bangkok.go.th/public/user_files_editor/75/basic_info/Laws/03_Yota/Legis_Building_2544.pdf">Bangkok Building Control Ordinance B.E. 2544 · clauses 50, 52 and 55</a></li><li><a href="https://infocenter.oic.go.th/upload/cms/1792382006_7336.pdf">Ministerial Regulation 55 · clauses 33, 41, 44 and 50</a></li><li><a href="https://www.openstreetmap.org/#map=18/13.72750/100.53470">OpenStreetMap · Sala Daeng context</a></li></ul>';
$('sources').onclick=$('method').onclick=()=>$('sourceDialog').showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
frontList();run();

