(() => {
  const root=document.createElement('div');
  root.id='medical'; root.hidden=true;
  const svg=paths=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths+'</svg>';
  const truck=svg('<path d="M3 19H1V5h14v14H8m7-11h4l4 6v5h-2m-5 0h-2m1-5h8M8 8v6m-3-3h6"/><circle cx="5.5" cy="19" r="2.5"/><circle cx="18.5" cy="19" r="2.5"/>');
  const lock=svg('<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>');
  const cross=svg('<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>');
  const check=svg('<circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/>');
  const pin=svg('<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>');
  root.innerHTML=`
    <div id="medWorld"></div><div id="medShade"></div><div id="medBreath"></div><div id="medWake"></div>
    <div id="medContent">
      <div id="medToast" class="toast glass" role="status" hidden><i>${truck}</i><span></span></div>
      <div id="medBrand"><img alt="">SILVERMOON RP</div>
      <div id="medTop">
        <svg id="ecg" viewBox="0 0 400 58"><path d="M1 30H174l5-6 7 11 10-30 10 48 7-26 5 3H399"/></svg>
        <h1>Vous êtes inconscient</h1>
        <div class="medGlass" id="medStatus">${truck}<span role="status"></span></div>
        <div id="medPlace">${pin}<span></span></div>
      </div>
      <div id="medBottom">
        <div id="medCard" class="medGlass">
          <div id="medProtection" hidden>${check}<span></span></div>
          <div id="medLine"><span>${check} Alerte reçue</span><b></b><span>${truck} En route</span><b></b><span>${cross} Sur place</span></div>
          <div id="medTimes">
            <div><div>${lock}<span id="medDelay">Réapparition dans</span></div><strong></strong><div class="medTrack"><div></div></div></div>
            <div><div>${cross}<span id="medLimit">Temps restant aux EMS</span></div><strong></strong><div class="medTrack"><div></div></div></div>
          </div>
        </div>
        <div id="medActions">
          <div class="medGlass" id="medSignal"><kbd>G</kbd><span>Signaler ma position</span></div>
          <div class="medGlass" id="medReturn"><kbd>E</kbd>Maintenir pour réapparaître</div>
          <div class="medGlass" id="medHide"><kbd>H</kbd>Masquer l’interface</div>
        </div>
        <div id="medLock">${lock}Caméra verrouillée</div>
      </div>
    </div>
    <button id="medClose" hidden>Fermer l’aperçu · Échap</button>`;
  document.body.append(root);
  // Le voile est indépendant du panneau pour rendre la main dès le réveil.
  const wake=document.createElement('div');
  wake.id='medRecovery';
  wake.hidden=true;
  wake.setAttribute('aria-hidden','true');
  document.body.prepend(wake);
  let awakening;
  function recovery(ms){
    awakening?.cancel();
    wake.hidden=true;
    if(!Number.isFinite(ms)||ms<=0||lowMotion())return;
    wake.hidden=false;
    awakening=wake.animate([
      {opacity:0},{opacity:.94,offset:.085},{opacity:.6,offset:.28},
      {opacity:.66,offset:.41},{opacity:.29,offset:.68},{opacity:0}
    ],{duration:ms,easing:'linear'});
    awakening.onfinish=()=>{wake.hidden=true};
  }
  const trace=$('ecg').firstElementChild;
  const pulse=trace.cloneNode();
  pulse.setAttribute('pathLength','100');
  pulse.classList.add('medPulse');
  $('ecg').append(pulse);
  const el=sel=>root.querySelector(sel);
  el('img').src=$('logo').src;
  const labels={
    UNCONSCIOUS:'Signalez votre position aux EMS',UNAVAILABLE:'Aucun EMS disponible',
    EMS_ALERTED:'Alerte transmise aux EMS',EMS_ASSIGNED:'Une équipe EMS est en route',
    EMS_ARRIVED:'Les secours sont sur place',TREATMENT:'Soins en cours',
    STABILIZED:'Votre état est stabilisé',TRANSPORT:'Transport vers l’hôpital',
    REVIVING:'Réanimation en cours',RESPAWNING:'Transfert demandé à l’hôpital',
    RECOVERING:'Retour à la conscience',PREVIEW:'Aperçu de l’interface',
    SYNCING:'Confirmation du serveur en cours…',WAITING:'Serveur en attente · nouvelle tentative automatique'
  };
  const phases=Object.keys(labels);
  let current,base,timer,closing,sim=false,rate=1,hold,ctx,lastBeat=0,blur;
  const put=(n,s)=>{if(n.textContent!==s)n.textContent=s};
  const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  const elapsed=()=>current.elapsed+Math.floor((performance.now()-base)*rate/1000);
  // Le passage du tracé au centre intervient à 42 % de son cycle.
  let beatTimer;
  function scheduleBeat(event){
    if(event.animationName!=='medBeat')return;
    clearTimeout(beatTimer);
    beatTimer=setTimeout(beat,1008);
  }
  pulse.addEventListener('animationstart',scheduleBeat);
  pulse.addEventListener('animationiteration',scheduleBeat);
  function beat(){
    if(!current||current.hidden||['PREVIEW','WAITING','SYNCING'].includes(current.stage))return;
    if(!current.options.HeartbeatEnabled || !prefs?.medical.volume || performance.now()-lastBeat<2100 || document.hidden)return;
    lastBeat=performance.now();
    try{
      ctx??=new AudioContext();
      if(ctx.state!=='running')return;
      for(const dt of [0,.19]){
        const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+dt;
        osc.frequency.setValueAtTime(82,t);osc.frequency.exponentialRampToValueAtTime(40,t+.17);
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(Math.max(.0001,current.options.HeartbeatVolume*prefs.medical.volume/100*(dt?.52:1)),t+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.21);
        osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+.22);
      }
    }catch{}
  }
  function draw(){
    if(!current||!prefs)return;
    const {stage,options:o,care}=current, pending=stage==='SYNCING'||stage==='WAITING',preview=stage==='PREVIEW'||pending,t=elapsed();
    const left=Math.max(0,o.RespawnDelay-t),end=Math.max(0,o.MedicalTimeout-t);
    if(sim && !end && !care){close('hospital');return}
    const unavailable=stage==='UNAVAILABLE';
    const i=phases.indexOf(stage),step=i<2||preview?0:i===2?1:i===3?2:3;
    root.classList.toggle('medHidden',!!current.hidden);
    put(el('#medStatus span'),labels[stage]||labels.UNCONSCIOUS);
    $('medBottom').hidden=pending;
    $('medLine').hidden=unavailable||o.ShowMedicalTimeline===false;
    $('medProtection').hidden=!unavailable;
    put(el('#medProtection span'),current.external?'Transfert géré par le service médical':'Argent et inventaire conservés');
    el('#medLine').querySelectorAll('span').forEach((n,j)=>{
      n.className=j+1===step?'present':j<step?'past':'';
    });
    const place=[...new Set([live.zone,live.street].filter(Boolean))].join(' · ');
    $('medPlace').hidden=!o.ShowLocation || !prefs?.medical.location || privateVoice() || (!place&&!sim);
    put(el('#medPlace span'),sim?'Vespucci Beach · Bay City Avenue':place);
    $('medLock').hidden=!o.CameraLocked||current.locked===false||!o.ShowCameraLock||preview;
    $('medHide').hidden=!o.AllowHideInterface||preview;
    $('medReturn').hidden=preview||left>0||care||stage==='RESPAWNING';
    $('medSignal').hidden=stage!=='UNCONSCIOUS';
    put($('medDelay'),care?'Soins prioritaires':left||preview?'Réapparition dans':'Réapparition disponible');
    put($('medLimit'),!end&&care?'Soins prolongés':unavailable&&o.AutoRespawn!==false?'Transfert automatique dans':'Temps restant aux EMS');
    el('#medTimes').querySelectorAll(':scope > div').forEach((n,j)=>{
      const sec=j?end:left;
      put(n.querySelector('strong'),preview?'--:--':clock(sec));
      n.querySelector('.medTrack div').style.transform='scaleX('+ (preview?1:sec/(j?o.MedicalTimeout:o.RespawnDelay))+')';
      n.className=j&&!preview&&sec<180?(sec<60?'urgent':'soon'):'';
    });
    el('#medTimes svg').style.visibility=!left&&!preview?'hidden':'visible';
    if(lowMotion()&&!preview&&!current.hidden)beat();
  }
  window.refreshMedical=()=>{
    if(!prefs)return;
    if(privateVoice()||!showFlag('notifications'))dismissReceipt();
    for(const [key,value] of Object.entries(prefs.medical)){
      const node=$('med'+key);
      if(key==='location')node.checked=value;
      else{node.value=value;slider(node)}
    }
    const m=prefs.medical;
    if(blur!==m.blur){blur=m.blur;post('medicalBlur',{value:blur/100})}
    root.style.setProperty('--medScale',m.size/100);
    root.style.setProperty('--medSafe',((1-(live.safe||1))*50)+'vw');
    root.style.setProperty('--medOpacity',prefs.contrast? .97:m.glass/100);
    root.style.setProperty('--medBlur',m.blur*.21+'px');
    draw();
  };
  for(const node of document.querySelectorAll('#medicalSettings input')){
    node.oninput=()=>{
      checkpoint();prefs.medical[node.id.slice(3)]=node.type==='checkbox'?node.checked:+node.value;
      window.refreshMedical();
    };
  }
  let toastEnd,toastFade;
  function dismissReceipt(){
    clearTimeout(toastFade);clearTimeout(toastEnd);
    $('medToast').hidden=true;
  }
  function receipt(stage){
    dismissReceipt();
    if(privateVoice()||!showFlag('notifications')||current.hidden)return;
    const toast=$('medToast');
    put(el('#medToast span'),stage==='UNAVAILABLE'?'Appel enregistré · Aucun EMS disponible':'Appel transmis aux EMS');
    toast.classList.remove('leaving');
    toast.hidden=false;
    toastFade=setTimeout(()=>toast.classList.add('leaving'),4800);
    toastEnd=setTimeout(dismissReceipt,5000);
  }
  function show(v){
    recovery(0);
    clearTimeout(closing);
    if(!current || current.id!==v.id){stopHold();put(el('h1'),'Vous êtes inconscient')}
    const called=current?.id===v.id && current.stage==='UNCONSCIOUS' &&
      ['UNAVAILABLE','EMS_ALERTED'].includes(v.stage);
    if(current?.id!==v.id)dismissReceipt();
    current=v;base=performance.now();
    const o=v.options;
    root.classList.remove('recover');root.hidden=false;
    document.body.classList.add('inComa');
    root.style.setProperty('--shade',o.VignetteStrength);
    $('medBreath').hidden=o.Breathing===false;
    root.style.setProperty('--medSaturation',1-(o.Desaturation??.68));
    root.style.setProperty('--hold',o.RespawnHoldDuration+'ms');
    el('#medSignal kbd').textContent=o.AlertKey;
    el('#medReturn kbd').textContent=o.RespawnKey;
    el('#medHide kbd').textContent=o.HideKey;
    $('medClose').hidden=v.stage!=='PREVIEW';
    if(v.care)stopHold();
    window.refreshMedical();if(!prefs)draw();
    if(called && prefs)receipt(v.stage);
    clearInterval(timer);if(current)timer=setInterval(draw,sim&&rate>1?100:500);
  }
  function stopHold(){
    clearTimeout(hold);hold=null;$('medReturn').classList.remove('pressed');
  }
  function close(mode){
    if(demo && ['hospital','revive'].includes(mode))recovery(10000);
    clearInterval(timer);clearTimeout(beatTimer);lastBeat=0;stopHold();dismissReceipt();
    if(demo)$('medLab').hidden=true;current=null;sim=false;rate=1;
    root.classList.remove('medHidden');
    root.classList.add('recover');
    put(el('h1'),mode==='hospital'?'Retour à l’hôpital':'Vous reprenez conscience');
    closing=setTimeout(()=>{
      root.hidden=true;document.body.classList.remove('inComa');
      put(el('h1'),'Vous êtes inconscient');
    },mode==='cancel'||mode==='preview'||lowMotion()?0:1150);
  }
  window.addEventListener('message',({data:m})=>{
    if(m.action!=='medical'||demo)return;
    if(m.kind==='state'){put(el('h1'),'Vous êtes inconscient');show(m.value)}
    else if(m.kind==='end')close(m.value);
    else if(m.kind==='recovery')recovery(m.value);
    else if(current && m.kind==='hide'){current.hidden=m.value;draw()}
    else if(m.kind==='hold')$('medReturn').classList.toggle('pressed',m.value);
  });
  const defaults={RespawnDelay:300,MedicalTimeout:900,ShowLocation:true,CameraLocked:true,ShowCameraLock:true,AllowHideInterface:true,HeartbeatEnabled:true,HeartbeatVolume:.12,VignetteStrength:.35,RespawnHoldDuration:3000,AlertKey:'G',HideKey:'H',RespawnKey:'E'};
  $('medPreview').onclick=()=>show({id:'preview',elapsed:0,stage:'PREVIEW',options:defaults});
  $('medClose').onclick=()=>close('preview');
  window.refreshMedical();
  if(demo){
    root.insertAdjacentHTML('beforeend',`<div id="medLab" hidden>
      <select aria-label="État EMS">${phases.slice(0,10).map(k=>'<option value="'+k+'">'+labels[k]+'</option>').join('')}</select>
      <select aria-label="Horloge">${[0,78,299,300,600,899,900].map(t=>'<option value="'+t+'">'+clock(t)+'</option>').join('')}</select>
      <select aria-label="Vitesse">${[1,5,10,30,60].map(t=>'<option value="'+t+'">×'+t+'</option>').join('')}</select>
      <button>Réveiller</button><small>Tab · masquer les tests　 Échap · quitter</small></div>`);
    const [stage,time,speed]=$('medLab').querySelectorAll('select');
    function scene(t){
      const k=stage.value;
      rate=+speed.value;
      show({id:'demo',stage:k,elapsed:t,options:defaults,care:phases.indexOf(k)>=5});
    }
    stage.onchange=()=>scene(elapsed());time.onchange=()=>scene(+time.value);speed.onchange=()=>scene(elapsed());
    el('#medLab button').onclick=()=>close('revive');
    window.addEventListener('keydown',e=>{
      if(!current && e.code==='F4'&&!editing&&!e.repeat){
        sim=true;stage.value='EMS_ASSIGNED';time.value=78;speed.value=1;
        put(el('h1'),'Vous êtes inconscient');scene(78);return;
      }
      if(!sim)return;
      if(e.code==='Tab'){e.preventDefault();$('medLab').hidden=!$('medLab').hidden}
      if(e.repeat)return;
      if(e.code==='KeyH'){current.hidden=!current.hidden;stopHold();draw()}
      if(current.hidden)return;
      if(e.code==='KeyG'&&!$('medSignal').hidden){stage.value='EMS_ALERTED';scene(elapsed())}
      if(e.code==='KeyE'&&!$('medReturn').hidden&&!hold){
        $('medReturn').classList.add('pressed');hold=setTimeout(()=>close('hospital'),3000);
      }
    },true);
    window.addEventListener('keyup',e=>{if(e.code==='KeyE')stopHold()});
    window.addEventListener('blur',stopHold);
  }
  window.addEventListener('keydown',e=>{
    if(!current)return;
    if(current.stage==='PREVIEW'&&['Enter','Space'].includes(e.code)){e.preventDefault();close('preview')}
    if(e.code==='Escape'&&(sim||current.stage==='PREVIEW'))close('preview');
    e.stopImmediatePropagation();
  },true);
})();
