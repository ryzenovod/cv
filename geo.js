'use strict';

const $ = selector => document.querySelector(selector);
const map = $('#city');
const overlay = $('#selection');
const city = map.getContext('2d');
const fx = overlay.getContext('2d');
const lime = '#caff5d';
const tau = Math.PI * 2;
let width, height, scale, dpr, zoom=0;
let origin={x:0,y:0};
const paths=Object.fromEntries(Object.entries(vladivostok).map(([layer,d])=>[layer,new Path2D(d)]));
let center = { x: 0, y: 0 };
let radius = 500;

// Local coordinates in metres, all examples invented. Each row is one case.
const records = [
  [[-244, -151], [-366, -35]], [[-155, 94]], [[103, -127]], [[310, 14]],
  [[-349, 266]], [[-97, -370]], [[343, -268]], [[191, 320], [43, 216]],
  [[-110, -98]], [[-430, -471]], [[205, -522]], [[-627, 42], [-638, 355]],
  [[-530, -231]], [[500, -120]], [[-341, 458]], [[-68, 445]], [[-670, -614]],
  [[-852, -312]], [[-873, 389]], [[-927, -110]], [[-816, 657]], [[326,-828]],
  [[777, -238]], [[923, -37], [978, -257]], [[-1188, -457]], [[-1436, 641]],
  [[1128, -741]], [[1118, 89]], [[1523, 312]], [[1370, -315]], [[1390, 703]],
  [[244, 470]], [[-548, 795]], [[-229, -832]], [[-31,-615]], [[-1067,244]]
];
const toScreen = ([x,y]) => [width/2 + (x-origin.x)*scale, height/2 + (y-origin.y)*scale];
function circle(ctx,x,y,r,fill,line,stroke=1) {
  ctx.beginPath(); ctx.arc(x,y,r,0,tau);
  if (fill) {ctx.fillStyle=fill;ctx.fill()}
  if (line) {ctx.strokeStyle=line;ctx.lineWidth=stroke;ctx.stroke()}
}
function road(ctx,path,color,size) {
  ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke(path);
}

