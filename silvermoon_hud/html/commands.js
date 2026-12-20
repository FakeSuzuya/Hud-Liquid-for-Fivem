'use strict';
(()=>{
  const root=$('commands'), field=$('cmdText'), list=$('cmdList');
  const history=[];
  let active=false, items=[], matches=[], index=0, offset=0, cursor=0, draft='', timer;
  const samples=[
    ['hudc','Personnaliser son interface'],['hud','Ouvrir les réglages du HUD'],
    ['me','Décrire une action'],['do','Décrire un fait observable'],
    ['id','Voir son identifiant'],['help','Consulter l’aide'],
    ['report','Contacter le staff'],['emote','Jouer une animation']
  ].map(([name,help])=>({name,help}));

  $('commandWidth').onpointerdown=checkpoint;
  $('commandWidth').onkeydown=e=>{if(!e.repeat)checkpoint()};
  $('commandWidth').oninput=e=>{
    prefs.commandWidth=Number(e.target.value);
    slider(e.target);layout();
  };
  $('cmdHome').onclick=()=>{
    checkpoint();
    prefs.modules.commands.x=prefs.modules.commands.y=null;
    layout();
  };

  function draw(){
    const visible=matches.slice(offset,offset+3);
    field.setAttribute('aria-expanded',String(visible.length>0));
    if(visible.length)field.setAttribute('aria-activedescendant','suggestion-'+index);
    else field.removeAttribute('aria-activedescendant');
    list.hidden=!visible.length;
    while(list.children.length>visible.length)list.lastChild.remove();
    visible.forEach(({name,help},i)=>{
      let row=list.children[i];
      if(!row){
        row=document.createElement('div');
        row.setAttribute('role','option');
        row.append(document.createElement('span'),document.createElement('span'));
        list.append(row);
      }
      row.id='suggestion-'+(offset+i);
      row.setAttribute('aria-selected',String(index===offset+i));
      row.firstChild.textContent='/'+name;
      row.lastChild.textContent=help;
    });
  }
  function suggest(){
    const prefix=field.value.match(/^\/([a-z0-9_-]+)$/i)?.[1].toLowerCase();
    matches=prefix && prefs.flags.cmdSuggest && cursor===history.length
      ? items.filter(i=>i.name.startsWith(prefix)).sort((a,b)=>
          (b.name==='hudc')-(a.name==='hudc') || a.name.localeCompare(b.name)) : [];
    index=offset=0;
    draw();
  }
  function open(){
    if(active || editing || !prefs)return;
    clearTimeout(timer);
    active=true;
    items=demo?samples:[];
    draft='';cursor=history.length;
    root.hidden=false;
    root.classList.remove('closing');
    const edge=(1-clamp(data.safe,.8,1))/2;
    positionCommands(innerWidth,innerHeight,Math.min(innerHeight/1080,innerWidth/1420*941/1080),innerWidth*edge,innerHeight*edge);
    field.value='/';
    field.focus({preventScroll:true});
    field.setSelectionRange(1,1);
    suggest();
  }
  function close(){
    active=false;
    field.blur();field.value='';draft='';
    matches=[];items=[];draw();
    root.classList.add('closing');
    const hide=()=>{if(!active&&!editing)root.hidden=true};
    if(root.classList.contains('still'))hide();
    else timer=setTimeout(hide,150);
  }
  function finish(execute){
    const value=execute?field.value.trimEnd():'';
    const item=items.find(i=>'/'+i.name===value.split(' ')[0].toLowerCase());
    close();
    if(demo){
      if(!value||value==='/')return;
      if(!item||/[;\x00-\x1f]/.test(value))return notify('Commande indisponible ou saisie invalide.');
      if(['hud','hudc'].includes(item.name))openEditor('commands');
      else notify('Simulation · /'+item.name);
      remember(value);
    }else{
      post('commandsSubmit',{line:value}).then(r=>{if(r?.ok)remember(value)})
        .catch(()=>post('commandsSubmit',{line:''}).catch(()=>{}));
    }
  }
  // Rien sur disque. Exclure par défaut les textes libres et les commandes métier.
  function remember(value){
    if(!/^\/(?:hudc?|id|help|emote(?: [a-z0-9_-]{1,32})?)$/i.test(value))return;
    if(history[history.length-1]!==value)history.push(value);
    if(history.length>20)history.shift();
  }
  field.addEventListener('input',()=>{
    cursor=history.length;draft='';suggest();
  });
  field.addEventListener('paste',e=>{
    if(/[\r\n\x00]/.test(e.clipboardData.getData('text')))e.preventDefault();
  });
  window.addEventListener('keydown',e=>{
    if(!active){
      if(demo && !editing && !document.body.classList.contains('inComa') && e.code==='KeyT' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey){
        e.stopImmediatePropagation();e.preventDefault();open();
      }
      return;
    }
    e.stopImmediatePropagation();
    if(e.isComposing || !['Escape','Enter','Tab','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Escape'||e.key==='Enter'){
      if(!e.repeat)finish(e.key==='Enter');
      return;
    }
    if(e.key==='Tab'){
      if(matches.length){
        field.value='/'+matches[index].name+' ';
        suggest();
      }
      return;
    }
    const step=e.key==='ArrowUp'?-1:1;
    if(matches.length){
      index=(index+step+matches.length)%matches.length;
      offset=clamp(offset,index-2,index);
      draw();
    }else if(history.length){
      if(cursor===history.length)draft=field.value;
      cursor=clamp(cursor+step,0,history.length);
      field.value=cursor===history.length?draft:history[cursor];
      field.setSelectionRange(field.value.length,field.value.length);
    }
  },true);
  window.addEventListener('keyup',e=>{if(active)e.stopImmediatePropagation()},true);
  window.addEventListener('blur',()=>{if(active)finish(false)});
  window.addEventListener('message',({data:m})=>{
    if(m?.action==='commandsOpen')open();
    if(m?.action==='commandsList' && active){
      items=Array.isArray(m.items)?m.items:[];
      suggest();
    }
    if(m?.action==='commandsReset')history.length=0;
    if(active && ['commandsClose','commandsReset'].includes(m?.action))close();
  });
})();
