'use strict';
const $ = id => document.getElementById(id);
const demo = typeof GetParentResourceName !== 'function' && location.protocol === 'file:';
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const read = (v, def, min, max) => Number.isFinite(v) ? clamp(v, min, max) : def;
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>';
document.querySelectorAll('[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon));
const modules = {
  radar: ['Carte','Map',{map:'Radar',street:'Rue',gps:'Guidage GPS',notifications:'Notifications',compass:'Boussole'}],
  vitals: ['Personnage','UserRound',{health:'Santé',alerts:'Alertes',armor:'Armure',hunger:'Faim',thirst:'Soif',oxygen:'Oxygène'}],
  vehicle: ['Véhicule','CarFront',{speed:'Compteur',gear:'Rapport',fuel:'Carburant',belt:'Ceinture',rpm:'Régime',cruise:'Régulateur',lights:'Phares',highBeams:'Feux de route',engine:'Moteur',telemetry:'Données spéciales',turns:'Clignotants',ticks:'Graduations',odometer:'Kilométrage',sign:'Limitation',brake:'Frein à main',door:'Portière',boot:'Coffre',battery:'Batterie',heat:'Température',limiter:'Limiteur',boost:'Turbo'}],
  info: ['Voix','AudioLines',{logo:'Logo',voice:'Microphone',dome:'Dôme vocal',clock:'Heure',seconds:'Secondes',voiceRange:'Portée',voiceMeters:'Mètres',wave:'Onde vocale',voiceMotion:'Animations',radio:'Radio',receive:'Réception',speaker:'Indicatifs autorisés',telephone:'Appels',voiceAlerts:'Alertes vocales'}],
  commands:['Barre de commandes','ChevronRight',{cmdSuggest:'Suggestions',cmdMotion:'Animations'}]
};
const keys = Object.keys(modules);
const live = {kind:'car',route:0,limit:0,paused:true,safe:1,health:-1,armor:0,hunger:-1,thirst:-1,oxygen:-1,
  vehicle:false,speed:0,fuel:0,gear:'N',rpm:0,canBelt:true,street:'',time:'',range:2};
let data = live;
let config = {unit:'km/h',critical:10,warning:20,smartNeeds:40,recovery:4000,tint:.09};
let prefs, initial, editing = false, selected = 'radar', lastRadar, radarFrame, drag;
let sendingRadar = false, radarDirty = false, retryRadar;
const positions = {};
function parse(raw, nested=false) {
  let obj;
  try { obj = JSON.parse(raw); } catch { obj = null; }
  const p = {unit:['km/h','mph'].includes(obj?.unit) ? obj.unit : config.unit,
    smart:obj?.smart !== false, dynamic:obj?.dynamic !== false, minimal:obj?.minimal === true, cinema:obj?.cinema === true, modules:{}, flags:{}};
  p.commandWidth=read(obj?.commandWidth,320,240,520);
  const med=obj?.medical||{};
  p.medical={blur:read(med.blur,75,0,100),volume:read(med.volume,45,0,100),
    size:read(med.size,100,85,110),glass:read(med.glass,80,40,100),location:med.location!==false};
  const c=obj?.comms||{};
  p.comms={voiceMode:['mini','full'].includes(c.voiceMode)?c.voiceMode:'dynamic',
    voiceColor:/^#[0-9a-f]{6}$/i.test(c.voiceColor)?c.voiceColor:'#8ddeff',
    clockSource:c.clockSource==='local'?'local':'rp',clockFormat:c.clockFormat==='12'?'12':'24',
    voiceDelay:read(c.voiceDelay,400,0,1200),voiceLight:read(c.voiceLight,75,0,100)};
  const q=obj?.dial||{};
  p.dial={variantDial:['minimal','sport'].includes(q.variantDial)?q.variantDial:'standard',
    dialColor:/^#[0-9a-f]{6}$/i.test(q.dialColor)?q.dialColor:'#a9d9f5',
    dialWidth:read(q.dialWidth,4,3,5),shine:read(q.shine,76,0,100),motion:read(q.motion,85,0,100),
    tolerance:[0,3,5,10].includes(q.tolerance)?q.tolerance:3,park:q.park!==false,beltSound:q.beltSound===true};
  p.preset = ['immersive','full'].includes(obj?.preset)?obj.preset:'balanced';
  for(const key of ['reduce','contrast','performance'])p[key]=obj?.[key]===true;
  p.snap=obj?.snap!==false;
  p.avoid=obj?.avoid!==false;
  p.font=read(obj?.font,100,90,120);
  p.duration=read(obj?.duration,3.5,2,8);
  for (const id of keys) {
    const m = obj?.modules?.[id];
    p.modules[id] = {x:read(m?.x,null,0,1),y:read(m?.y,null,0,1),
      locked:m?.locked === true, scale:read(m?.scale,100,60,150),alpha:read(m?.alpha,100,20,100)};
    for (const flag of Object.keys(modules[id][2])) p.flags[flag] = ['seconds','speaker'].includes(flag)?obj?.flags?.[flag]===true:obj?.flags?.[flag]!==false;
  }
  if (!nested) {
    p.active = [0,1,2].includes(obj?.active) ? obj.active : 0;
    p.streamer=obj?.streamer===true;
    p.rules={};
    for(const key of Object.keys(ruleNames))if([0,1,2].includes(obj?.rules?.[key]))p.rules[key]=obj.rules[key];
    p.slots = {};
    for(let i=0;i<3;i++) if(i!==p.active && obj?.slots?.[i]) p.slots[i]=parse(JSON.stringify(obj.slots[i]),true);
  }
  return p;
}
async function post(name, payload={}) {
  if (demo) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),3000);
  try {
    const r = await fetch('https://' + GetParentResourceName() + '/' + name, {
      method:'POST', headers:{'Content-Type':'application/json; charset=UTF-8'},
      body:JSON.stringify(payload), signal:controller.signal
    });
    if (!r.ok) throw Error(name);
    if(name==='commandsSubmit')return r.json();
  } finally { clearTimeout(timer); }
}
const ruleNames={foot:'À pied',car:'Voiture',moto:'Moto',bike:'Vélo',boat:'Bateau',plane:'Avion',heli:'Hélicoptère',wide:'Ultralarge ≥ 2∶1',hd:'Moins de 1440p',qhd:'1440p à 2159p',uhd:'2160p et plus'};
let manual;
function switchSlot(index){
  if(index===prefs.active)return;
  prefs.slots[prefs.active]=slot();
  const next=prefs.slots[index]||parse('',true);
  delete prefs.slots[index];
  prefs={...next,active:index,slots:prefs.slots,rules:prefs.rules,streamer:prefs.streamer};
}
function matchProfile(){
  if(editing)return;
  const screen=innerWidth/innerHeight>=2?'wide':innerHeight>=2160?'uhd':innerHeight>=1440?'qhd':'hd';
  switchSlot(prefs.rules[live.vehicle?live.kind:'foot']??prefs.rules[screen]??manual??prefs.active);
}
const lowMotion=()=>reducedMotion.matches || prefs?.reduce || prefs?.performance;
const immersive=()=>prefs.preset==='immersive' && !focusing() && (!editing || $('scene').value);
const isOff = () => data.photo || data.paused || data.covered || (!editing && prefs.cinema);
const focusing = () => !editing && !data.phone && data.focus && !isOff();
const minimal = () => !editing && !focusing() && prefs.minimal;
const smart = () => prefs.smart && (!editing || $('scene').value) && !focusing();
function showFlag(key){
  if((prefs.streamer || config.pendingProfile) && ['map','street','gps','notifications','compass'].includes(key))return false;
  if(immersive() && (key==='clock'||(key==='compass' && !(data.route>0))))return false;
  return prefs.flags[key];
}
function text(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}
const glyphs = {health:'Heart',armor:'ShieldHalf',hunger:'Utensils',thirst:'Droplet',oxygen:'Waves'};
const gauges = {};
// Un seul tracé par valeur. Un changement de niveau modifie la longueur visible.
function ring(container, id, dial=false) {
  const shape=(dial || id==='fuel') ? '<path d="M22 83 A43 43 0 1 1 78 83"' : '<circle cx="50" cy="50" r="39" transform="rotate(-90 50 50)"';
  const ticks=dial ? Array.from({length:13},(_,i)=>
    '<path transform="rotate('+((i-6)*23.25)+' 50 50)" d="M50 12v'+(i%3===0?3.5:1.6)+'"/>').join('') : '';
  const paint=id+'Light';
  container.insertAdjacentHTML('beforeend', '<svg aria-hidden="true" class="ring" viewBox="0 0 100 100">'+
    '<defs><linearGradient id="'+paint+'" x1="0" y1="1" x2="1" y2="0">'+
    '<stop stop-color="#83b9eb"/><stop offset=".58" stop-color="#bee4ff"/><stop offset="1" stop-color="#f2f8ff"/>'+
    '</linearGradient></defs><g class="ticks">'+ticks+'</g>'+
    shape+' class="railBg"/>'+shape+' class="arc" id="'+id+'" stroke="url(#'+paint+')" pathLength="100"/></svg>');
  if(dial){
    const svg=container.querySelector('svg');
    svg.insertAdjacentHTML('beforeend','<path class="redline" d="M84 76 A43 43 0 0 1 78 83"/><g class="extras">'+
      Array.from({length:12},(_,i)=>'<path transform="rotate('+((i-5.5)*23.25)+' 50 50)" d="M50 12v1.5"/>').join('')+'</g>');
  }
  return $(id);
}
ring(document.querySelector('.rpm'),'rpm',true);
ring($('tank'),'fuel');
for(const [name,glyph] of Object.entries(glyphs)){
  const paired=name==='hunger'||name==='thirst';
  const row=paired?document.createElement('div'):$(name);
  if(paired){
    row.className='row';
    row.id=name;
    $('needs').append(row);
  }
  const face=document.createElement('div');
  face.className='glass';
  const mark=document.createElement('i');
  mark.innerHTML=icon(glyph);
  face.append(mark);
  row.append(face);
  gauges[name]={mark,fill:ring(face,name+'Arc')};
}
function level(fill, value, warning=true, mark) {
  const v = clamp(value,0,100);
  const mode=warning?(fill.id==='fuel' && autoDial()?'tank':'gauge'):'rpm';
  if(fill.dataset.level===String(v) && fill.dataset.mode===mode)return;
  fill.dataset.mode=mode;
  fill.dataset.level=v;
  fill.style.strokeDashoffset=100-v;
  const danger = warning && v <= config.critical;
  const low = danger || (warning && v <= config.warning);
  fill.classList.toggle('warn',low);
  const heat = clamp((config.warning-v)/Math.max(1,config.warning-config.critical),0,1);
  const color = low ? 'rgb(255,'+Math.round(191-54*heat)+','+Math.round(131+heat)+')' : '';
  fill.style.stroke = color;
  if (mark) mark.style.color = color;
}
// Seule une remontée réelle au-dessus du seuil déclenche le délai.
const recovery = new Map();
function contextualGauge(key, value) {
  return key === 'health' ? value < 100 : value <= config.smartNeeds;
}
function trackRecovery(values) {
  for (const key of ['health','hunger','thirst']) {
    if (!(key in values)) continue;
    const value = values[key];
    if (value < 0 || contextualGauge(key,value)) {
      clearTimeout(recovery.get(key));
      recovery.delete(key);
    } else if (live[key]>=0 && contextualGauge(key,live[key]) && !live.paused && config.recovery>0) {
      clearTimeout(recovery.get(key));
      recovery.set(key,setTimeout(()=>{
        recovery.delete(key);
        if (prefs && data===live) vitals();
      },config.recovery));
    }
  }
}
function vitals() {
  const shown = {};
  for (const [k,{mark,fill}] of Object.entries(gauges)) {
    const v = data[k];
    const contextual = k === 'oxygen';
    const autoHide = (k==='armor' && v<=0) || (smart() && !contextual && k!=='armor' &&
      !contextualGauge(k,v) && !(data===live && recovery.has(k)));
    const priority = data.combat && (k==='health'||(k==='armor' && v>0));
    const quiet = smart() && data.combat && ['hunger','thirst'].includes(k) && v>config.critical;
    shown[k] = !quiet && (priority || !autoHide) && showFlag(k) && v >= 0 &&
      (priority || !minimal() || k === 'health' || contextual || (k !== 'armor' && v <= config.critical));
    $(k).classList.toggle('gone',!shown[k]);
    if (shown[k]) level(fill, v, true,mark);
  }
  $('needs').classList.toggle('gone', !(shown.hunger || shown.thirst));
  $('vitals').classList.toggle('out', !editing && !Object.values(shown).some(Boolean));
}
// Le filtrage est visuel uniquement. Les seuils utilisent la vitesse brute.
let filteredSpeed, settleSpeed;
function sampleSpeed(values) {
  if (!('speed' in values || 'vehicle' in values || 'kind' in values)) return;
  clearTimeout(settleSpeed);
  settleSpeed=null;
  const target = values.speed ?? live.speed;
  if (!live.vehicle || values.vehicle===false || 'kind' in values || target<2 ||
      !Number.isFinite(filteredSpeed) || Math.abs(target-filteredSpeed)>9 || lowMotion()) {
    filteredSpeed=target;
    return;
  }
  filteredSpeed += (target-filteredSpeed)*.68;
  settleSpeed=setTimeout(()=>{
    settleSpeed=null;
    filteredSpeed=live.speed;
    if (prefs && data===live && live.vehicle) speed();
  },115);
}
function speed() {
  const value = data===live ? filteredSpeed ?? data.speed : data.speed;
  const converted=value*(data.vehicle && data.kind==='boat' ? 1/1.852 : prefs.unit==='mph' ? .621371 : 1);
  // Évite le va-et-vient entre deux entiers à vitesse stabilisée.
  const current=Number($('number').textContent);
  if(data===live && settleSpeed && filteredSpeed!==data.speed && current>0 &&
      Math.abs(converted-current)<.65 && !lowMotion())return;
  const s=String(Math.round(converted)).padStart(3,'0');
  const el = $('number'), previous = el.textContent;
  if (previous === s) return;
  if (el.children.length !== s.length) el.replaceChildren(...Array.from(s,()=>document.createElement('span')));
  Array.from(el.children).forEach((digit,i)=>{
    digit.classList.toggle('dim', i<2 && Number(s.slice(0,i+1))===0);
    if (digit.textContent === s[i]) return;
    digit.textContent = s[i];
  });
}
const autoDial=()=>['car','moto'].includes(data.kind);
const compactDial=()=>minimal() || !!immersive() || prefs.dial.variantDial==='minimal';
const canMove=()=>!lowMotion() && prefs.dial.motion>0 && !isOff() && !data.phone && data.vehicle && showFlag('speed');
const lamps=['engine','heat','brake','battery','door','boot','lights','cruise','limiter','boost'];
const dial=$('vehicle'), rpmFace=$('rpm').parentElement;
let previousRoad=false, previousRun=false, beltAlert=false, lastBeep=-Infinity;
function animateDial(el,id,frames,duration){
  el.getAnimations().filter(a=>a.id===id).forEach(a=>a.cancel());
  if(canMove())el.animate(frames,{id,duration,easing:'ease-out'});
}
function configureDial(){
  const p=prefs.dial;
  dial.dataset.style=p.variantDial;
  dial.classList.toggle('still',!p.motion || lowMotion());
  dial.classList.toggle('noTicks',!showFlag('ticks'));
  $('hud').style.setProperty('--ice',p.dialColor);
  $('hud').style.setProperty('--rim',p.shine/100);
  $('hud').style.setProperty('--movement',p.motion/100);
  $('hud').style.setProperty('--weight',p.dialWidth/1.35);
  if(!canMove())dial.getAnimations({subtree:true}).filter(a=>['shift','sign','start'].includes(a.id)).forEach(a=>a.cancel());
}
function beltVisibility(){
  const eligible=data.vehicle && data.kind==='car' && showFlag('belt') && data.canBelt && !data.belt;
  const on=eligible && (!compactDial() || data.speed>=5);
  $('belt').hidden=!eligible && (!data.vehicle || !data.canBelt || data.kind!=='car');
  $('belt').classList.toggle('lit',!!on);
  const alert=!!on && data.speed>=5 && showFlag('alerts');
  $('belt').classList.toggle('pulse',alert);
  if(alert && !beltAlert && prefs.dial.beltSound && !editing && !isOff() && !data.phone && showFlag('speed') && performance.now()-lastBeep>10000){
    lastBeep=performance.now();
    if(!demo)post('beltTone').catch(()=>{});
    else if(window.AudioContext){
      const ctx=new AudioContext(),o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=740;g.gain.value=.045;g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.22);
      o.connect(g).connect(ctx.destination);o.onended=()=>ctx.close();o.start();o.stop(ctx.currentTime+.24);
    }
  }
  beltAlert=alert;
}
function drawRpm(){
  if(data.kind==='bike')return;
  const road=autoDial(), electric=road && data.electric;
  const v=electric?data.power:data.rpm;
  rpmFace.style.visibility=showFlag('rpm') && !(road && compactDial()) && (!electric || v>=0)?'':'hidden';
  level($('rpm'),v>=0?v:0,false);
  const t=clamp((v-75)/15,0,1);
  $('rpm').style.stroke=road && !electric && t>0 ? (v>90?'var(--red)':'color-mix(in srgb,var(--ice),var(--amber) '+Math.round(t*100)+'%)'):'';
  $('shiftUp').hidden=!(road && !electric && !compactDial() && prefs.dial.variantDial==='sport' && showFlag('rpm') && v>=90 && Number(data.gear)>0 && (!data.topGear || Number(data.gear)<data.topGear));
}
function roadLamps(){
  const sport=prefs.dial.variantDial==='sport', compact=compactDial();
  const states={engine:data.engine && (data.condition==null || data.condition<40),heat:data.temperature>=110 || (sport && data.temperature>0),
    battery:data.batteryLow,brake:data.handbrake,door:data.door,boot:data.boot,lights:data.lights,cruise:data.cruise,limiter:data.limiter,boost:sport && data.turbo>0};
  if(data.lights===2 && !showFlag('highBeams'))states.lights=false;
  const active=lamps.filter(k=>states[k] && showFlag(k) && (!compact || ['engine','battery','door','boot','brake'].includes(k) || (k==='heat' && data.temperature>=110)));
  if(data.temperature<110 && active.includes('heat'))active.push(...active.splice(active.indexOf('heat'),1));
  lamps.forEach(k=>{
    const i=active.indexOf(k), el=$(k);
    el.hidden=i<0 || i>=3;
    if(!el.hidden)el.dataset.slot=i;
  });
  $('heat').classList.toggle('hot',data.temperature>=110);
  $('heat').dataset.value=sport?Math.round(data.temperature)+'°':'';
  if(states.boost)text('boost',Math.round(data.turbo)+'%');
  $('turns').classList.toggle('synced',data.phase!=null && data.phase>=0);
  $('turns').classList.toggle('dark',data.phase===0);
  $('turns').hidden=compact || !showFlag('turns');
  $('leftTurn').classList.toggle('on',!!(data.indicators&1));
  $('rightTurn').classList.toggle('on',!!(data.indicators&2));
  $('odometer').hidden=compact || !showFlag('odometer') || !(data.km>=0);
  if(!$('odometer').hidden)text('distance',Math.floor(data.km).toLocaleString('fr-FR')+' km');
}
function vehicle(){
  if(!data.vehicle){
    dial.classList.add('out');
    previousRun=previousRoad=beltAlert=false;
    return;
  }
  const road=autoDial(), small=minimal() || !!immersive(), compact=road && compactDial();
  dial.classList.toggle('road',road);
  dial.classList.toggle('motorcycle',road && data.kind==='moto');
  dial.classList.toggle('compact',compact);
  dial.classList.toggle('electric',!!(road && data.electric));
  dial.classList.toggle('resting',!!(smart() && (!road || prefs.dial.park) && data.stopped && data.speed<1 && !small && data.fuel>config.warning && !data.engine));
  dial.classList.toggle('out', !data.vehicle || !showFlag('speed'));
  dial.classList.toggle('small',small && !road);
  text('unit',data.vehicle && data.kind==='boat'?'kn':prefs.unit);
  const gear=$('gear'), n=Number(data.gear);
  const label=road && n>0 ? (data.manual?'M':'D')+n : String(data.gear);
  if(gear.textContent!==label){
    const old=Number(gear.textContent.replace(/^[DM]/,''));
    text('gear',label);
    if(road && previousRoad && showFlag('gear')){
      const y=(n>old?1:-1)*prefs.dial.motion*.045;
      animateDial(gear,'shift',[{translate:'0 '+y+'px',opacity:.58},{translate:'0 0',opacity:1}],145);
    }
  }
  gear.hidden=!showFlag('gear');
  $('tank').hidden=!showFlag('fuel') || (!road && small) || data.fuel<0;
  $('percent').hidden=!road;
  const battery=!!(road && data.electric);
  $('charge').toggleAttribute('hidden',!battery);
  $('tank').querySelector('i').hidden=battery;
  text('percent',Math.round(data.fuel)+'%');
  beltVisibility();
  $('lights').classList.toggle('high',data.lights===2);
  if(road)roadLamps();
  else{
    for(const id of ['turns','odometer',...lamps])$(id).hidden=true;
    for(const id of ['engine','lights','cruise'])$(id).hidden=!showFlag(id)||!data[id];
  }
  level($('fuel'),data.fuel,true,$('tank'));
  if(road){
    const color=data.fuel<10?'var(--red)':data.fuel<=20?'var(--amber)':'';
    $('fuel').style.stroke=color;$('tank').style.color=color;
  }
  drawRpm();
  special();speed();warnings();
  if(data.vehicle && road && (!previousRoad || (!previousRun && data.running)) && !data.electric && !compact && showFlag('rpm')){
    const start=data.running && !previousRun && data.speed<1;
    const arc=$('rpm');
    const frames=[{strokeDashoffset:'100',opacity:.4}];
    if(start)frames.push({strokeDashoffset:String(100-prefs.dial.motion*.88),offset:.48});
    frames.push({strokeDashoffset:arc.style.strokeDashoffset,opacity:1});
    animateDial(arc,'start',frames,start?340:200);
  }
  previousRoad=road;previousRun=data.running;
}
const vKeys=['time','rpSeconds','date','range','meters','talking','muted','muteKnown','lost','tx','channel','rx','speaker','call','contact','callMuted','elapsed','voiceHeld','playerId','online','capacity','ping'];
const sheet=$('voiceSheet'), capsule=$('capsule'), voice=$('voice');
const cells=['Identifiant','Connectés','Ping','Heure RP','Date RP','Portée','Radio','Microphone'].map(title=>{
  const cell=document.createElement('div'), label=document.createElement('small'), value=document.createElement('strong');
  label.textContent=title;cell.append(label,value);sheet.append(cell);return value;
});
let rangeTimer,noticeTimer,holdTimer,tickTimer,tickDelay,rangeOpen=false,voiceNotice='',hold=false,secondsSent=false,callEpoch=0;
const privateVoice=()=>prefs.streamer || config.pendingProfile;
const metres=v=>v>0?v.toLocaleString('fr-FR',{maximumFractionDigits:1})+' m':'';
const pad=n=>String(n).padStart(2,'0');
function voiceEvent(change){
  const rangeChanged=('meters' in change && change.meters!==live.meters && live.meters!=null) ||
    ('range' in change && change.range!==live.range && live.meters!=null);
  if('talking' in change && change.talking!==live.talking){
    clearTimeout(holdTimer);
    hold=!!(live.talking && !change.talking && voice.dataset.state==='speech' && prefs?.comms.voiceDelay);
    if(hold){

      holdTimer=setTimeout(()=>{hold=false;info()},prefs.comms.voiceDelay);
    }
  }
  if(change.call==='active' && live.call!=='active' || 'elapsed' in change){
    callEpoch=Date.now()-Math.max(0,Number(change.elapsed)||0)*1000;
  }
  if(change.call==='ended'||change.call==='')callEpoch=0;
  let msg='';
  if('muted' in change && change.muted!==live.muted && (change.muted || live.muted))msg=change.muted?'Micro coupé':'Micro activé';
  if('lost' in change && change.lost!==live.lost && (change.lost || live.lost))msg=change.lost?'Vocal déconnecté':'Vocal reconnecté';
  if(msg){
    clearTimeout(noticeTimer);voiceNotice=msg;
    noticeTimer=setTimeout(()=>{voiceNotice='';info()},2200);
  }
  if(rangeChanged){
    clearTimeout(rangeTimer);rangeOpen=(change.meters??live.meters)>0 && !(change.phone??live.phone);
    if(rangeOpen)rangeTimer=setTimeout(()=>{rangeOpen=false;info()},3000);
  }
}
function clockLabel(t,c){
  const now=new Date(), local=c.clockSource==='local';
  if(!local && !t.time)return '--:--';
  let [h,m]=local?[now.getHours(),now.getMinutes()]:t.time.split(':').map(Number);
  const suffix=c.clockFormat==='12'?(h<12?' AM':' PM'):'';
  const sec=local?now.getSeconds():t.rpSeconds;
  return pad(suffix?h%12||12:h)+':'+pad(m)+(showFlag('seconds') && sec>=0?':'+pad(sec):'')+suffix;
}
function info(){
  if(!prefs)return;
  const c=prefs.comms,t=live, el=$('info'), off=isOff() || document.hidden;
  const enabled=showFlag('voice'), reduced=lowMotion() || !showFlag('voiceMotion');
  const mini=c.voiceMode==='mini'||minimal(), full=c.voiceMode==='full' && !mini;
  const radio=showFlag('radio') && !privateVoice(), alerts=showFlag('voiceAlerts');
  const freq=radio && t.channel>0 ? Number(t.channel).toString()+' MHz':'';
  const distance=!t.phone && showFlag('voiceMeters') && showFlag('voiceRange')?metres(t.meters):'';
  const call=showFlag('telephone') && ['incoming','active','waiting'].includes(t.call);
  const detail=enabled && !privateVoice() && t.voiceHeld && !off && (!editing || demo) && !t.phone && !focusing();
  const clock=$('clock');
  clock.hidden=!showFlag('clock')||minimal();
  const seconds=!off && !clock.hidden && c.clockSource==='rp' && showFlag('seconds');
  if(!demo && seconds!==secondsSent){
    secondsSent=seconds;
    post('clockSeconds',{enabled:seconds}).catch(()=>{secondsSent=undefined});
  }
  const cw=67+(showFlag('seconds')?23:0)+(c.clockFormat==='12'?30:0);
  $('hud').style.setProperty('--infoWidth',Math.max(280,cw+213)+'px');
  clock.style.width=cw+'px';
  text('clock',clockLabel(t,c));
  $('logo').hidden=!showFlag('logo') || minimal();
  voice.hidden=!enabled;
  capsule.hidden=voice.hidden && clock.hidden;
  el.classList.toggle('out',capsule.hidden && $('logo').hidden);
  el.classList.toggle('still',reduced || off);
  $('hud').style.setProperty('--voice-active',c.voiceColor);
  $('hud').style.setProperty('--light',String(c.voiceLight/140));
  if(off || !enabled || t.phone){clearTimeout(rangeTimer);rangeOpen=false;hold=false;clearTimeout(holdTimer)}
  const speaking=t.talking || hold;
  const state=t.lost?'lost':radio && t.tx?'tx':t.muted?'mute':call?'call':
    rangeOpen && showFlag('voiceRange')?'range':radio && showFlag('receive') && t.rx>0?'rx':
    speaking?'speech':full && freq?'channel':'idle';
  let label='',value='',width=77, dots=false,wave=false,glyph='micGlyph';
  if(state==='lost'||state==='mute'){
    if(state==='lost')glyph='lostGlyph';
    if(alerts && voiceNotice===(t.lost?'Vocal déconnecté':'Micro coupé'))label=voiceNotice;
    width=label?162:52;
  }else if(['tx','rx','channel'].includes(state)){
    glyph='radioGlyph';width=145;
    if(state==='rx'){
      const name=showFlag('speaker') && t.speaker?t.speaker:'RX';
      label=name+(t.rx>1?' +'+(t.rx-1):'');value=freq;width=163;
    }else{label=freq||'Radio';if(state==='channel' && distance){value=distance;width=163}}
  }else if(state==='call'){
    glyph='callGlyph';width=158;
    label=t.callMuted?'Muet':t.call==='incoming'?'Appel entrant':t.call==='waiting'?'En attente':(!privateVoice() && t.contact)||'Appel';
    if(t.call==='active'){
      const n=Math.max(0,Math.floor((Date.now()-callEpoch)/1000));
      value=pad(Math.floor(n/60))+':'+pad(n%60);
    }
  }else if(state==='range'){
    const name=['','Chuchoter','Normal','Crier'][t.range]||'Portée';
    value=name+(distance?' · '+distance:'');width=163;dots=true;
  }else if(state==='speech'){
    wave=showFlag('wave');value=distance;width=wave?(value?135:96):(value?95:52);
  }else if(alerts && (voiceNotice==='Micro activé'||voiceNotice==='Vocal reconnecté')){
    label=voiceNotice;width=160;
  }else{
    dots=showFlag('voiceRange');value=full?distance:'';width=value?119:dots?77:52;
  }
  if(mini){width=52;dots=wave=false;label=value=''}
  const previous=voice.dataset.state;
  if(state!=='speech' && hold){clearTimeout(holdTimer);hold=false}
  const moving=!off && !reduced && enabled;
  voice.dataset.state=state;
  voice.dataset.range=t.range||0;
  voice.classList.toggle('talking',state==='speech' && !!t.talking && !off && enabled);
  voice.classList.toggle('callMuted',state==='call' && !!t.callMuted);
  voice.classList.toggle('expanded',width>77);
  voice.style.setProperty('--open',width+'px');
  voice.style.width=width<=77?width+'px':'';
  for(const id of ['micGlyph','radioGlyph','lostGlyph','callGlyph'])$(id).toggleAttribute('hidden',id!==glyph);
  $('voiceDots').hidden=!dots;
  $('speechWave').hidden=!wave;
  text('voiceLabel',label);text('voiceDistance',value);
  $('voiceDistance').classList.toggle('visible',!!value);
  if(previous!==state || !moving){
    capsule.getAnimations().filter(a=>a.id==='voiceGlint').forEach(a=>a.cancel());
    if(previous && previous!==state && moving){
      capsule.animate([{filter:'brightness(1)'},{filter:'brightness(1.09)'},{filter:'brightness(1)'}],{id:'voiceGlint',duration:220});
    }
    for(const node of [voice.querySelector('.voiceGlyph'),$('voiceLabel'),$('voiceDistance'),$('voiceDots'),$('speechWave')]){
      node.getAnimations().filter(a=>a.id==='voiceFade').forEach(a=>a.cancel());
      if(previous && previous!==state && moving && !node.hidden)node.animate([{opacity:.3,transform:'translateX(4px)'},{opacity:1,transform:'none'}],{id:'voiceFade',duration:160,easing:'ease-out'});
    }
  }
  sheet.classList.toggle('open',!!detail);
  sheet.setAttribute('aria-hidden',String(!detail));
  const fields=detail?[t.playerId,t.online!=null?t.online+(t.capacity>0?' / '+t.capacity:''):'',t.ping>=0?t.ping+' ms':'',t.time,t.date,distance,freq,t.lost?'Déconnecté':t.muted?'Coupé':t.talking?'En parole':t.muteKnown?'Activé':'Au repos']:[];
  cells.forEach((cell,i)=>{
    const str=String(fields[i]??'');
    cell.parentNode.hidden=!str;
    if(cell.textContent!==str)cell.textContent=str;
  });
  const needTick=!off && ((!clock.hidden && (c.clockSource==='local'||demo && seconds)) || (enabled && !mini && state==='call' && t.call==='active'));
  if(!needTick){clearTimeout(tickTimer);tickTimer=null}
  else {
    const delay=c.clockSource==='local' && !showFlag('seconds') && state!=='call'?60000:1000;
    if(tickTimer && tickDelay===delay)return;
    clearTimeout(tickTimer);tickDelay=delay;
    tickTimer=setTimeout(()=>{tickTimer=null;if(demo && seconds){
        t.rpSeconds=(t.rpSeconds+1)%60;
        if(!t.rpSeconds){const [h,m]=t.time.split(':').map(Number);t.time=pad((h+(m===59?1:0))%24)+':'+pad((m+1)%60)}
      }info()},delay-Date.now()%delay);
  }
}
document.addEventListener('visibilitychange',info);
const cardinals=['N','NE','E','SE','S','SO','O','NO'];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let displayedBearing, targetBearing, compassFrame, lastTick;
// Une marge de chaque côté permet de traverser le nord sans saut de graduation.
for(let angle=-90;angle<=450;angle+=15){
  const tick=document.createElement(angle%45===0?'span':'i');
  tick.style.left=angle+'px';
  if(angle%45===0){
    tick.textContent=cardinals[((angle+360)%360)/45];
    if(angle%90===0)tick.className=angle%360===0?'main north':'main';
  }
  $('ribbon').append(tick);
}
function turnCompass(now){
  const delta=(targetBearing-displayedBearing+540)%360-180;
  const fraction=Math.min(1,(now-lastTick)/150);
  lastTick=now;
  const done=Math.abs(delta)<.15 || lowMotion() || fraction>=1;
  displayedBearing=done?targetBearing:(displayedBearing+delta*(1-(1-fraction)**3)+360)%360;
  $('ribbon').style.transform='translate3d('+(-displayedBearing)+'px,0,0)';
  compassFrame=done?null:requestAnimationFrame(turnCompass);
}
function compass(){
  const el=$('compass');
  el.hidden=!showFlag('compass') || !showFlag('map') || isOff() || data.bigmap || !Number.isFinite(data.bearing);
  if(el.hidden){
    cancelAnimationFrame(compassFrame);
    compassFrame=displayedBearing=null;
    return;
  }
  $('degrees').hidden=!focusing();
  const next=(Math.round(data.bearing)%360+360)%360;
  if(next===targetBearing && displayedBearing!=null)return;
  targetBearing=next;
  const label=String(next).padStart(3,'0')+'°';
  text('degrees',label);
  el.setAttribute('aria-label','Cap '+cardinals[Math.round(next/45)%8]+' '+label);
  if(displayedBearing==null)displayedBearing=next;
  if(!compassFrame){
    lastTick=performance.now();
    compassFrame=requestAnimationFrame(turnCompass);
  }
}
function radar() {
  compass();
  guidance();
  $('radar').classList.toggle('stock',!!data.stockRadar);
  if(!showFlag('notifications'))for(const k of notices.keys())removeNotice(k);
  $('map').style.visibility = showFlag('map') && !data.bigmap ? '' : 'hidden';
  $('street').hidden = !showFlag('street') || minimal() || !data.street || data.bigmap;
  $('street').lastElementChild.textContent = showFlag('street') ? data.street || '' : '';
}
function syncRadar() {
  if (demo || radarFrame) return;
  if (sendingRadar) { radarDirty = true; return; }
  clearTimeout(retryRadar);
  radarFrame = requestAnimationFrame(async () => {
    radarFrame = null;
    if (!innerWidth || !innerHeight) return;
    const rect = $('map').getBoundingClientRect();
    const args = {moving:editing && drag?.id==='radar',x:rect.left/innerWidth,bottom:rect.bottom/innerHeight,w:rect.width/innerWidth,
      h:rect.height/innerHeight,show:showFlag('map') && (editing || !prefs.cinema),compass:showFlag('compass'),performance:prefs.performance,reduce:!!lowMotion(),dome:showFlag('dome'),gps:showFlag('gps'),cinema:!editing && prefs.cinema,screen:data.screen,safe:data.safe};
    const hash = JSON.stringify(args);
    if (hash === lastRadar) return;
    sendingRadar = true;
    try {
      await post('radar',args);
      lastRadar = hash;
    } catch {
      lastRadar = null;
      retryRadar = setTimeout(syncRadar,300);
    } finally {
      sendingRadar = false;
      if (radarDirty) { radarDirty = false; syncRadar(); }
    }
  });
}
let radarSide = 225, radarTarget, radarAnimation;
function adaptRadar(){
  const target = !data.vehicle && prefs.smart ? (prefs.preset==='immersive'?165:190) : 225;
  if (editing || isOff() || lowMotion() || radarTarget==null || data.stockRadar || !showFlag('map')) {
    cancelAnimationFrame(radarAnimation);
    radarTarget = radarSide = target;
    return;
  }
  if (target===radarTarget) return;
  cancelAnimationFrame(radarAnimation);
  radarTarget=target;
  const from=radarSide, start=performance.now();
  let last=start;
  function step(now){
    const t=clamp((now-start)/220,0,1);
    // Limiter les repositionnements de la carte native pendant la transition.
    if(now-last>=30 || t===1){
      radarSide=target+(from-target)*(1-t)**3;
      last=now;
      layout();
    }
    if(t<1) radarAnimation=requestAnimationFrame(step);
  }
  radarAnimation=requestAnimationFrame(step);
}
// Calcul indépendant du profil enregistré, même en cas de changement de résolution.
function avoidOverlap(){
  if(!prefs.avoid)return;
  const fixed=[];
  const order=keys.filter(k=>k!=='commands').sort((a,b)=>Number(prefs.modules[b].locked)-Number(prefs.modules[a].locked));
  const gap=6;
  for(const id of order){
    const p=positions[id];
    const free=(x,y)=>fixed.every(r=>x+p.w+gap<=r.x || r.x+r.w+gap<=x || y+p.h+gap<=r.y || r.y+r.h+gap<=y);
    if(!free(p.x,p.y)){
      const xs=[p.x,p.sx,p.sx+p.dx],ys=[p.y,p.sy,p.sy+p.dy];
      for(const r of fixed){
        xs.push(r.x-p.w-gap,r.x+r.w+gap);
        ys.push(r.y-p.h-gap,r.y+r.h+gap);
      }
      let best=Infinity, point;
      for(const x of xs)for(const y of ys){
        if(x<p.sx||x>p.sx+p.dx||y<p.sy||y>p.sy+p.dy||!free(x,y))continue;
        const cost=(x-p.x)**2+(y-p.y)**2;
        if(cost<best){best=cost;point={x,y}}
      }
      if(point)Object.assign(p,point);
    }
    fixed.push(p);
  }
}
function positionCommands(W,H,unit,sx,sy){
  const el=$('commands'), m=prefs.modules.commands;
  const scale=Math.min(Math.max(.86,unit)*m.scale/100,(W-2*sx)/prefs.commandWidth,(H-2*sy)/136);
  const w=prefs.commandWidth*scale, h=38*scale;
  const dx=Math.max(0,W-2*sx-w),dy=Math.max(0,H-2*sy-h);
  const x=m.x==null?clamp(48*unit,sx,sx+dx):sx+m.x*dx;
  const y=m.y==null?clamp(48*unit,sy,sy+dy):sy+m.y*dy;
  positions.commands={x,y,w,h,dx,dy,sx,sy,scale};
  el.style.cssText='--size:'+scale+';--alpha:'+m.alpha/100+';left:'+x+'px;top:'+y+'px;width:'+prefs.commandWidth+'px';
  el.classList.toggle('locked',m.locked);
  el.classList.toggle('above',y+136*scale>H-sy);
  el.classList.toggle('still',lowMotion()||!prefs.flags.cmdMotion);
}
function layout() {
  if (!prefs) return;
  const W = innerWidth, H = innerHeight, base = .80*Math.min(H/941,W/1420);
  const unit = base*941/(.8*1080);
  const sizes = {radar:radarSide/249*unit,vehicle:unit*(data.kind==='moto'?.86:1),info:unit,vitals:unit};
  const edge = (1-clamp(data.safe,.8,1))/2;
  const sx = edge*W, sy = edge*H;
  const left = Math.max(sx,34*base), bottom = Math.max(sy,31*base);
  for (const id of keys) {
    const m = prefs.modules[id], el = $(id);
    if(id==='commands'){
      if(editing || !el.hidden) positionCommands(W,H,unit,sx,sy);
      continue;
    }
    const scale = sizes[id]*m.scale/100;
    const w = el.offsetWidth*scale, h = el.offsetHeight*scale;
    const dx = Math.max(0,W-2*sx-w), dy = Math.max(0,H-2*sy-h);
    let x = left, y = H-bottom-h;
    if (id === 'vitals') {
      const r = positions.radar;
      x = r.x + r.w + 12*base;
      if (x + w > W - sx && r.x - 12*base - w >= sx) x = r.x - 12*base - w;
      y = r.y + r.scale*249 - h + 4*scale;
      if(data.stockRadar){x=sx+Math.max(.16*W,.30*H);y=H-bottom-h;}
    } else if (id === 'info' || id === 'vehicle') {
      x = W-Math.max(sx,id==='info'||autoDial()?W*.025:34*base)-w;
      y = id === 'info' ? Math.max(sy,H*.03) : H-Math.max(sy,autoDial()?H*.04:38*base)-h;
    }
    x = m.x === null ? clamp(x,sx,sx+dx) : sx+dx*m.x;
    y = m.y === null ? clamp(y,sy,sy+dy) : sy+dy*m.y;
    positions[id] = {x,y,w,h,dx,dy,sx,sy,scale};
    el.classList.toggle('locked',m.locked);
  }
  avoidOverlap();
  for(const id of keys){
    if(id==='commands')continue;
    const {x,y,scale}=positions[id];
    $(id).style.cssText='--size:'+scale+';--alpha:'+prefs.modules[id].alpha/100+';left:'+x+'px;top:'+y+'px';
  }
  $('notices').classList.toggle('flip',positions.radar.y < 155*positions.radar.scale);
  sheet.classList.toggle('above',positions.info.y+225*positions.info.scale>innerHeight-positions.info.sy);
  $('vehicle').classList.toggle('extrasBelow',positions.vehicle.y < 130*positions.vehicle.scale);
  syncRadar();
}
function render() {
  matchProfile();
  window.refreshMedical?.();
  for(const key of ['contrast','performance','streamer'])document.body.classList.toggle(key,prefs[key] || (key==='streamer' && !!config.pendingProfile));
  document.body.classList.toggle('reduce',!!lowMotion());
  if(lowMotion())pageMotion?.cancel();
  
  $('hud').style.setProperty('--font',prefs.font/100);
  $('hud').classList.toggle('large',prefs.font>105);
  if(prefs.streamer || live.photo)for(const k of notices.keys())removeNotice(k);
  if(editing)text('drivePreview',$('scene').value==='road'?'Revenir en direct':'Simuler la conduite');
  data = editing && $('scene').value ? {...live,...scenes[$('scene').value]} : live;
  atmosphere(); details();
  $('hud').hidden = false;
  $('hud').classList.toggle('off',!!isOff());
  $('hud').classList.toggle('phone',!!data.phone);
  $('hud').classList.toggle('immersive',!!immersive());

  configureDial(); vitals(); vehicle(); info(); radar(); adaptRadar(); layout();runSample();
}
function update(values) {
  if(prefs && !editing && live.vehicle && values.vehicle!==false && !('kind' in values)){
    if(typeof values.cruise==='boolean' && typeof live.cruise==='boolean' &&
        values.cruise!==live.cruise && showFlag('cruise')){
      notify(values.cruise?'Régulateur activé':'Régulateur désactivé','cruise');
    }
  }
  trackRecovery(values);
  sampleSpeed(values);
  const voiceChange=vKeys.some(k=>k in values);
  if(voiceChange)voiceEvent(values);
  Object.assign(live,values);
  if(demo && ('speed' in values || 'vehicle' in values)){
    const old=live.stopped;
    demoStop();
    if(old!==live.stopped)values.stopped=live.stopped;
  }
  if (!prefs) return;
  if(voiceChange && !['kind','vehicle','focus','covered','phone','combat','stopped','photo','screen','safe','paused','stockRadar'].some(k=>k in values))info();
  if ('bearing' in values){
    if(data!==live)data.bearing=live.bearing;
    compass();
    if(Object.keys(values).length===1)return;
  }
  if (editing && $('scene').value && !('stockRadar' in values || 'safe' in values || 'screen' in values || 'paused' in values)) return;
  if (['kind','vehicle','focus','covered','phone','combat','stopped','photo'].some(k=>k in values)) return render();
  if ('time' in values) atmosphere();
  if (focusing()) details();
  if (['screen','safe','paused','stockRadar'].some(k=>k in values)) return render();
  if ('route' in values && prefs.preset==='immersive')compass();
  if (['junction','eta','route','turn','recalculating','gpsDirect','gpsDest'].some(k=>k in values)) guidance();
  if ('street' in values || 'bigmap' in values) radar();

  if (Object.keys(glyphs).some(k=>k in values)) vitals();
  const refreshWarnings=['health','oxygen','hunger','thirst','speed','condition'].some(k=>k in values);
  if (['phase','indicators','handbrake','door','boot','limiter','turbo','temperature','batteryLow','electric','manual','km','running','condition','heading','vertical','altitude','landing','effort','limit','vehicle','canBelt','lights','belt','engine','cruise','fuel','gear'].some(k=>k in values)) vehicle();
  else {
    if(refreshWarnings)warnings();
    if ('speed' in values) {speed();beltVisibility();}
    if ('rpm' in values || 'power' in values) drawRpm();
  }
}

