import * as THREE from 'three';

// Shading in display space. Soft boxes run parallel to the tube's axis.
const vertex = `
varying vec3 n, pos, p;
varying vec2 v;
void main(){
  n=normalMatrix*normal;
  pos=(modelViewMatrix*vec4(position,1.)).xyz;
  p=position;
  v=uv;
  gl_Position=projectionMatrix*vec4(pos,1.);
}`;
const studio = `
uniform mat4 modelMatrix;
varying vec3 n, pos, p;
varying vec2 v;
const vec3 white=vec3(1.,.98,.99);
float sq(float a){ return a*a; }
float soft(float x,float w){return exp(-sq(x/w));}
float strip(float x,float w,float blur){return 1.-smoothstep(w,w+blur,abs(x));}
float grain(){return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;}
vec3 frame(vec3 N){
  vec3 axis=normalize(mat3(viewMatrix*modelMatrix)*vec3(0.,1.,0.));
  vec3 right=normalize(cross(axis,normalize(-pos)));
  return vec3(dot(right,N), dot(axis,N), dot(normalize(-pos),N));
}
`;

const glass = `
void main(){
 vec3 N=normalize(n);
 vec3 s=frame(N);
 float x=s.x, y=p.y, a=abs(x);
 float e=clamp(s.z,0.,1.);
 float bottom=clamp((-y-2.60)/.5,0.,1.);
 float rim=1.-e;
 float inner=sqrt(max(.0,1.-sq(x/.914)));
 float edge=soft(e-.36,.054)+soft(e-.47,.033)*.52+soft(e-.22,.028)*.72;
 float h=y+.91-.73*x;
 float top=.109*inner+.032*sq(x);
 float fill=1.-smoothstep(-.012,.012,h-top);
 float red=soft(x-.56,.26);
 float beam=soft(x-.59,.15)*soft(y+2.03-.175*x,.026);
 vec3 liquid=vec3(.195,.006,.014)+vec3(.29,.035,.042)*red;
 liquid+=vec3(.40,.008,.0)*soft(e-.56,.047);
 liquid+=vec3(.43,.025,.02)*soft(e-.36,.060);
 liquid+=vec3(.60,.016,.005)*soft(e-.52,.11)*bottom;
 liquid+=vec3(.50,.006,.0)*soft(y+2.97,.048)*bottom;
 liquid+=vec3(.95,.20,.01)*beam;
 liquid+=vec3(.95,.09,.01)*soft(y+2.03-.175*x,.015)*soft(x-.26,.43);
 liquid+=vec3(.87,.04,.05)*(soft(h-top,.024)+.65*soft(h+top,.022));
 liquid+=white*(.72*soft(h-top,.007)+.44*soft(h+top,.009));
 liquid+=vec3(.29,.11,.14)*soft(h,.092)*inner;
 vec3 tint=vec3(.53,.53,.555)+vec3(.16)*x-.22*soft(a-.82,.054);
 float seal=smoothstep(1.63,1.66,y+.09*inner);
 tint=mix(tint,vec3(.24,.006,.008)+vec3(.20,.01,.0)*soft(y+.09*inner-1.69,.035),seal);
 vec3 color=mix(tint,liquid,fill);
 color+=vec3(.35,.25,.24)*edge;
 color+=vec3(.79,.07,.054)*soft(e-.14,.052);
 color+=vec3(.25,.22,.21)*soft(e-.65,.04);
 color+=vec3(.26,.26,.27)*soft(x-.52,.13);
 float left=strip(x+.52,.050,.054)*smoothstep(.42,.64,e);
 float right=strip(x-.565,.042,.054)*(1.-.88*fill)*smoothstep(.3,.55,e);
 float glint=soft(x+.51,.16)*.16+soft(e-.41,.014)*.78;
 color+=white*(glint+.80*soft(e-.43,.085)*bottom);
 color=mix(color,white,min(1.,left*(.95-.17*fill)+right*.91));
 color+=vec3(.85,.69,.46)*soft(x+.59,.19)*soft(y+2.95,.055);
 color+=grain()*.018;
 float alpha=max(max(fill,seal),.57+.38*rim);
 gl_FragColor=vec4(color,max(alpha,max(left,right)));
}`;

