import C from 'clipper-lib';

const SCALE=1000, EPS=0.00001;
export const programs={
  apartment:{label:'Low-rise apartments', floor:3.1, open:0.30, national:0.30},
  office:{label:'Small office', floor:3.65, open:0.10, national:0.10}
};
export const FAR=10, OSR=0.03, HEIGHT=22.9;
export const edge=(p,i)=>[p[i],p[(i+1)%p.length]];
export const signed=p=>p.reduce((s,[x,y],i)=>{const q=p[(i+1)%p.length];return s+x*q[1]-y*q[0]},0)/2;
export const area=p=>Math.abs(signed(p));
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const ints=p=>p.map(([x,y])=>({X:Math.round(x*SCALE),Y:Math.round(y*SCALE)}));
const floats=p=>p.map(({X,Y})=>[X/SCALE,Y/SCALE]);
const on=(a,b,p)=>Math.abs(cross(a,b,p))<EPS&&dot(minus(p,a),minus(p,b))<=EPS;
function intersect(a,b,c,d){
  return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||
    (cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0);
}
export function validate(p){
  if(p.length<3||p.length>100) return 'Draw between 3 and 100 corners.';
  if(p.some(v=>v.length!==2||v.some(x=>!Number.isFinite(x)||Math.abs(x)>245))) return 'Keep the parcel inside the mapped study area.';
  for(let i=0;i<p.length;i++){
    const [a,b]=edge(p,i);
    if(Math.hypot(...minus(b,a))<0.2) return 'Two corners are too close together.';
    for(let j=i+2;j<p.length;j++){
      if(i===0&&j===p.length-1) continue;
      if(intersect(a,b,...edge(p,j))) return 'The boundary crosses or touches itself.';
    }
  }
  return area(p)<10?'Draw a parcel of at least 10 m².':'';
}
function clip(subject,paths,mode){
  const c=new C.Clipper(); c.AddPaths(subject.map(ints),C.PolyType.ptSubject,true);
  c.AddPaths(paths.map(ints),C.PolyType.ptClip,true);
  const out=[];c.Execute(mode,out,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);
  return out.map(floats).filter(p=>area(p)>0.005);
}
export function intersectRings(a,b){return clip(a,b,C.ClipType.ctIntersection)}
export const total=ps=>Math.abs(ps.reduce((s,p)=>s+signed(p),0));
function frame(p,i){
  const [a,b]=edge(p,i),d=minus(b,a),s=Math.hypot(...d),t=d.map(v=>v/s);
  const sign=Math.sign(signed(p)),n=[-t[1]*sign,t[0]*sign];
  return {a,t,n,point:(x,y)=>[a[0]+t[0]*x+n[0]*y,a[1]+t[1]*x+n[1]*y]};
}
function box(f,x0,y0,x1,y1){return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(v=>f.point(...v))}
export function bounds(p){const x=p.map(v=>v[0]),y=p.map(v=>v[1]);return {x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)}}
export function setbacks(h,width){
  // Commercial / ordinary multi-storey street-line schedule; retained even for exempt small homes.
  const street=width<10?6-width/2:width<=20?width/10:2;
  return {front:Math.max(street,h>15?2:1),side:h>9?3:2};
}
function prepare(p,i,h,width){
  const f=frame(p,i),s=setbacks(h,width);
  // Buffer only walls adjacent to neighbours; keep the public street as a separate constraint.
  const chain=Array.from({length:p.length},(_,j)=>p[(i+1+j)%p.length]);
  const offset=new C.ClipperOffset(2,10);offset.AddPath(ints(chain),C.JoinType.jtRound,C.EndType.etOpenRound);
  const tubes=[];offset.Execute(tubes,s.side*SCALE);
  const inset=clip([p],tubes.map(floats),C.ClipType.ctDifference);
  return {f,s,inset};
}
function slice(space,roof,width){
  const distance=Math.max(space.s.front,roof/2-width);
  return intersectRings(space.inset,[box(space.f,-1500,distance,1500,1500)]);
}
function largest(rings){return rings.filter(p=>signed(p)>0).sort((a,b)=>area(b)-area(a))[0]||[];}
function trimmed(rings,f,b,pattern,level,count,factor){
  const span=b.x1-b.x0,depth=b.y1-b.y0;
  const taper=pattern===1?level/Math.max(1,count-1):0;
  const x0=b.x0+(pattern===0?0.08:0.015)*span;
  const x1=x0+(pattern===0?0.85:0.94)*span;
  const y0=b.y0+depth*(pattern===0?0.035:0.09);
  const y1=y0+(pattern===0?0.90:0.83-0.34*taper)*depth*factor;
  return largest(intersectRings(rings,[box(f,x0,y0,x1,y1)]));
}
function candidate(p,index,width,program,pattern,count){
  const parcel=area(p),height=count*program.floor,scope=height>=15?999:1999;
  const space=prepare(p,index,height,width),f=space.f;
  const xy=p.map(q=>[dot(minus(q,f.a),f.t),dot(minus(q,f.a),f.n)]),b=bounds(xy);
  const slices=Array.from({length:count},(_,k)=>slice(space,(k+1)*program.floor,width));
  function make(factor){
    const plates=[];
    for(let k=0;k<count;k++){
      const available=k&&plates[k-1].length?intersectRings(slices[k],[plates[k-1]]):slices[k];
      const plate=trimmed(available,f,b,pattern,k,count,factor);
      if(plate.length<3||area(plate)<16) return null;
      plates.push(plate);
    }
    const sizes=plates.map(area),foot=sizes[0],gfa=sizes.reduce((a,v)=>a+v,0),open=parcel-foot;
    const checks=[
      ['Floor area ratio',gfa<=parcel*FAR+.01,gfa/parcel,FAR,'×'],
      ['Zone open space',open+.01>=OSR*gfa,open,OSR*gfa,'m²'],
      ['Uncovered parcel',open+.01>=program.open*parcel,open,program.open*parcel,'m²'],
      ['National open space',open+.01>=program.national*Math.max(...sizes),open,program.national*Math.max(...sizes),'m²'],
      ['Street height plane',plates.every((r,k)=>r.every(q=>(k+1)*program.floor<=(width+dot(minus(q,f.a),f.n))*2+.01)),height,null,'m'],
      ['Boundary clearance',plates.every((r,k)=>Math.abs(area(r)-total(intersectRings([r],slices[k])))<0.09),space.s.side,space.s.front,'m'],
      ['Low-rise study class',gfa<=scope&&height<=HEIGHT,height,scope,'m']
    ];
    return {plates,sizes,foot,gfa,open,height,count,checks,passed:checks.every(x=>x[1]),setbacks:space.s};
  }
  const full=make(1); if(!full||full.passed) return full;
  let lo=0,hi=1,best=null;
  for(let i=0;i<18;i++){const mid=(lo+hi)/2,v=make(mid);if(!v)lo=mid;else if(v.passed){best=v;lo=mid}else hi=mid;}
  return best;
}
function landscape(parcel,design,f){
  // Divide uncovered land into an entrance apron facing the street and a planted rear garden.
  const openLand=clip([parcel],[design.plates[0]],C.ClipType.ctDifference);
  const depths=parcel.map(q=>dot(minus(q,f.a),f.n));
  let near=Math.min(...depths),far=Math.max(...depths),patches=[];
  for(let i=0;i<16;i++){
    const split=(near+far)/2;
    patches=intersectRings(openLand,[box(f,-1500,split,1500,1500)]);
    if(total(patches)>design.open*.62)near=split;else far=split;
  }
  const planted=total(patches);
  design.garden=patches;
  design.checks.splice(3,0,['Permeable planting',planted>=design.open*.5,planted,design.open*.5,'m²']);
  design.passed=design.checks.every(c=>c[1]);
  return design;
}
export function study(p,index,width,type){
  const error=validate(p);if(error)return {error};
  if(!Number.isInteger(index)||index<0||index>=p.length||!Number.isFinite(width)||width<2||width>50||!Object.hasOwn(programs,type))return {error:'Choose a valid frontage, road width and use.'};
  const f=frame(p,index);
  if(p.some(q=>dot(minus(q,f.a),f.n)<-0.02))return {error:'Select an outside edge facing a straight public road. The parcel crosses the extended line of this edge.'};
  const program=programs[type],max=Math.floor(HEIGHT/program.floor);
  const alternatives=[0,1].map(pattern=>{
    const options=[];
    for(let n=1;n<=max;n++){const v=candidate(p,index,width,program,pattern,n);if(v?.passed) options.push(v);}
    // For terraces prefer a genuine upper terrace where competitive; for bars maximise compact usable area.
    const chosen=options.sort((a,b)=>pattern===1?(b.gfa*(1+.025*b.count)-a.gfa*(1+.025*a.count)):b.gfa-a.gfa)[0]||null;
    return chosen?landscape(p,chosen,f):null;
  });
  // Height-specific potential plates before non-spatial aggregate budgets. Each candidate enforces all area budgets.
  const envelope=Array.from({length:max},(_,k)=>{const h=(k+1)*program.floor;return slice(prepare(p,index,h,width),h,width)});
  return {parcel:area(p),alternatives,envelope,program,max};
}
export function demo(){
  const o=[-25,-8],a=[.921,.389],n=[-.389,.921];
  return [[0,0],[38,0],[38,18],[29,18],[29,30],[7,30],[0,24]].map(([x,y])=>[o[0]+a[0]*x+n[0]*y,o[1]+a[1]*x+n[1]*y]);
}