const pages={commands:'Barre de commandes',radar:'Carte et GPS',vitals:'Personnage',vehicle:'Véhicule',info:'Voix et heure',
  display:'Affichage',comfort:'Confort',automatic:'Profils automatiques',transfer:'Transférer un profil'};
let page='radar', returnFocus, pageMotion;
const rail=$('panel').querySelector('.rail');
const content=$('panel').querySelector('.body');
reducedMotion.addEventListener('change',()=>{
  if(prefs)render();
});
function pageView(next){
  const module=keys.includes(next);
  const changed=next!==page;
  if(changed)content.scrollTop=0;
  page=next;runSample();
  text('pageTitle',pages[page]);
  $('modulePage').hidden=!module;
  for(const name of ['display','comfort','automatic','transfer'])$(name).hidden=page!==name;
  $('share').setAttribute('aria-expanded',String(page==='transfer'));
  $('preview').hidden=page==='automatic'||page==='transfer';
  for(const b of document.querySelectorAll('#settings button'))b.setAttribute('aria-pressed',String(page===b.dataset.page));
  keys.forEach((k,i)=>{
    $('tabs').children[i].setAttribute('aria-pressed',String(k===page));
    $(k).classList.toggle('chosen',k===page);
  });
  const active=rail.querySelector('[aria-pressed=true]');
  rail.style.setProperty('--active',active?'1':'0');
  if(active)rail.style.setProperty('--selection',active.offsetTop+'px');
  if(changed && editing && !lowMotion() && !rail.classList.contains('opening')){
    pageMotion?.cancel();
    pageMotion=content.animate([{opacity:.64,transform:'translateX(5px)'},{opacity:1,transform:'none'}],
      {duration:185,easing:'cubic-bezier(.2,.72,.28,1)'});
  }
}
for(const btn of document.querySelectorAll('#settings button'))btn.onclick=()=>pageView(btn.dataset.page);
function slider(el){
  el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
  const label=Number(el.value).toLocaleString('fr-FR')+(el.id==='commandWidth'?' px':el.id==='duration'?' s':el.id==='voiceDelay'?' ms':' %');
  el.nextElementSibling.value=label;
  el.setAttribute('aria-valuetext',label);
}
function historyButtons(){
  $('undo').disabled=!undo.length;
  $('redo').disabled=!redo.length;
}
for (const id of keys) {
  const btn = document.createElement('button');
  btn.innerHTML = '<i>'+icon(modules[id][1])+'</i>'+modules[id][0];
  btn.onclick = () => select(id,id);
  $('tabs').append(btn);
  $(id).addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (!editing && id==='commands')return;
    if (!editing) { if (demo) openEditor(id); return; }
    e.preventDefault();
    select(id,id);
    $('tabs').children[keys.indexOf(id)].focus({preventScroll:true});
    if (prefs.modules[id].locked) return;
    checkpoint();
    const pos = positions[id];
    drag = {id, x:e.clientX-pos.x,y:e.clientY-pos.y, resize:e.target.classList.contains('handle'), start:e.clientX, width:pos.w, scale:prefs.modules[id].scale};
    $('grid').hidden = !$('snap').checked;
    $(id).setPointerCapture(e.pointerId);
  });
}
function select(id,next=page) {
  selected = id;
  $('profile').value = prefs.active;
  if(next==='transfer'){$('code').value=JSON.stringify(slot());text('feedback','')}
  for(const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',String(prefs.preset===b.dataset.mode));
  for(const key of ['reduce','contrast','performance','avoid','streamer','snap'])$(key).checked=prefs[key];
  for(const key of ['duration','font']){
    $(key).value=prefs[key];slider($(key));
  }
  for(const el of $('rules').querySelectorAll('select'))el.value=prefs.rules[el.dataset.rule]??'';
  $('lock').checked = prefs.modules[id].locked;
  $('scale').disabled = $('alpha').disabled = $('lock').checked;
  pageView(next);
  historyButtons();
  text('moveHint', $('lock').checked?'Position et taille verrouillées.':'Glisse le module ou utilise les flèches. Maj accélère le déplacement.');
  text('presetHelp',({immersive:'Carte réduite à pied, compteur compact et heure sur F7.',balanced:'Les jauges apparaissent en fonction de tes besoins.',full:'Les jauges disponibles restent visibles en permanence.'})[prefs.preset]);
  $('cmdPrefs').hidden=id!=='commands';
  if(id==='commands'){
    $('commandWidth').value=prefs.commandWidth;
    slider($('commandWidth'));
    $('commandWidth').disabled=$('cmdHome').disabled=$('lock').checked;
  }
  $('voicePrefs').hidden=id!=='info';
  if(id==='info')for(const [key,value] of Object.entries(prefs.comms)){
    const el=$(key);
    el.value=value;
    if(el.type==='range')slider(el);
    el.oninput=()=>{
      checkpoint();prefs.comms[key]=typeof value==='number'?Number(el.value):el.value;
      if(el.type==='range')slider(el);
      render();
    };
  }
  $('dialPrefs').hidden=id!=='vehicle';
  if(id==='vehicle')for(const [key,value] of Object.entries(prefs.dial)){
    const el=$(key);
    if(el.type==='checkbox')el.checked=value;else el.value=value;
    if(el.type==='range')slider(el);
    el.oninput=()=>{
      checkpoint();
      prefs.dial[key]=el.type==='checkbox'?el.checked:typeof value==='number'?Number(el.value):el.value;
      if(el.type==='range')slider(el);
      render();
    };
  }
  $('options').replaceChildren();
  for (const [key,label] of Object.entries(modules[id][2])) {
    const line = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = prefs.flags[key];
    box.onchange = () => { checkpoint(); prefs.flags[key] = box.checked; render(); };
    line.append(label,box);
    $('options').append(line);
  }
  for (const key of ['scale','alpha']) {
    $(key).value = prefs.modules[id][key];
    slider($(key));
  }
  $('units').value = prefs.unit;
  $('smart').checked=prefs.smart; $('dynamic').checked=prefs.dynamic;
  $('minimal').checked = prefs.minimal;
  $('cinema').checked = prefs.cinema;
  notice();
  constrainPanel();
}
function notice() {
  $('notice').textContent = config.pendingProfile ? 'Profil en attente · position masquée jusqu’au chargement ou à l’enregistrement.' : prefs.streamer ? 'Streamer actif · carte, position, GPS et notifications masqués.' : prefs.cinema ? 'Le HUD sera masqué. Rouvre les réglages pour le réactiver.' :
    prefs.minimal ? 'Le mode minimaliste sera appliqué à la fermeture.' : '';
}
function panelAt(x,y) {
  const el = $('panel');
  el.style.transform = 'none';
  const r=el.getBoundingClientRect(), zoom=r.width/el.offsetWidth;
  el.style.left = clamp(x,0,innerWidth-r.width)/zoom+'px';
  el.style.top = clamp(y,0,innerHeight-r.height)/zoom+'px';
}
function constrainPanel() {
  if (!editing || !$('panel').style.left) return;
  const r = $('panel').getBoundingClientRect();
  panelAt(r.x,r.y);
}
document.querySelector('header').onpointerdown = e => {
  if (e.target.closest('button,select') || e.button!==0) return;
  const r = $('panel').getBoundingClientRect();
  drag = {id:'panel',x:e.clientX-r.left,y:e.clientY-r.top};
  e.currentTarget.setPointerCapture(e.pointerId);
};
window.addEventListener('pointermove', e => {
  if (!drag || !editing) return;
  const {id,x,y} = drag;
  if (id === 'panel') return panelAt(e.clientX-x,e.clientY-y);
  const p = positions[id], m = prefs.modules[id];
  if(drag.resize){
    m.scale=clamp(Math.round(drag.scale*(1+(e.clientX-drag.start)/drag.width)),60,150);
    $('scale').value=m.scale;
    slider($('scale'));
    layout(); return;
  }
  m.x = clamp((align(e.clientX-x,p.w,innerWidth,'gx')-p.sx)/Math.max(1,p.dx),0,1);
  m.y = clamp((align(e.clientY-y,p.h,innerHeight,'gy')-p.sy)/Math.max(1,p.dy),0,1);
  layout();
});
window.onpointerup = window.onpointercancel = endDrag;
$('radar').addEventListener('lostpointercapture',()=>{if(drag?.id==='radar')endDrag()});
for (const id of ['scale','alpha']) $(id).oninput = () => {
  prefs.modules[selected][id] = Number($(id).value);
  slider($(id));
  layout();
};
for (const id of ['cinema','minimal','smart','dynamic']) $(id).onchange = () => {
  checkpoint(); prefs[id] = $(id).checked; render(); notice(); constrainPanel();
};
$('units').onchange = () => { checkpoint(); prefs.unit = $('units').value; vehicle(); };
$('reset').onclick = () => { checkpoint(); applySlot(parse('',true)); };

function openEditor(id='radar') {
  if (editing || !prefs) return;
  undo.length=redo.length=0; $('scene').value=''; $('transfer').hidden=true;
  switchSlot(manual??prefs.active);
  initial = JSON.stringify(prefs);
  editing = true;
  $('commands').hidden=false;
  $('commands').classList.remove('closing');
  $('cmdText').disabled=true;
  $('cmdText').value='/hudc';
  document.body.classList.add('editing');
  $('panel').style.cssText = '';
  $('panel').inert=false;
  $('panel').hidden = false;
  rail.classList.add('opening');
  $('panel').querySelector('.body').scrollTop=0;
  select(id,id); render();
  rail.classList.remove('opening');
  returnFocus=document.activeElement;
  $('tabs').children[keys.indexOf(id)].focus({preventScroll:true});
}
function closeEditor(save, notify=true) {
  if (!editing) return;
  editing = false;
  $('commands').hidden=true;
  $('cmdText').disabled=false;
  $('cmdText').value='';
  endDrag(); $('scene').value='';
  if(demo && $('voiceSim').selectedIndex>0){$('voiceSim').selectedIndex=0;$('voiceSim').onchange()}
  if (!save) prefs = parse(initial);
  manual=prefs.active;
  pageMotion?.cancel();
  $('panel').inert=true;
  $('panel').hidden = true;
  returnFocus?.focus?.({preventScroll:true});
  document.body.classList.remove('editing');
  const raw = save ? JSON.stringify(prefs, (_,v) => v === null ? undefined : v) : '';
  render();
  if (demo && save) {
    try { localStorage.setItem('silvermoon-demo',raw); } catch { /* aperçu isolé */ }
  }
  if (notify) post('close',{raw}).catch(() => openEditor(selected));
}
$('save').onclick = () => closeEditor(true);
$('discard').onclick=$('cancel').onclick = () => closeEditor(false);
$('panel').addEventListener('keydown',e=>{
  if(e.key==='Tab'){
    const controls=[...$('panel').querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled&&el.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey && e.target===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey && e.target===last){e.preventDefault();first.focus()}
    return;
  }
  if(!keys.includes(page)||!e.key.startsWith('Arrow')||e.target.matches('input,textarea,select')||e.altKey||e.ctrlKey)return;
  const m=prefs.modules[selected],p=positions[selected];
  if(m.locked)return;
  e.preventDefault();
  if(!e.repeat)checkpoint();
  const step=e.shiftKey?10:1;
  const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
  const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
  m.x=clamp((p.x-p.sx+dx*step)/Math.max(1,p.dx),0,1);
  m.y=clamp((p.y-p.sy+dy*step)/Math.max(1,p.dy),0,1);
  layout();
});
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if(editing && e.ctrlKey && e.target!==$('code') && ['KeyZ','KeyY'].includes(e.code)){
    e.preventDefault(); historyStep(e.code==='KeyY'||e.shiftKey); return;
  }
  if(demo && e.code==='F7' && !editing){ e.preventDefault();update({focus:true}); }
  if (e.key === 'Escape' && editing) closeEditor(false);
  if (!demo || editing) return;
  if (e.code==='ArrowUp' || e.code==='ArrowDown') {
    e.preventDefault();
    demoDrive(e.code==='ArrowUp'?1:-1);
  }
  if(e.code==='F10'){e.preventDefault();update({photo:!live.photo,focus:false})}
  if (e.code === 'KeyH'){live.photo=false;openEditor()}
  if (e.code === 'KeyV') update({vehicle:!data.vehicle});
  if (e.code === 'KeyM') update({talking:true});
  if (e.code === 'KeyR') {
    const range=live.range%3+1;
    update({range,meters:[0,1.5,3,6][range]});
  }
  if (e.code === 'KeyO') update({oxygen:data.oxygen < 0 ? 18 : -1});
});
window.addEventListener('keyup', e => { if(demo && e.code==='F7') update({focus:false}); if (demo && e.code === 'KeyM') update({talking:false}); });
window.addEventListener('resize', () => { if(prefs)render(); constrainPanel(); });
window.addEventListener('message', e => {
  const msg = e.data;
  if (msg?.action==='notify') return notify(msg.message,msg.category);
  if(msg?.action==='profileReady' && prefs){
    config.pendingProfile=false;
    render();
    return;
  }
  if (msg?.action === 'init') {
    secondsSent=undefined;
    config = {...config,pendingProfile:false,...msg};
    prefs = parse(msg.raw);manual=prefs.active;
    document.body.classList.toggle('blur',!!config.blur);
    document.body.style.setProperty('--tint',config.tint);
    render();
    if (msg.editing) openEditor();
  } else if (msg?.action === 'data' && msg.values && typeof msg.values === 'object') update(msg.values);
  else if (msg?.action === 'edit') msg.open ? openEditor() : closeEditor(false,false);
});
const scenes = {
  road:{vehicle:true,speed:118,rpm:72,gear:'5',fuel:42,lights:1,canBelt:true,belt:true,engine:false,cruise:true,time:'12:00',oxygen:-1},
  rest:{vehicle:true,speed:0,rpm:12,gear:'N',engine:false,lights:2,cruise:false,time:'23:00',oxygen:-1},
  run:{vehicle:false,oxygen:-1,health:57,hunger:21,thirst:18,armor:0,time:'07:00'},
  swim:{vehicle:false,oxygen:15,health:90,armor:62,time:'20:00'}
};
const turns={3:'↰ À gauche',4:'↱ À droite',5:'↑ Tout droit',6:'↶ Virage serré à gauche',7:'↷ Virage serré à droite'};
const distance=n=>n>=1000?(n/1000).toFixed(1).replace('.',',')+' km':Math.round(n)+' m';
function guidance(){
  const show=showFlag('gps') && (data.route>0 || data.gpsDirect>0) && !data.bigmap && showFlag('map') && !focusing();
  $('street').style.visibility=show?'hidden':'';
  $('directions').hidden=!show;
  if(!show){
    text('maneuver','');text('remaining','');
    return;
  }
  const instruction=turns[data.turn];
  text('maneuver',data.route>0 && instruction && data.junction>0?
    instruction+' · '+distance(data.junction):data.gpsDest || (data.route>0?'Suivre le tracé':data.recalculating?'Calcul du trajet…':'Destination GPS'));
  let summary=data.route>0?distance(data.route):distance(data.gpsDirect)+' · à vol d’oiseau';
  if(data.route>0 && data.eta>0){
    const arrival=new Date(Date.now()+data.eta*60000);
    const hhmm=String(arrival.getHours()).padStart(2,'0')+':'+String(arrival.getMinutes()).padStart(2,'0');
    summary+=' · ~'+data.eta+' min'+(prefs.font>105||data.eta>=100?'':' · '+hhmm+' locale');
  }
  text('remaining',summary);
}
const notices=new Map();
function notify(message,category='info'){
  if(!prefs || isOff() || !showFlag('notifications') || typeof message!=='string' || !message.trim())return;
  const key=category+'|'+message;
  let item=notices.get(key);
  if(!item){
    if(notices.size>=3) removeNotice(notices.keys().next().value);
    const el=document.createElement('div'), label=document.createElement('span'),count=document.createElement('b');
    const glyph=document.createElement('i');
    glyph.innerHTML=icon(new Map([['money','Check'],['item','Check'],['belt','CarFront'],['cruise','Gauge']]).get(category)||'AudioLines');
    label.textContent=message.slice(0,120);
    el.className='glass toast';el.append(glyph,label,count);
    item={el,count,n:0};notices.set(key,item);$('notices').append(el);
  }
  clearTimeout(item.timer);
  item.el.classList.remove('leaving');
  item.count.textContent=++item.n>1?'×'+item.n:'';
  item.timer=setTimeout(()=>{
    item.el.classList.add('leaving');
    item.timer=setTimeout(()=>removeNotice(key),200);
  },prefs.duration*1000);
}
function removeNotice(key){
  const item=notices.get(key);
  if(item){clearTimeout(item.timer);item.el.remove();notices.delete(key)}
}
function warn(el,on){el.classList.toggle('pulse',!!on && showFlag('alerts'))}
function warnings(){
  warn($('oxygen'),data.oxygen>=0 && data.oxygen<=config.critical);
  warn($('health'),data.health>=0 && data.health<=config.critical);
  warn(gauges.hunger.mark,data.hunger>=0 && data.hunger<=config.critical);
  warn(gauges.thirst.mark,data.thirst>=0 && data.thirst<=config.critical);
  warn($('tank'),data.vehicle && data.fuel>=0 && (autoDial()?data.fuel<5:data.fuel<=config.critical));

  warn($('engine'),data.engine && data.condition<40);
  $('limit').classList.toggle('over',data.limit>0 && data.speed>data.limit+prefs.dial.tolerance && showFlag('alerts'));
}
function special(){
  const kind=data.vehicle?data.kind:'car', bike=kind==='bike', boat=kind==='boat', plane=kind==='plane', heli=kind==='heli';
  const air=plane||heli;
  const extra=$('telemetry');
  const cap=String(data.heading??0).padStart(3,'0')+'°';
  extra.hidden=!(air||boat||bike)||minimal()||!!immersive()||!showFlag('telemetry');
  if(air||boat||bike){
    $('gear').hidden=true;$('belt').hidden=true;
    if(air||bike)$('tank').hidden=true;
    if(bike){
      $('engine').hidden=true;
      text('telemetry','Endurance · '+(data.effort??100)+' %');
      $('rpm').parentElement.style.visibility=extra.hidden?'hidden':'';
      if(!extra.hidden)level($('rpm'),data.effort??100);
    }
    if(boat)text('telemetry','Cap '+cap);
    if(air){
      const gear=['Sorti','Rentrée','En cours','Sortie','Rentré','HS'][data.landing];
      const alt='Sol '+data.altitude+' m';
      text('telemetry',heli?alt+' · '+(data.vertical>0?'+':'')+data.vertical+' m/s':alt+' · '+(gear?'Train '+gear:cap));
    }
  }
  if(kind==='moto')$('belt').hidden=true;
  const sign=$('limit');
  sign.hidden=!(data.limit>0 && data.vehicle && showFlag('gps') && showFlag('sign') && !minimal() && !boat && !air && !(autoDial() && compactDial()));
  if(sign.hidden && sign.parentElement.children.length>2)for(const ghost of dial.querySelectorAll('.oldLimit'))ghost.remove();
  if(!sign.hidden){
    const next=String(Math.round(data.limit*(prefs.unit==='mph'?.621371:1)));
    if(sign.textContent!==next){
      const old=sign.textContent;
      if(old && canMove() && !sign.hidden){
        for(const ghost of dial.querySelectorAll('.oldLimit'))ghost.remove();
        const ghost=document.createElement('span');
        ghost.className='oldLimit';ghost.textContent=old;
        $('vehicle').querySelector('.driveExtras').append(ghost);
        ghost.animate([{opacity:1},{opacity:0}],{duration:115,fill:'forwards'}).onfinish=()=>ghost.remove();
      }
      text('limit',next);
      sign.classList.toggle('three',next.length>2);
      animateDial(sign,'sign',[{scale:1,color:'transparent'},{scale:1.05,offset:.55},{scale:1,color:'#101927'}],210);
    }
  }
}
const variants=['car','moto','boat','plane','heli','bike'];
let variant=0;
function preview(kind){
  return {vehicle:true,kind,electric:false,indicators:0,km:12486,canBelt:kind==='car',belt:false,gear:'3',speed:({boat:51,plane:235,heli:113,bike:25})[kind]||74,
    bearing:274,heading:274,landing:0,altitude:182,vertical:2.4,effort:66,rpm:52,engine:false,lights:0,cruise:false,fuel:52,
    route:kind==='car'?2450:0,turn:4,junction:120,eta:4,limit:kind==='car'?70:0};
}
for(const kind of variants.slice(1))scenes[kind]=preview(kind);
Object.assign(scenes.road,{kind:'car',km:12486,indicators:1,electric:false,temperature:87,turbo:36,route:2450,turn:4,junction:120,eta:4,limit:110,canBelt:true,belt:false});
Object.assign(scenes.rest,{kind:'car',route:0,limit:0,stopped:true,fuel:72});
Object.assign(scenes.run,{route:0});Object.assign(scenes.swim,{route:0});
scenes.alerts={...preview('car'),condition:23,engine:true,health:9,hunger:14,thirst:24,fuel:4,km:12486,indicators:3};
if(demo)window.addEventListener('keydown',e=>{
  if(editing)return;
  if(e.repeat && e.code!=='ArrowLeft' && e.code!=='ArrowRight')return;
  if(e.code==='KeyN')notify('Paiement reçu  + 250 $','money');
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
    e.preventDefault();
    const step=e.repeat?3:15;
    const bearing=(live.bearing+(e.code==='ArrowLeft'?-step:step)+360)%360;
    update({bearing,heading:bearing});
  }
  if(e.code==='KeyG')update({route:live.route?0:2450,turn:4,junction:120,eta:4,limit:live.route?0:70});
  if(e.code==='Digit0')update(preview(variants[++variant%variants.length]));
  if(e.code==='KeyK')update({armor:live.armor?0:74});
  if(e.code==='KeyD')update({limit:live.limit===70?130:70});
  if(e.code==='KeyJ')update({indicators:live.indicators===1?0:1});
  if(e.code==='KeyL')update({indicators:live.indicators===2?0:2});
  if(e.code==='KeyX')update({indicators:live.indicators===3?0:3});
  if(e.code==='KeyI')update({gear:live.gear==='R'?'1':'R',speed:8,rpm:24});
  if(e.code==='KeyF')update({fuel:live.fuel===4?62:4});
  if(e.code==='KeyC')update({cruise:!live.cruise});
  if(e.code==='KeyE')update({electric:!live.electric,power:48});
  if(e.code==='KeyP')update({km:Math.floor(live.km||0)+1});
  if(e.code==='KeyU')update({rpm:(live.rpm+10)%101});
  if(e.code==='KeyB')update({belt:!live.belt});
  if(e.code==='KeyA')update(live.condition===23?{...preview('car'),health:80,hunger:55,thirst:62,condition:93}:scenes.alerts);
});