const cap = `
void main(){
 vec3 N=normalize(n);
 vec3 f=frame(N);
 float x=f.x, y=f.y, z=f.z;
 float key=clamp(dot(N,normalize(vec3(-.84,.22,.58))),0.,1.);
 float face=1.-.55*abs(y);
 vec3 c=vec3(.46,.005,.023)+vec3(.43,.035,.029)*(key*.44+.73*abs(x));
 c*=face;
 c+=vec3(.3,.049,.043)*soft(x-.63,.24);
 c+=vec3(.35,.035,.03)*soft(x+.59,.31);
 c+=vec3(.74,.50,.44)*(soft(x+.57,.105)+soft(x-.57,.125)*.73)*max(z,0.);
 c+=vec3(.58,.066,.038)*soft(z,.13);
 c+=vec3(.95,.70,.65)*pow(max(0.,dot(N,normalize(vec3(-.53,.61,.58)))),22.);
 c+=vec3(.74,.37,.31)*pow(max(0.,dot(N,normalize(vec3(.64,.59,.56)))),35.);
 c*=.68+.19*abs(x);
 c+=vec3(.3,.03,.04)*soft(pos.x*.22-.59,.115);
 c+=grain()*.029;
 gl_FragColor=vec4(c,1.);
}`;
const label = `
uniform sampler2D ink;
void main(){
 vec3 f=frame(normalize(n));
 vec3 base=texture2D(ink,v).rgb;
 float l=.78+.21*max(f.z,0.)-.043*f.x;
 vec3 color=base*l+grain()*.061+.06*soft(f.x+.46,.43);
 gl_FragColor=vec4(color,1.);
}`;
const bead = `
void main(){
 vec3 N=normalize(n);
 float z=max(N.z,0.);
 vec3 c=vec3(.20,.005,.008)+vec3(.63,.008,.009)*soft(N.y+.40,.48)*soft(N.x-.22,.61);
 c+=vec3(.75,.018,.01)*soft(z-.42,.071);
 c+=vec3(.41,.013,.028)*soft(z-.22,.046);
 c+=vec3(.9,.6,.54)*soft(z-.52,.115)*soft(N.y+.68,.09);
 c+=white*strip(N.x+.49-N.y*.13,.096,.117)*strip(N.y-.54+(N.x+.46)*(-.72),.14,.085)*smoothstep(.45,.55,z)*.62;
 c+=white*strip(N.x-.54+N.y*.11,.116,.095)*strip(N.y-.57+(N.x-.48)*.74,.073,.092)*.83;
 c+=vec3(.67,.47,.42)*soft(z-.31,.13)*soft(N.y+.75,.12);
 c+=vec3(.69,.46,.39)*soft(z-.26,.045)*soft(N.y-.66,.17);
 gl_FragColor=vec4(c,1.);
}`;

function makeLabel() {
  const paper=document.createElement('canvas');
  paper.width=2048; paper.height=700;
  const ctx=paper.getContext('2d');
  ctx.fillStyle='#efe6df';ctx.fillRect(0,0,2048,700);
  ctx.fillStyle='#19191b';
  let x=639;
  for (const [i,width] of [9,15,4,8,7,5,12,4,7,4,4,12,7,4,13,7,5,5,4,9,13,4,6,6,9,3,7,5,12,6,10,5,7,12,5,11,6,6,12,8,8,4,6,5,5,7,8,6,11,7,4,8,5,4,12,9,9,8,6,7,3,6,7,9,5,9,12,6,4,5,8,5,9,7,10,6,6,4,6,7,5,7,6,7,7,6,7,11,7,6,11,9,11,9,8,8,6,4,11,6,7,8,10,6,8,5].entries()) {
    if(i%2===0) ctx.fillRect(x,245,width,275);
    x+=width;
  }
  ctx.fillStyle='#c60912';
  ctx.beginPath();ctx.moveTo(1070,171);ctx.lineTo(1178,81);ctx.lineTo(1354,81);ctx.lineTo(1354,171);ctx.fill();
  const t=new THREE.CanvasTexture(paper);t.anisotropy=4;return t;
}

