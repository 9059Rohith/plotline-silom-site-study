import {area,bounds,demo,validate} from './model.js';
const $=id=>document.getElementById(id);
const origin=[100.53470,13.72750],sx=108161.5,sy=110636.5;
export function editor(site,commit){
  const map=$('map'),dialog=$('mapDialog');let pts=[],drawing=false,drag=null,span=82,cx=0,cy=0,front=0;
  const label=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const path=p=>p.map(([x,y],i)=>(i?'L':'M')+x+' '+(-y)).join(' ');
  const bg=site.buildings.map(r=>'<path d="'+path(r.p)+'Z" fill="#d3d6c9" stroke="#bec5b8" stroke-width=".22"/>').join('')+
    site.roads.map(r=>'<path d="'+path(r.p)+'" fill="none" stroke="#f9f8ed" stroke-linejoin="round" stroke-width="'+r.w+'"/>').join('')+
    site.roads.filter(r=>['686755689','28326035','25505639'].includes(r.id)).map(r=>{
      const [x,y]=r.p[Math.floor(r.p.length/2)];return '<text x="'+x+'" y="'+(-y-1)+'" fill="#526156" font-size="2.5" style="paint-order:stroke;stroke:#f2f2e6;stroke-width:.6">'+label(r.name)+'</text>'}).join('');
  function coordinates(){return pts.map(([x,y])=>[(origin[0]+x/sx).toFixed(7),(origin[1]+y/sy).toFixed(7)].join(', ')).join('\n')}
  function paint(sync=true){
    map.setAttribute('viewBox',[cx-span,-cy-span*.72,span*2,span*1.44].join(' '));
    const frontLine=pts.length>=2?[pts[front]||pts[0],pts[(front+1)%pts.length]]:[];
    map.innerHTML=bg+'<path d="'+path(pts)+(pts.length>=3?'Z':'')+'" fill="#81b88866" stroke="#285c42" stroke-width=".7"/>'+
      '<path d="'+path(frontLine)+'" fill="none" stroke="#ae5a32" stroke-width="1.5"/>'+
      pts.map(([x,y],i)=>'<circle data-index="'+i+'" cx="'+x+'" cy="'+(-y)+'" r="'+span*.015+'" fill="#fffef3" stroke="#214e38" stroke-width=".48"/><text pointer-events="none" x="'+(x+1.9)+'" y="'+(-y-1.7)+'" font-size="2.8" fill="#224836">'+(i+1)+'</text>').join('');
    const err=validate(pts);$('apply').disabled=!!err;$('undo').disabled=!pts.length;
    $('mapmsg').textContent=err||pts.length+' corners · '+Math.round(area(pts)).toLocaleString()+' m² · Orange edge faces the street.';
    if(sync)$('coordinates').value=coordinates();
  }
  function fit(){if(!pts.length)return;const b=bounds(pts);cx=(b.x0+b.x1)/2;cy=(b.y0+b.y1)/2;span=Math.max(56,(b.x1-b.x0)*.78,(b.y1-b.y0)*1.05)}
  function eventPoint(e){const point=map.createSVGPoint();point.x=e.clientX;point.y=e.clientY;const out=point.matrixTransform(map.getScreenCTM().inverse());return [out.x,-out.y]}
  map.onpointerdown=e=>{const v=e.target.getAttribute('data-index');if(v!==null){drag={index:+v};map.setPointerCapture(e.pointerId)}
    else if(drawing){pts.push(eventPoint(e));paint()}else{drag={start:eventPoint(e),cx,cy};map.setPointerCapture(e.pointerId)}};
  map.onpointermove=e=>{if(!drag)return;const q=eventPoint(e);
    if(drag.index!==undefined)pts[drag.index]=q;else{cx+=drag.start[0]-q[0];cy+=drag.start[1]-q[1]}paint()};
  map.onpointerup=map.onpointercancel=()=>{drag=null};
  $('new').onclick=()=>{pts=[];front=0;drawing=true;paint()};
  $('reset').onclick=()=>{pts=demo();front=0;drawing=false;fit();paint()};
  $('undo').onclick=()=>{pts.pop();if(front>=pts.length)front=0;paint()};
  $('apply').onclick=()=>{if(validate(pts))return;commit(pts.map(v=>[...v]),front);dialog.close()};
  $('mapPlus').onclick=()=>{span=Math.max(10,span/1.4);paint(false)};
  $('mapMinus').onclick=()=>{span=Math.min(310,span*1.4);paint(false)};
  $('coordsApply').onclick=()=>{const values=$('coordinates').value.trim().split(/\n+/).map(row=>row.trim().split(/[,\s]+/).map(Number));
    if(values.some(v=>v.length!==2||v.some(n=>!Number.isFinite(n)))){$('mapmsg').textContent='Enter two numeric coordinates on each line.';return}
    const next=values.map(([x,y])=>[(x-origin[0])*sx,(y-origin[1])*sy]);const err=validate(next);
    if(err){$('mapmsg').textContent=err;return}pts=next;front=0;drawing=false;fit();paint()};
  return (plot,index)=>{pts=plot.map(v=>[...v]);front=index;drawing=false;fit();paint();dialog.showModal()};
}