function atmosphere(){
  const [hour,min]=data.time.split(':').map(Number);
  const day=prefs.dynamic && data.time ? Math.max(0,Math.sin((hour+min/60-6)*Math.PI/12)):.5;
  const root=$('hud').style;
  root.setProperty('--glass',(.58+day*.20).toFixed(2));
  root.setProperty('--tone',[62-37*day,84-43*day,108-48*day].map(Math.round).join(','));
  root.setProperty('--reflection', (165+day*40)+'deg');
  root.setProperty('--gleam',(.52-day*.28).toFixed(2));
}
function details(){
  const box=$('more');
  box.hidden=false;
  box.classList.toggle('open',!!focusing());
  box.setAttribute('aria-hidden',String(!focusing()));
  if(!focusing()){
    if(prefs.streamer || config.pendingProfile || isOff()){
      box.replaceChildren();
      delete box.dataset.key;
    }
    return;
  }
  const fields=[];
  const names={health:'Santé',armor:'Armure',hunger:'Faim',thirst:'Soif',oxygen:'Oxygène'};
  for(const [key,name] of Object.entries(names))if(showFlag(key)&&data[key]>=0)fields.push([name,data[key]+' %']);
  if(data.vehicle && data.kind!=='bike'){
    if(showFlag('fuel') && data.fuel>=0)fields.push([data.electric?'Batterie':'Carburant',data.fuel+' %'+(!data.electric && data.liters>=0?' · ≈ '+data.liters+' L':'')]);
    if(showFlag('engine')&&data.condition!=null)fields.push(['Moteur',data.condition+' %']);
  }
  if(showFlag('voice'))fields.push(['Voix',data.meters>0?data.meters.toLocaleString('fr-FR')+' m':['','Proche','Normale','Forte'][data.range]]);
  if(showFlag('street')&&data.street)fields.push(['Rue',data.street]);
  if(showFlag('street')&&data.zone && data.zone!==data.street)fields.push(['Quartier',data.zone]);
  if(showFlag('clock'))fields.push([data.date||'Heure',data.time]);
  const key=JSON.stringify(fields);
  if(box.dataset.key===key)return;
  box.dataset.key=key;
  box.replaceChildren(...fields.map(([title,value])=>{
    const col=document.createElement('div'), label=document.createElement('small');
    label.textContent=title;col.append(label,value);return col;
  }));
}
function endDrag(){
  const movedRadar=drag?.id==='radar';
  drag=null;
  // Envoyer la fin du geste même si le dernier pixel a déjà été transmis.
  if(movedRadar)syncRadar();
  for(const id of ['gx','gy','grid'])$(id).hidden=true;
}
function align(value,size,total,id){
  if(!$('snap').checked)return value;
  const guide=$(id), horizontal=id==='gx';
  const lines=[total/2];
  for(const [name,r] of Object.entries(positions)){
    if(name===drag.id || (drag.id==='radar' && name==='vitals' && prefs.modules.vitals.x==null))continue;
    const start=horizontal?r.x:r.y, span=horizontal?r.w:r.h;
    lines.push(start,start+span/2,start+span);
  }
  let best=8, target, snap;
  for(const line of lines)for(const anchor of [0,size/2,size]){
    const diff=Math.abs(value+anchor-line);
    if(diff<best){best=diff;target=line;snap=line-anchor}
  }
  guide.hidden=target==null;
  if(guide.hidden)return Math.round(value/12)*12;
  guide.style[horizontal?'left':'top']=target+'px';
  return snap;
}
const undo=[],redo=[];
function checkpoint(){
  const before=JSON.stringify(prefs);
  if(undo.at(-1)!==before)undo.push(before);
  if(undo.length>60)undo.shift();
  redo.length=0;historyButtons();
}
function historyStep(forward){
  const from=forward?redo:undo, to=forward?undo:redo;
  const now=JSON.stringify(prefs);
  while(from.length&&from.at(-1)===now)from.pop();
  if(!from.length){historyButtons();return}
  to.push(now);prefs=parse(from.pop());select(selected);render();
}
function slot(){
  const {active,slots,rules,streamer,...content}=prefs;
  return content;
}
function applySlot(content){
  prefs={...content,active:prefs.active,slots:prefs.slots,streamer:prefs.streamer,rules:prefs.rules};
  select(selected);render();
}
$('profile').onchange=()=>{
  checkpoint();
  switchSlot(Number($('profile').value));
  select(selected);render();
};
for(const [key,name] of Object.entries(ruleNames)){
  const label=document.createElement('label'), el=document.createElement('select');
  el.dataset.rule=key;
  el.add(new Option('Aucune',''));
  for(let n=0;n<3;n++)el.add(new Option('Profil '+(n+1),n));
  el.onchange=()=>{checkpoint();if(el.value==='')delete prefs.rules[key];else prefs.rules[key]=Number(el.value)};
  label.append(name,el);$('rules').append(label);
}
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>{
  checkpoint();
  prefs.preset=button.dataset.mode;
  prefs.smart=prefs.preset!=='full';
  prefs.minimal=prefs.cinema=false;
  select(selected);render();
};
for(const k of ['snap','avoid','streamer','reduce','contrast','performance'])$(k).onchange=()=>{
  checkpoint();prefs[k]=$(k).checked;render();notice();
};
for(const k of ['duration','font']){
  $(k).onpointerdown=checkpoint;
  $(k).onkeydown=e=>{if(!e.repeat)checkpoint()};
  $(k).oninput=()=>{prefs[k]=Number($(k).value);slider($(k));render()};
}
$('undo').onclick=()=>historyStep(false);
$('redo').onclick=()=>historyStep(true);
$('scene').onchange=render;
let sampleTimer;
function runSample(){
  const show=editing && $('scene').value==='road' && page==='vehicle' && canMove() && !document.hidden;
  if(!show){clearInterval(sampleTimer);sampleTimer=null;return}
  if(sampleTimer)return;
  let step=0;
  sampleTimer=setInterval(()=>{
    if(!editing || page!=='vehicle' || $('scene').value!=='road' || !canMove() || document.hidden){
      clearInterval(sampleTimer);sampleTimer=null;return;
    }
    const phase=(step++%64)/64;
    const simulated=70+Math.round(63*(1-Math.cos(phase*2*Math.PI))/2);
    Object.assign(data,{speed:simulated,gear:String(3+Math.floor((simulated-70)/22)),rpm:Math.round(58+31*Math.sin(phase*6*Math.PI))});
    vehicle();
  },125);
}
document.addEventListener('visibilitychange',()=>{if(prefs)runSample()});
const drivePreview=$('drivePreview');
drivePreview.onclick=()=>{
  $('scene').value=$('scene').value==='road'?'':'road';
  render();
};
$('lock').onchange=()=>{
  checkpoint();
  const m=prefs.modules[selected];
  if($('lock').checked && selected==='vitals'){
    const p=positions.vitals;
    m.x=(p.x-p.sx)/Math.max(1,p.dx);m.y=(p.y-p.sy)/Math.max(1,p.dy);
  }
  m.locked=$('lock').checked;select(selected);layout();
};
for(const id of keys){
  const handle=document.createElement('div');
  handle.className='handle';handle.title='Tirer pour redimensionner';
  $(id).append(handle);
}
for(const id of ['scale','alpha']){
  $(id).onpointerdown=checkpoint;
  $(id).onkeydown=e=>{if(!e.repeat)checkpoint()};
}
$('share').onclick=()=>{
  pageView(page==='transfer'?selected:'transfer');
  if(page==='transfer'){
    $('code').value=JSON.stringify(slot());text('feedback','');
    $('code').focus();$('code').select();
  }
};
$('copy').onclick=()=>{
  $('code').value=JSON.stringify(slot());$('code').select();
  text('feedback',document.execCommand('copy')?'Copié':'Ctrl + C');
};
$('load').onclick=()=>{
  try{
    const raw=$('code').value,obj=JSON.parse(raw);
    if(!['mph','km/h'].includes(obj.unit)||!keys.filter(k=>k!=='commands').every(id=>Number.isFinite(obj.modules?.[id]?.scale)))throw Error();
    checkpoint();applySlot(parse(raw,true));text('feedback','Importé');
  }catch{text('feedback','Profil invalide')}
};
let restTimer;
function demoStop(){
  if(!demo)return;
  clearTimeout(restTimer);
  if(!live.vehicle || live.speed>=1)live.stopped=false;
  else restTimer=setTimeout(()=>update({stopped:true}),3500);
}
let driveTimer;
function demoDrive(direction){
  clearInterval(driveTimer);
  const step=()=>{
    const speed=clamp(live.speed+direction*3,0,290);
    if(editing || live.speed===speed){clearInterval(driveTimer);return}
    update({vehicle:true,speed,gear:speed?String(Math.min(7,1+Math.floor(speed/40))):'N',rpm:12+Math.round(speed%40*2)});
  };
  driveTimer=setInterval(step,95);
  step();
}
window.addEventListener('keyup',e=>{
  if(demo && ['ArrowUp','ArrowDown'].includes(e.code)) clearInterval(driveTimer);
});
window.addEventListener('blur',()=>{endDrag();clearInterval(driveTimer);if(demo)update({focus:false,talking:false})});