export function createTube(canvas) {
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(26,1,.1,80);
  const pivot=new THREE.Group(),tube=new THREE.Group();
  scene.add(pivot);pivot.add(tube);
  function add(geo,fragment,owner=tube,uniforms={}) {
    const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:studio+fragment,uniforms,transparent:fragment===glass});
    const mesh=new THREE.Mesh(geo,mat);owner.add(mesh);return mesh;
  }
  const lathe=(points,shader)=>add(new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),144),shader);
  const body=[];
  for(let i=0;i<=36;i++){
    const a=i/36*Math.PI/2;
    body.push([.53*Math.sin(a),-2.57-.53*Math.cos(a)]);
  }
  lathe([...body,[.53,2.24],[0,2.24]],glass);
  lathe([[0,2.01],[.55,2.01],[.595,2.018],[.609,2.035],[.61,2.105],[.603,2.123],[.59,2.13],[.59,2.99],[.606,3.00],[.61,3.054],[.603,3.076],[.58,3.094],[.55,3.10],[.45,3.10],[.43,3.094],[.42,3.073],[.412,3.045],[.39,3.03],[0,3.03]],cap);
  const ribs=new THREE.CylinderGeometry(.6,.6,.872,480,1,true);
  const points=ribs.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    const scale=1+.007*Math.cos(Math.atan2(x,z)*60);
    points.setXYZ(i,x*scale,points.getY(i),z*scale);
  }
  ribs.computeVertexNormals();
  add(ribs,cap).position.y=2.561;
  const ink=makeLabel();
  const band=add(new THREE.CylinderGeometry(.535,.535,1.084,192,1,true,-3.11,6.22),label,tube,{ink:{value:ink}});
  band.position.y=.24;
  const drops=[];
  for(const [x,y,r] of [[.98,-1.91,.46],[-1.28,.17,.19],[-.65,1.57,.108],[-1.04,.61,.052],[1.13,-.42,.081]]){
    const drop=add(new THREE.SphereGeometry(r,48,32),bead,scene);
    drop.position.set(x,y,-.6);
    drop.scale.set(1.09,.92,1);drop.rotation.z=.54;
    drops.push([drop,y]);
  }
  for(const [a,y,r] of [[.38,-1.34,.073],[-.06,-1.29,.043],[.2,-1.78,.033],[-.41,-2.36,.039],[.04,-2.54,.06],[-.25,-1.69,.019]]){
    const bubble=add(new THREE.SphereGeometry(r,20,16),bead);
    bubble.position.set(.531*Math.sin(a),y,.531*Math.cos(a));
    bubble.material.transparent=true;
    bubble.renderOrder=2;
  }
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const previous=[canvas.style.touchAction,canvas.style.cursor];
  canvas.style.touchAction='none';canvas.style.cursor='grab';
  let drag, angle=0, tilt=-.21, spin=0, velocity=0, roll=0;
  let raf,prev=0,visible=true,active=true;
  function paint(time) {
    raf=0;
    const dt=Math.min(.04,(time-prev)/1000);
    prev=time;
    if(!motion.matches&&!drag){
      spin+=velocity*dt;
      velocity*=Math.exp(-dt*3);
      roll*=Math.exp(-dt*4);
    }
    const now=motion.matches?0:time/1000;
    angle=motion.matches?0:Math.sin(now*.66)*.032;
    pivot.rotation.z=-.46+angle+roll;
    pivot.rotation.x=tilt;
    tube.rotation.y=spin+angle;
    for(const [i,[drop,y]] of drops.entries()) drop.position.y=y+.046*Math.sin(now*.85+i);
    renderer.render(scene,camera);
    if(!motion.matches) schedule();
  }
  function schedule(){
    if(active&&visible&&!document.hidden&&!raf) raf=requestAnimationFrame(paint);
  }
  function size(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.position.z=15.1*Math.max(1,.70/camera.aspect);
    camera.updateProjectionMatrix();schedule();
  }
  function down(e){
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp};
    velocity=0;canvas.style.cursor='grabbing';
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const x=e.clientX-drag.x, y=e.clientY-drag.y;
    const dx=(x*.89+y*.45)*6.8/canvas.clientWidth;
    spin+=dx;
    tilt=THREE.MathUtils.clamp(tilt+(y*.89-x*.45)*4.5/canvas.clientHeight,-1.42,1.42);
    velocity=THREE.MathUtils.clamp(dx*1000/Math.max(12,e.timeStamp-drag.t),-6,6);
    if(!motion.matches)roll=THREE.MathUtils.clamp(-velocity*.015,-.09,.09);
    drag.x=e.clientX;drag.y=e.clientY;drag.t=e.timeStamp;schedule();
  }
  function up(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(e.timeStamp-drag.t>80||motion.matches)velocity=0;
    drag=null;canvas.style.cursor='grab';schedule();
  }
  function key(e){
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();velocity=0;
    if(e.key==='Home'){spin=0;tilt=-.21;}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')spin+=e.key==='ArrowLeft'?-.3:.3;
    else tilt=THREE.MathUtils.clamp(tilt+(e.key==='ArrowUp'?-.18:.18),-1.42,1.42);
    schedule();
  }
  const resize=new ResizeObserver(size);
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();});
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up,keydown:key};
  for(const [k,handler] of Object.entries(events))canvas.addEventListener(k,handler);
  motion.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  resize.observe(canvas);observer.observe(canvas);size();
  return {dispose(){
    active=false;cancelAnimationFrame(raf);resize.disconnect();observer.disconnect();
    for(const [k,handler] of Object.entries(events))canvas.removeEventListener(k,handler);
    motion.removeEventListener('change',schedule);
    document.removeEventListener('visibilitychange',schedule);
    [canvas.style.touchAction,canvas.style.cursor]=previous;
    scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});
    ink.dispose();renderer.dispose();
  }};
}
