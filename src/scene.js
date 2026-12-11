import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {area,bounds,intersectRings,total} from './model.js';

const ink=0x28644a;
function block(ring,bottom,top){
  const s=new T.Shape(ring.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ExtrudeGeometry(s,{depth:top-bottom,bevelEnabled:false,curveSegments:1});
  geo.rotateX(-Math.PI/2);geo.translate(0,bottom,0);return geo;
}
function boundary(ring,z){
  return ring.map(([x,y])=>new T.Vector3(x,z,-y)).concat([new T.Vector3(ring[0][0],z,-ring[0][1])]);
}
function disposeGroup(group){
  group.traverse(o=>{o.geometry?.dispose(); if(o.material)o.material.dispose()}); group.clear();
}
export function scene(host,site){
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})}catch{return svgScene(host,site)}
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','Orbitable 3D site model of Sala Daeng');
  const space=new T.Scene();space.background=new T.Color(0xe8eae2);space.fog=new T.Fog(0xe8eae2,280,620);
  const camera=new T.OrthographicCamera(-90,90,68,-68,0.1,1300),controls=new OrbitControls(camera,renderer.domElement);
  controls.minZoom=.24;controls.maxZoom=7;controls.minPolarAngle=.05;controls.maxPolarAngle=Math.PI/2.25;
  const foreground=new T.Scene();
  renderer.autoClear=false;
  function render(){
    renderer.clear();renderer.render(space,camera);
    renderer.clearDepth();renderer.render(foreground,camera);
  }controls.addEventListener('change',render);
  const ground=new T.Mesh(new T.PlaneGeometry(1900,1900),new T.MeshStandardMaterial({color:0xe8e8dc}));
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;space.add(ground);
  space.add(new T.HemisphereLight(0xffffff,0xd3d8ca,1.55));
  const sun=new T.DirectionalLight(0xfff9eb,1.55);sun.position.set(-100,180,-70);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-150,right:150,bottom:-150,top:150,far:480});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.12;space.add(sun);
  const roads=[],context=new T.Group(),drawing=new T.Group();space.add(context);foreground.add(drawing);foreground.add(new T.HemisphereLight(0xffffff,0x8ba495,1.6));const key=new T.DirectionalLight(0xffffee,1.65);key.position.set(-50,80,40);foreground.add(key);
  for(const road of site.roads){
    road.p.slice(1).forEach(([x,y],i)=>{const [a,b]=road.p[i],d=Math.hypot(x-a,y-b);if(d<.01)return;
      const nx=-(y-b)*road.w/(2*d),ny=(x-a)*road.w/(2*d);
      roads.push(block([[a+nx,b+ny],[x+nx,y+ny],[x-nx,y-ny],[a-nx,b-ny]],.035,.07));});
  }
  function merged(group,geos,color,shadow=false){
    if(!geos.length)return;const geo=mergeGeometries(geos);geos.forEach(g=>g.dispose());
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.96}));mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh);
  }
  merged(space,roads,0xaab2a7);
  function line(points,color,opacity=1){
    const obj=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));drawing.add(obj);
  }
  let lastPlot='',target=[0,0],extent=100,view='orbit',showContext=true;
  function fit(){
    const [x,y]=target,offset=view==='plan'?[0,245,.15]:[90,175,135];camera.position.set(x+offset[0],offset[1],-y+offset[2]);
    controls.target.set(x,2,-y);camera.zoom=1;controls.update();size();
  }
  function size(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const aspect=w/h,vertical=Math.max(30,extent*.68,extent/aspect*.78);
    Object.assign(camera,{left:-vertical*aspect,right:vertical*aspect,top:vertical,bottom:-vertical});camera.updateProjectionMatrix();renderer.setSize(w,h);render();
  }
  new ResizeObserver(size).observe(host);
  function update(p,study,selected,showEnvelope,front=0){
    const key=JSON.stringify(p);let refit=false;
    if(key!==lastPlot){lastPlot=key;disposeGroup(context);
      const b=bounds(p);target=[(b.x0+b.x1)/2,(b.y0+b.y1)/2];extent=Math.max(b.x1-b.x0,b.y1-b.y0);refit=true;
      const geos=[];for(const item of site.buildings){
        const bb=bounds(item.p);
        if(bb.x0<=b.x1&&bb.x1>=b.x0&&bb.y0<=b.y1&&bb.y1>=b.y0&&total(intersectRings([item.p],[p]))>.3)continue;
        geos.push(block(item.p,.08,Math.max(.4,item.h)));
      }merged(context,geos,0xc7cec2,true);
    }
    disposeGroup(drawing);
    merged(drawing,[block(p,.10,.19)],0xe1d6ba);
    line(boundary(p,.26),ink);
    const [fa,fb]=[p[front],p[(front+1)%p.length]];line([new T.Vector3(fa[0],.34,-fa[1]),new T.Vector3(fb[0],.34,-fb[1])],0xad5829);
    if(study&&!study.error){
      const design=study.alternatives[selected],floor=study.program.floor;
      if(design){
        const garden=design.garden.filter(r=>r.length>2).map(r=>block(r,.19,.22));merged(drawing,garden,0x9cbd87);
        for(let k=0;k<design.count;k++){
        const ring=design.plates[k],base=k*floor+.24;
        merged(drawing,[block(ring,base,base+floor-.12)],selected?0x629979:0x5c9672,true);
        merged(drawing,[block(ring,base+floor-.12,base+floor)],0xc4d7b1);
        line(boundary(ring,base+floor+.012),0x37664d,.8);
      }}
      if(showEnvelope){study.envelope.forEach((rings,k)=>rings.filter(r=>area(r)>.2).forEach(r=>{
        line(boundary(r,(k+1)*floor+.26),0x438a8c,.65);
        if(k===study.max-1)for(const [x,y] of r.filter((_,i)=>i%Math.max(1,Math.ceil(r.length/10))===0)){
          line([new T.Vector3(x,.3,-y),new T.Vector3(x,(k+1)*floor+.26,-y)],0x538b91,.3);}
      }));}
    }context.visible=showContext;if(refit)fit();else render();
  }
  return {update,fit,view(v){view=v;fit()},context(v){showContext=v;context.visible=v;render()},zoom(factor){camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.24,7);camera.updateProjectionMatrix();render()}};
}

