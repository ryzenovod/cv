'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const pages = all('main section');
const pins = all('.pin');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const nativeTrain=CSS.supports('animation-timeline:scroll(root)');
const rail = $('#scroll-progress');
const train = $('.scroll-train');
const panorama = $('.panorama');
const atlas = $('.atlas');
const district = $('.district');
const night = $('.night');
const menu = $('.menu');
const scenes = all('.scene');
let frame, active = -1, flow;
let stops = [], model, travel, maxScroll, pinned;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

function setMenu(open) {
  $('header').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

const position={y:window.scrollY};
let journey;
function endJourney(){
  if(!journey)return;
  journey.kill();
  journey=null;
  requestDraw();
}
reduced.addEventListener('change',endJourney);
reduced.addEventListener('change',requestDraw);
window.addEventListener('wheel',endJourney,{passive:true});
window.addEventListener('touchmove',endJourney,{passive:true});
window.addEventListener('popstate',()=>{if(journey && location.hash!==journey.hash)endJourney()});

function markStation(index) {
  if (index===active) return;
  active=index;
  const id=pages[index].id;
  document.body.dataset.page=id;
  const inMap=index>=1 && index<=3;
  document.body.classList.toggle('on-map',inMap);
  if(!flow)atlas.inert=!inMap;
  for (const a of all('header a, .pin')) {
    if (a.hash==='#'+id) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  if(!flow)pages.forEach((page,i)=>{page.inert=i!==index});
}

function layer(node,opacity){
  node.style.visibility=opacity>0?'visible':'hidden';
  node.style.opacity=opacity;
}
function draw(){
  frame=null;
  if(journey)return;
  position.y=Math.max(0,Math.min(maxScroll,window.scrollY));
  render();
}
function render(){
  const y=position.y;
  const segment=stops.findIndex(v=>y<v);
  const k=segment===-1?pages.length-2:Math.max(0,segment-1);
  const p=k+clamp((y-stops[k])/(stops[k+1]-stops[k]));
  const index=Math.round(p);
  markStation(index);
  if(flow){
    if(!nativeTrain)driveTrain(y);
    return;
  }
  const enter=smooth(p);
  const leave=smooth(p-3);
  const moving=!reduced.matches;
  layer(panorama,1-smooth((p-.16)/.69));
  layer(atlas,smooth((p-.10)/.78)*(1-smooth(p-3)));
  layer(night,leave);
  atlas.style.setProperty('--labels',smooth((p-.46)/.34)*(1-smooth((p-3.1)/.4)));
  // Align the rise over the river with the first station, then follow the moving train.
  const pan=moving ? enter : 0;
  panorama.style.transform='translate3d(0,'+ (pan*18)+'%,0) scale('+(1+pan*.25)+')';
  const drift = moving ? (Math.min(3,Math.max(1,p))-2) : 0;
  const zoom = moving ? (1-enter)*.35 + leave*.16 + Math.abs(drift)*.021 : 0;
  district.style.transform='translate3d('+(-drift*1.1)+'%,'+((enter-1)*12+drift*1.6)+'%,0) scale('+(1+zoom)+')';
  // The head moves from the left edge to the right, with an unbroken train behind it.
  driveTrain(y);
  // Fixed scenes avoid counter-scrolling the foreground against Safari's native scrolling.
  for(const [i,scene] of scenes.entries()){
    const d=p-i;
    if(Math.abs(d)>.6){
      if(scene.style.visibility!=='hidden')layer(scene,0);
      continue;
    }
    const alpha=1-smooth((Math.abs(d)-.08)/.51);
    layer(scene,alpha);
    const shift=moving && pinned ? -d*(i===0?32:76) : 0;
    scene.style.transform='translate3d(0,'+shift+'px,0)';
  }
}

function driveTrain(y){
  train.style.transform='translate3d('+((clamp(y/maxScroll)-1)*travel).toFixed(2)+'px,0,0)';
}

function requestDraw() {
  if (!frame) frame=requestAnimationFrame(draw);
}

function measure(){
  endJourney();
  const normal=getComputedStyle(document.documentElement).getPropertyValue('--flow').trim()==='1';
  if(flow!==normal){
    flow=normal;
    active=-1;
    if(flow){atlas.inert=false;pages.forEach(page=>{page.inert=false})}
    for(const node of [...scenes,atlas,panorama,night,district,train]){
      node.removeAttribute('style');
    }
  }
  const scrollY=window.scrollY;
  stops=pages.map(node=>node.getBoundingClientRect().top+scrollY-(parseFloat(getComputedStyle(node).scrollMarginTop)||0));
  maxScroll=Math.max(1,document.documentElement.scrollHeight-innerHeight);
  const nose=parseFloat(getComputedStyle(rail).getPropertyValue('--nose'));
  travel=rail.clientWidth-nose;
  pinned=getComputedStyle(scenes[0]).position==='fixed';
  if(pinned || flow)stops[stops.length-1]=maxScroll;
  draw();
}
window.addEventListener('scroll',requestDraw,{passive:true});
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(measure,125)});
window.addEventListener('pageshow',measure);
document.fonts.ready.then(measure);
measure();