function text(label,x,y,angle,size,water=false) {
  const [u,v] = toScreen([x,y]);
  const inset = label.length * size * .34;
  const marginX=Math.abs(Math.cos(angle))*inset+size;
  const marginY=Math.abs(Math.sin(angle))*inset+size;
  if(u < marginX || u > width-marginX || v < marginY || v > height-marginY-20) return;
  city.save();city.translate(u,v);city.rotate(angle);
  city.font='650 '+size+'px Manrope,Arial,sans-serif';city.textAlign='center';
  city.lineWidth=3;city.strokeStyle=water?'#052528':'#111e1c';
  city.strokeText(label,0,0);city.fillStyle=water?'#7bafa9':'#bdc9c4';
  city.fillText(label,0,0);city.restore();
}
function drawMap(){
  city.setTransform(dpr,0,0,dpr,0,0);
  city.fillStyle='#192725';
  city.fillRect(0,0,width,height);
  city.save();
  city.translate(...toScreen([0,0]));
  city.scale(scale,scale);
  city.lineJoin='round';
  city.lineCap='round';
  city.fillStyle='#174431';city.fill(paths.park);
  city.fillStyle='#30413c';city.fill(paths.blocks);
  city.fillStyle='#04303a';city.fill(paths.water);
  road(city,paths.lane,'#43554f',Math.max(3,.67/scale));
  road(city,paths.rail,'#0a1616',10);
  road(city,paths.rail,'#6b7a76',3);
  road(city,paths.street,'#76847a',Math.max(6,1.3/scale));
  for (const route of [paths.avenue,paths.bridge]){
    road(city,route,'#0a1616',Math.max(20,3.8/scale));
    road(city,route,'#a5b4aa',Math.max(14,2.4/scale));
    road(city,route,'#425852',Math.max(8,1.2/scale));
  }
  city.restore();
  const narrow=width<550;
  if(scale>.12){
    text('Золотой мост',472,887,-1.55,narrow?11:13);
    text('Светланская ул.',1340,710,.16,12);
    text('Океанский просп.',-320,228,-.98,12);
  }
  text('бухта Золотой Рог',-383,1780,-.34,narrow?11:15,true);
  text('Амурский залив',-2870,220,-1.5,15,true);
}
function noun(n,one,few,many){
  if(n%100>=11 && n%100<=14) return many;
  if(n%10===1) return one;
  return n%10>=2 && n%10<=4 ? few : many;
}
function drawSearch(){
  fx.setTransform(dpr,0,0,dpr,0,0);
  fx.clearRect(0,0,width,height);
  const [x,y]=toScreen([center.x,center.y]);
  const r=radius*scale;
  const gradient=fx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,'#caff5d0e');
  gradient.addColorStop(.8,'#caff5d1e');
  gradient.addColorStop(1,'#caff5d38');
  fx.save();
  circle(fx,x,y,r,gradient,lime,1.8);
  fx.restore();
  const tiny=width<540;
  let cases=0,addresses=0;
  const pairsOnly=$('#pairs').checked;
  for(const record of records){
    if(pairsOnly && record.filter(([a,b])=>Math.hypot(a-center.x,b-center.y)<=radius).length!==2)continue;
    const hits=[];
    for(const [a,b] of record){
      const [u,v]=toScreen([a,b]);
      if(Math.hypot(a-center.x,b-center.y)<=radius){
        hits.push([u,v]);
      }else{
        circle(fx,u,v,tiny?3:4,'#e1ecea','#11211f',1.5);
      }
    }
    if(!hits.length) continue;
    cases++; addresses+=hits.length;
    if(hits.length>1){
      fx.save();fx.setLineDash([3,3]);fx.strokeStyle=lime;fx.lineWidth=1.5;
      fx.beginPath();hits.forEach(([u,v])=>fx.lineTo(u,v));fx.stroke();fx.restore();
    }
    for(const [u,v] of hits){
      circle(fx,u,v,tiny?7:10,'#caff5d39');
      circle(fx,u,v,tiny?4.5:6,lime,'#101c14',1.5);
    }
  }
  circle(fx,x,y,10,'#10231d','#f6f7ee',2);
  circle(fx,x,y,3,'#f6f7ee');
  $('#cases').textContent=cases;
  $('#caseLabel').textContent=noun(cases,'случай','случая','случаев');
  $('#addresses').textContent=addresses;
  $('#addressLabel').textContent=noun(addresses,'адрес','адреса','адресов');
}
function move(x,y) {
  center.x=origin.x+Math.max(-width*.46,Math.min(width*.46,x-width/2))/scale;
  center.y=origin.y+Math.max(-height*.40,Math.min(height*.40,y-height/2))/scale;
  drawSearch();
}
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function setZoom(next){
  zoom=clamp(next,-3,4);
  $('#plus').disabled=zoom===4;
  $('#minus').disabled=zoom===-3;
  const base=Math.min(width/1980,height/2110);
  const minimum=Math.max(width/8650,height/8650);
  scale=zoom>=0 ? Math.max(minimum,base)*Math.pow(1.48,zoom)
                : base*Math.pow(Math.max(minimum/base,.31),-zoom/3);
  const offsetX=width/(2*scale), offsetY=height/(2*scale);
  origin={
    x:clamp(center.x,-4850+offsetX,4850-offsetX),
    y:clamp(center.y+Math.min(190,offsetY*.16),-4850+offsetY,4850-offsetY)
  };
  drawMap();drawSearch();
}
function reset(){
  center={x:0,y:0};radius=500;
  $('#pairs').checked=false;
  $('input[value="500"]').checked=true;
  setZoom(0);
}
function resize(){
  dpr=Math.min(window.devicePixelRatio || 1,2.5);
  width=overlay.clientWidth;height=overlay.clientHeight;
  if(!width || !height) return;
  for(const canvas of [map,overlay]){
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  }
  setZoom(zoom);
}
function locate(event){
  const area=overlay.getBoundingClientRect();
  move(event.clientX-area.left,event.clientY-area.top);
}
overlay.addEventListener('pointerdown',event=>{
  if(!event.isPrimary || event.button!==0) return;
  overlay.setPointerCapture(event.pointerId);
  locate(event);
});
overlay.addEventListener('pointermove',event=>{
  if(overlay.hasPointerCapture(event.pointerId))locate(event);
});
overlay.addEventListener('keydown',event=>{
  const direction={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
  if(event.key==='Home') reset();
  else if(event.key==='+' || event.key==='=')setZoom(zoom+1);
  else if(event.key==='-')setZoom(zoom-1);
  else if(direction){
    const [x,y]=toScreen([center.x,center.y]);
    move(x+direction[0]*50*scale,y+direction[1]*50*scale);
  } else return;
  event.preventDefault();
});
$('fieldset').addEventListener('change',event=>{
  radius=Number(event.target.value);drawSearch();
});
$('#reset').addEventListener('click',reset);
$('#plus').onclick=()=>setZoom(zoom+1);
$('#minus').onclick=()=>setZoom(zoom-1);
let accumulated=0;
overlay.addEventListener('wheel',event=>{
  if(event.ctrlKey || !event.deltaY) return;
  event.preventDefault();
  accumulated+=event.deltaY*(event.deltaMode===1?20:1);
  if(Math.abs(accumulated)<75)return;
  setZoom(zoom-Math.sign(accumulated));
  accumulated=0;
},{passive:false});
let resizeFrame;
window.addEventListener('resize',()=>{
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(resize);
});
document.fonts.ready.then(resize);

$('#pairs').addEventListener('change',drawSearch);
const attribution=$('#attribution');
function showSources(show){
  $('#sources').hidden=!show;
  attribution.setAttribute('aria-expanded',String(show));
}
function collapseSources(){
  clearTimeout(collapseTimer);
  if(!$('#sources').contains(document.activeElement))showSources(false);
}
const collapseTimer=setTimeout(collapseSources,5000);
attribution.onclick=()=>{
  clearTimeout(collapseTimer);
  showSources($('#sources').hidden);
};
overlay.addEventListener('pointerdown',collapseSources);
overlay.addEventListener('wheel',collapseSources,{passive:true});
for(const button of [$('#plus'),$('#minus'),$('#reset')])button.addEventListener('click',collapseSources);