if(demo){
  const sim=$('voiceSim');
  $('simLabel').hidden=false;
  const samples={
    'Au repos':{},'Prise de parole':{talking:true},'Chuchoter':{range:1,meters:1.5},'Normal':{range:2,meters:3},'Crier':{range:3,meters:6},
    'Émission radio':{tx:true},'Réception radio':{rx:2,speaker:'Unité 12'},'Appel entrant':{call:'incoming'},
    'Appel en cours':{call:'active',elapsed:73,contact:'Alex'},'Appel en attente':{call:'waiting'},
    'Appel en sourdine':{call:'active',contact:'Alex',elapsed:73,callMuted:true},'Micro coupé':{muted:true},
    'Déconnexion':{lost:true},'Reconnexion':{lost:false},'Informations':{voiceHeld:true}
  };
  Object.keys(samples).forEach(name=>sim.add(new Option(name,name)));
  sim.onchange=()=>{
    clearTimeout(rangeTimer);clearTimeout(noticeTimer);voiceNotice='';rangeOpen=false;
    const sample=samples[sim.value];
    if(sample.range)live.meters=0;
    if(sim.value==='Reconnexion')live.lost=true;
    update({talking:false,tx:false,rx:0,channel:125.4,call:'',callMuted:false,contact:'',muted:false,lost:false,voiceHeld:false,...sample});
    if(!sample.range)rangeOpen=false;
    if(sim.value!=='Reconnexion' && !sample.muted && !sample.lost)voiceNotice='';
    hold=false;info();
  };
  window.addEventListener('keydown',e=>{
    if(editing||e.repeat)return;
    if(e.code==='F11'){e.preventDefault();update({voiceHeld:true})}
    if(e.code==='KeyW')update({tx:true,channel:125.4});
    if(e.code==='KeyQ')update({rx:2,speaker:'Unité 12',channel:125.4});
    if(e.code==='KeyZ')update({muted:!live.muted});
    if(e.code==='KeyY')update({lost:!live.lost});
    if(e.code==='KeyS')update({call:live.call?'':'active',contact:'Alex',elapsed:0});
  });
  const reset=()=>update({voiceHeld:false,tx:false,rx:0});
  window.addEventListener('keyup',e=>{
    if(e.code==='F11')update({voiceHeld:false});
    if(e.code==='KeyW')update({tx:false});
    if(e.code==='KeyQ')update({rx:0});
  });
  window.addEventListener('blur',reset);
}

if (demo) {
  document.body.classList.add('demo');
  let saved;
  try { saved = localStorage.getItem('silvermoon-demo'); } catch { /* aperçu isolé */ }
  prefs = parse(saved);manual=prefs.active;
  update({paused:false,bearing:0,zone:'Del Perro',date:'17/12/2026',condition:93,liters:48,meters:6,health:100,armor:0,hunger:93,thirst:91,time:'18:42',rpSeconds:12,online:86,capacity:128,ping:26,playerId:42,vehicle:true,gear:'3',km:12486,indicators:1,limit:70,running:true,
    speed:74,rpm:44,fuel:62,street:'San Andreas Avenue',range:3});
} else {
  const ready = () => post('ready').catch(() => setTimeout(ready,1000));
  ready();
}