// Lightweight axonometric renderer for browsers with WebGL disabled.
function svgScene(host,site){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('width','100%');svg.setAttribute('height','100%');host.append(svg);
  let args,plan=false,zoom=1,ctx=true,angle=.57,drag=null;
  function paint(){
    if(!args)return;const [p,s,sel,env,front]=args,b=bounds(p),cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2;
    const a=Math.cos(angle),d=Math.sin(angle),span=Math.max(85,b.x1-b.x0,b.y1-b.y0)/zoom;
    const ratio=host.clientWidth/Math.max(1,host.clientHeight);svg.setAttribute('viewBox',[-span*ratio,-span,2*span*ratio,2*span].join(' '));
    const proj=([x,y],z)=>[(x-cx)*a-(y-cy)*d,-((x-cx)*d+(y-cy)*a)*(plan?1:.62)-(plan?0:z*.8)];
    const points=(r,z)=>r.map(q=>proj(q,z).join(',')).join(' ');
    const faces=[];function face(r,z,color,stroke,opacity=1){return '<polygon points="'+points(r,z)+'" fill="'+color+'" stroke="'+stroke+'" stroke-width=".20" opacity="'+opacity+'"/>'}
    let roads='';if(ctx)for(const r of site.roads){roads+='<polyline points="'+points(r.p,0)+'" fill="none" stroke="#c0c4ba" stroke-width="'+r.w+'"/>'}
    function mass(r,h,col,base=0){
      const order=Math.max(...r.map(q=>proj(q,0)[1]));
      let markup='';if(!plan)r.forEach((q,i)=>{const n=r[(i+1)%r.length],pts=[proj(q,base),proj(n,base),proj(n,h),proj(q,h)];markup+='<polygon points="'+pts.join(' ')+'" fill="'+col[1]+'" stroke="'+col[2]+'" stroke-width=".17"/>'});markup+=face(r,h,col[0],col[2]);faces.push({order,markup});
    }
    if(ctx)site.buildings.forEach(v=>{if(total(intersectRings([v.p],[p]))<.3)mass(v.p,v.h,['#dfe1d6','#cbcec2','#b9beb1'])});
    faces.sort((a,b)=>a.order-b.order);const backdrop=faces.map(v=>v.markup).join('');faces.length=0;const design=s?.alternatives?.[sel];if(design)design.plates.forEach((r,i)=>mass(r,(i+1)*s.program.floor,['#bbd0ab','#72a186','#365f4a'],i*s.program.floor));
    faces.sort((a,b)=>a.order-b.order);
    const outline=env&&s?.envelope?s.envelope.flatMap((rr,i)=>rr.map(r=>face(r,(i+1)*s.program.floor,'none','#398084',.85))).join(''):'';
    svg.innerHTML=roads+backdrop+face(p,.1,'#e1d6ba','#27684b')+(design?.garden||[]).map(r=>face(r,.2,'#a8c592','#8fb080')).join('')+faces.map(v=>v.markup).join('')+outline;
  }
  svg.style.touchAction='none';svg.onpointerdown=e=>{drag=e.clientX;svg.setPointerCapture(e.pointerId)};svg.onpointermove=e=>{if(drag===null)return;angle+=(e.clientX-drag)*.012;drag=e.clientX;paint()};svg.onpointerup=svg.onpointercancel=()=>{drag=null};
  new ResizeObserver(paint).observe(host);
  return {update(...values){args=values;paint()},fit(){zoom=1;angle=.57;paint()},view(v){plan=v==='plan';paint()},context(v){ctx=v;paint()},zoom(f){zoom=Math.max(.3,Math.min(6,zoom*f));paint()}};
}

