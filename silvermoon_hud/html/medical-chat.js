// Chargé dans la NUI du chat Cfx. Le signal est local et ne crée aucun message.
(() => {
  const key='silvermoon:medical:visibility';
  if(window[key])return;
  const css=document.createElement('style');
  css.textContent='.chat-window{visibility:hidden!important;pointer-events:none!important}';
  function handle(event){
    const data=event.data;
    if(data?.type==='ON_UPDATE_THEMES' && !data.themes?.silvermoon_medical){
      css.remove();
      window.removeEventListener('message',handle,true);
      delete window[key];
    }
    // Si le chat Cfx a déjà capté T pendant le chargement, annuler sa saisie.
    if(data?.type==='ON_OPEN'){
      event.stopImmediatePropagation();
      setTimeout(()=>fetch('https://chat/chatResult',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({canceled:true})
      }).catch(()=>{}),60);
      return;
    }
    if(data?.type!=='ON_TEMPLATE_ADD'||data.template?.id!==key)return;
    event.stopImmediatePropagation();
    if(data.template.html==='hide')document.head.append(css);
    else css.remove();
  }
  window[key]=true;
  window.addEventListener('message',handle,true);
})();