// Decode the smaller photographs ahead of their first display without blocking navigation.
if(flow){
  const pictures=[$('.sky img'),$('.city')];
  if(matchMedia('(max-aspect-ratio:4/5)').matches){
    const street=new Image();
    street.fetchPriority='low';
    street.src='assets/contact-mobile.webp';
    pictures.push(street);
  }
  for(const picture of pictures)picture.decode?.().catch(()=>{});
}
// Let normal anchors update the URL and the scroll offset. For deliberate
// station changes, paint each animation frame independently of scroll events.
function follow(index){
  if(flow || index<0 || reduced.matches || !pinned)return;
  const distance=Math.abs(stops[index]-position.y)/stops[1];
  if(distance<.01)return;
  endJourney();
  journey=gsap.to(position,{
    y:stops[index],duration:.60+Math.min(distance,4)*.105,ease:'power2.inOut',
    onUpdate:render,
    onComplete(){journey=null;requestDraw()}
  });
  journey.hash='#'+pages[index].id;
}
document.addEventListener('click',e=>{
  if(e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
  const link=e.target.closest('a[href^="#"]');
  if(link)follow(pages.findIndex(page=>'#'+page.id===link.hash));
});
// A station is a normal in-page target. Choosing the current station a
// second time opens its interactive exhibit instead of doing nothing.
for(const pin of pins){
  pin.addEventListener('click',e=>{
    if(pin.getAttribute('aria-current')){
      e.preventDefault();
      pages[active].querySelector('[data-open]').click();
    }
  });
}
document.addEventListener('keydown', e=>{
  if($('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const next=active+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0);
  if(next!==active && pages[next]){
    e.preventDefault();
    follow(next);
    pages[next].scrollIntoView();
  }
});

// A shared link can open a specific example. Switching tabs keeps the same history entry.
function setLocation(id){
  if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
}
const views=all('.views button');
function selectView(button){
  for(const view of views){
    const show=view===button;
    view.setAttribute('aria-pressed',String(show));
    document.getElementById(view.getAttribute('aria-controls')).hidden=!show;
  }
}
views.forEach(button=>button.onclick=()=>{
  selectView(button);
  setLocation('geo/'+button.getAttribute('aria-controls'));
});
const topics=all('.cases-nav button');
function selectCase(button,animate=true) {
  topics.forEach(item=>{
    const open=item===button;
    item.setAttribute('aria-pressed',String(open));
    const article=document.getElementById(item.getAttribute('aria-controls'));
    article.hidden=!open;
    if(!open)article.querySelectorAll('details').forEach(detail=>detail.open=false);
    if(open && animate && !reduced.matches){
      gsap.fromTo(article,{opacity:0,y:9},{opacity:1,y:0,duration:.32,overwrite:true});
      if(article.id==='reports') gsap.fromTo('.measure i',{scaleX:0},{scaleX:1,duration:.6,ease:'power2.out',overwrite:true});
    }
  });
}
topics.forEach(btn=>btn.onclick=()=>{
  selectCase(btn);
  setLocation('lis/'+btn.getAttribute('aria-controls'));
});

let returnFocus,openScroll;
for (const opener of all('[data-open]')){
  const dialog=document.getElementById(opener.dataset.open);
  opener.onclick=()=>{
    if(dialog.open) return;
    endJourney();
    // Finish any ongoing snap before opening a full-screen detail.
    const station=opener.closest('section');
    openScroll=flow?window.scrollY:stops[pages.indexOf(station)];
    if(!flow)window.scrollTo({top:openScroll,behavior:'instant'});
    returnFocus=opener;
    const tabs=dialog.id==='cases'?topics:dialog.id==='demo'?views:[];
    const tab=tabs.find(el=>location.hash==='#'+station.id+'/'+el.getAttribute('aria-controls'))||tabs[0];
    if(dialog.id==='cases') selectCase(tab,false);
    if(dialog.id==='demo'){
      selectView(tab);
      const iframe=dialog.querySelector('iframe');
      if(!iframe.hasAttribute('src')) iframe.src=iframe.dataset.src;
    }
    if(tab)setLocation(station.id+'/'+tab.getAttribute('aria-controls'));
    dialog.showModal();
    dialog.scrollTop=0;
    if(!reduced.matches){
      gsap.fromTo(dialog,{opacity:0},{opacity:1,duration:.3,overwrite:true});
      if(dialog.id==='cases')gsap.fromTo('.vial img',{y:46,rotation:10},{y:0,rotation:0,duration:1.15,ease:'power3.out',overwrite:true});
    }
  };
  dialog.addEventListener('close',()=>{
    if(dialog.id==='cases'){
      releaseModel();
      all('#cases details').forEach(el=>el.open=false);
    }
    if(dialog.id==='demo') selectView(views[0]);
    const station=opener.closest('section');
    window.scrollTo({top:flow?openScroll:stops[pages.indexOf(station)],behavior:'instant'});
    if(location.hash.startsWith('#'+station.id+'/'))setLocation(station.id);
    returnFocus?.focus({preventScroll:true});
  });
}

function openExample(){
  const [id,example]=location.hash.slice(1).split('/');
  const tabs=id==='lis'?topics:id==='geo'?views:[];
  if(!tabs.some(el=>el.getAttribute('aria-controls')===example))return;
  const station=document.getElementById(id);
  station.scrollIntoView({behavior:'instant'});
  draw();
  station.querySelector('[data-open]').click();
}
window.addEventListener('pageshow',openExample);

// Defer the full Three.js renderer until it is explicitly requested.
const rotate=$('.rotate');
const photo=$('.vial img');
function releaseModel(){
  model?.dispose();
  model=null;
  $('.vial canvas')?.remove();
  photo.hidden=false;
  rotate.querySelector('span').textContent='Вращать в 3D';
  rotate.setAttribute('aria-pressed','false');
}
function loadRenderer(){
  if(window.Specimen) return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='assets/specimen.js';
    script.onload=resolve;
    script.onerror=reject;
    document.head.appendChild(script);
  });
}
rotate.onclick=async()=>{
  if(model){releaseModel();return}
  rotate.disabled=true;
  rotate.querySelector('span').textContent='Загрузка…';
  try{
    await loadRenderer();
    if(!$('#cases').open)return;
    const canvas=document.createElement('canvas');
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Пробирка. Вращайте движением пальца, мышью или стрелками. Клавиша Home возвращает исходный ракурс.');
    $('.vial').appendChild(canvas);
    model=window.Specimen.createTube(canvas);
    photo.hidden=true;
    rotate.querySelector('span').textContent='Вернуть фото';
    rotate.setAttribute('aria-pressed','true');
    canvas.addEventListener('webglcontextlost',()=>releaseModel(),{once:true});
  }catch{
    releaseModel();
    rotate.querySelector('span').textContent='3D недоступно';
  }finally{rotate.disabled=false}
};
