const cardsProject = { url: 'https://inpgivqtczajzwblonfu.supabase.co', publishableKey: 'sb_publishable_uJQI16uBpsY6p3JkN0AVRw_108fYIxB' };

async function iniciarConta({app, snapshot, apply, describe, home, selectAccount, guestSnapshot, importGuest, hasUnsaved, relevantStorageKey, createClient, authStorageKey, offlineIdentity}) {
  if (!cardsProject.url || !cardsProject.publishableKey) return;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cardsProject.url) ||
      !cardsProject.publishableKey.startsWith('sb_publishable_')) return;
  if(!document.getElementById('cards-account')){
    const observer=new MutationObserver(()=>{
      if(document.getElementById('cards-account')){
        observer.disconnect();
        iniciarConta({app,snapshot,apply,describe,home,selectAccount,guestSnapshot,importGuest,hasUnsaved,relevantStorageKey, createClient, authStorageKey, offlineIdentity});
      }
    });
    observer.observe(document.getElementById('root'),{childList:true,subtree:true});
    return;
  }
  const panel = document.createElement('dialog');
  panel.style.cssText='margin:auto;padding:20px;max-width:min(440px,94vw);border-radius:14px;background:white;color:#152a31;line-height:1.5';
  panel.className='cards-dialog';
  panel.setAttribute('aria-label','Conta do Studia Cards');
  document.body.append(panel);
  const note=document.createElement('p');
  note.setAttribute('role','status');
  function button(label,action){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.style.cssText='cursor:pointer;margin:6px 6px 6px 0;padding:8px 12px;background:#4f46e5;color:white;border-radius:8px';
    b.onclick=async()=>{
      b.disabled=true;
      try {await action();}
      catch {note.textContent='Operação interrompida. Verifique a conexão e confira as versões antes de tentar novamente.';}
      finally {b.disabled=false;}
    };
    return b;
  }
  function showLoginHeader(){
    const ns='http://www.w3.org/2000/svg';
    const cloud=document.createElementNS(ns,'svg');
    for(const [key,value] of Object.entries({'aria-hidden':'true',width:'46',height:'46',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round'}))cloud.setAttribute(key,value);
    cloud.style.cssText='display:block;margin-bottom:12px;color:inherit';
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d','M6 18a5 5 0 0 1-1-9.9A7 7 0 0 1 18.5 10 4 4 0 0 1 18 18M12 21V11m-4 4 4-4 4 4');
    cloud.append(path);
    const title=document.createElement('h2');
    title.textContent='Salve seu progresso na nuvem';
    title.style.cssText='font-size:1.5rem;line-height:1.2;font-weight:700;margin:0 0 12px';
    panel.prepend(cloud,title);
  }
  const close=button('Fechar',()=>panel.close());
  const returning=new URLSearchParams(location.search).has('code');
  // The SDK is bundled by Vite, so a new offline window does not depend on a CDN.
  const ready=Promise.resolve().then(()=>createClient(cardsProject.url,cardsProject.publishableKey,{
    auth:{storageKey:authStorageKey,flowType:'pkce'}
  })).catch(()=>null);
  const checkedResult=({data,error})=>{if(error)throw error;return data};
  const status=document.getElementById('cards-sync');
  const account=document.getElementById('cards-account');
  const legacyBaseKey='cards-sync-base:'+app;
  const baseKey=uid=>legacyBaseKey+':user:'+encodeURIComponent(uid);
  function readBase(uid) {
    const scoped=JSON.parse(localStorage.getItem(baseKey(uid))||'null');
    if(scoped?.uid===uid)return scoped;
    const previous=JSON.parse(localStorage.getItem(legacyBaseKey)||'null');
    return previous?.uid===uid?previous:null;
  }
  let active=null, busy=false, queued=false, last='', retry=0;
  const empty=data=>!data.cards.length && data.decks.length===1 && data.decks[0].id==='geral' && data.decks[0].name==='Geral';
  // PostgreSQL jsonb can reorder the properties of each card.
  const encode=data=>JSON.stringify(data,(_,v)=>v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
  function show(message){
    const footer=document.getElementById('cards-saved');
    if(footer){footer.textContent='Coleção salva neste navegador'; footer.style.display=active?'none':'';}
    if(status && status.textContent!==message)status.textContent=message;
  }
  function remember(uid,revision,data){
    localStorage.setItem(baseKey(uid),JSON.stringify({uid,revision}));
    last=encode(data);
    retry=0;
    show(encode(snapshot())===last?'Salvo na nuvem':'Envio pendente · nova tentativa automática');
  }
  function conflict(){
    retry=Infinity;
    show('Sincronização pausada · comparar versões');
  }
  async function save(db){
    const uid=active;
    if(!uid || hasUnsaved())return;
    if(navigator.onLine===false){
      show('Sem internet · salvo neste navegador');
      return;
    }
    if(Date.now()<retry)return;
    if(busy){queued=true;return;}
    busy=true;
    try {
      // The offline account is for local data only. Do not contact the table
      // until the SDK has recovered the same authenticated session.
      const session=checkedResult(await db.auth.getSession()).session;
      if(active!==uid || session?.user.id!==uid)return;
      const data=snapshot(), encoded=encode(data);
      if(encoded===last){
        if(status.textContent==='Salvando…'||status.textContent.startsWith('Envio pendente')||status.textContent.startsWith('Sem internet')){
          show(!empty(data)?'Salvo na nuvem':'Salvamento automático ativo');
        }
        return;
      }
      const base=readBase(uid);
      if(base && base.uid!==uid)return conflict();
      show('Salvando…');
      const remote=checkedResult(await db.from('estudos_afn').select('payload,revision')
        .eq('owner',uid).eq('app',app).maybeSingle());
      if(active!==uid || encode(snapshot())!==encoded)return;
      if(remote && encode(remote.payload)===encoded){
        remember(uid,remote.revision,data);
        return;
      }
      if((remote?.revision??0)!==(base?.revision??0) || (remote && empty(data)))return conflict();
      if(!remote && empty(data)){
        last=encoded;
        show(guestSnapshot && !empty(guestSnapshot())?'Coleção sem login disponível · comparar versões':'Salvamento automático ativo');
        return;
      }
      if(checkedResult(await db.auth.getSession()).session?.user.id!==uid ||
         active!==uid || encode(snapshot())!==encoded)return;
      const table=db.from('estudos_afn');
      const change=remote?table.update({payload:data,revision:remote.revision+1})
        .eq('owner',uid).eq('app',app).eq('revision',remote.revision)
        :table.insert({owner:uid,app,payload:data});
      const saved=checkedResult(await change.select('revision').single());
      if(active===uid)remember(uid,saved.revision,data);
    } catch {
      if(active===uid){
        retry=Date.now()+15000;
        show('Envio pendente · nova tentativa automática');
      }
    } finally {
      busy=false;
      if(queued){queued=false;setTimeout(()=>save(db),200);}
    }
  }
  ready.then(db=>{
    if(!db)return;
    let timer;
    function schedule(){
      clearTimeout(timer);
      timer=setTimeout(()=>save(db),600);
    }
    window.addEventListener('studia-collection-saved',()=>{
      if(active && retry!==Infinity){
        if(navigator.onLine===false)show('Sem internet · salvo neste navegador');
        else {show('Salvando…');schedule();}
      }
    });
    window.addEventListener('storage',e=>{if(active && relevantStorageKey(e.key,active))schedule();});
    document.addEventListener('visibilitychange',()=>save(db));
    window.addEventListener('offline',()=>{if(active && retry!==Infinity)show('Sem internet · salvo neste navegador');});
    window.addEventListener('online',async()=>{
      try {
        const session=checkedResult(await db.auth.getSession()).session;
        applySession('RECONNECTED',session);
        if(retry!==Infinity)retry=0;
        schedule();
      } catch {
        if(active && retry!==Infinity){ retry=Date.now()+15000; show('Envio pendente · nova tentativa automática'); }
      }
    });
    setInterval(()=>{if(active && retry>0 && retry!==Infinity && !document.hidden)save(db);},4000);
    if(status){
      status.title='Ver detalhes da sincronização';
      status.onclick=showDetails;
    }
  });
  async function open(){
    panel.replaceChildren(note,close);
    if(!panel.open)panel.showModal();
    if(navigator.onLine===false){
      note.textContent='Sem internet. Continue estudando neste navegador; a conta e a nuvem precisam de conexão.';
      return;
    }
    note.textContent='Consultando conta…';
    const db=await ready;
    if(!db){note.textContent='Conta indisponível. Você pode continuar estudando localmente.';return;}
    const session=checkedResult(await db.auth.getSession()).session;
    if(!session){
      showLoginHeader();
      note.textContent='Faça login para salvar seu progresso automaticamente e sincronizá-lo com outros dispositivos.';
      panel.insertBefore(button('Entrar com Google',async()=>{
        if(hasUnsaved()) {note.textContent='Exporte o progresso não salvo antes de entrar.';return;}
        const redirectTo=new URL(home,location.origin);
        if(location.pathname===redirectTo.pathname && location.search.includes('afn=')){
          sessionStorage.setItem('cards-voltar',location.search);
        }
        checkedResult(await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectTo.href}}));
      }),close);
      return;
    }
    const uid=session.user.id;
    const label=session.user.email||'Conta Google';

    const query=()=>db.from('estudos_afn').select('payload,revision').eq('owner',uid).eq('app',app).maybeSingle();
    const remote=checkedResult(await query());
    const local=snapshot();
    if(active!==uid || !panel.open)return;
    const info=document.createElement('div');
    info.className='cards-info';
    function summary(title,data){
      const box=document.createElement('section');
      const heading=document.createElement('h3');
      heading.textContent=title;
      box.append(heading);
      if(!data)box.append('Sem cópia');
      else {
        for(const [name,total] of [['Baralhos',data.decks.length],['Cartões',data.cards.length]]){
          const row=document.createElement('div'), value=document.createElement('strong');
          value.textContent=String(total);
          row.append(name,value);
          box.append(row);
        }
      }
      info.append(box);
    }
    summary('Neste aparelho',local);
    summary('Na nuvem',remote?.payload);
    const hint=document.createElement('small');
    hint.textContent='A coleção inclui os cartões, as observações, as imagens anexadas e o histórico de revisão.';
    info.append(hint);
    panel.prepend(info);
    note.textContent=retry===Infinity?'Escolha qual versão manter.':status.textContent;
    const unchanged=async()=>{
      if(hasUnsaved() || checkedResult(await db.auth.getSession()).session?.user.id!==uid ||
         active!==uid || encode(snapshot())!==encode(local))throw Error('Atualize a comparação');
    };
    if(guestSnapshot && importGuest && !empty(guestSnapshot())) {
      panel.insertBefore(button('Importar coleção sem login',async()=>{
        if(!confirm('Copiar a coleção sem login para '+label+'? Os cartões poderão ser sincronizados nesta conta. A cópia original será mantida.'))return;
        await unchanged();
        importGuest(uid);
        panel.close();
        if(retry===Infinity)show('Sincronização pausada · comparar versões');
        else setTimeout(()=>save(db),0);
      }),close);
    }
    const send=button('Manter versão deste aparelho',async()=>{
      if(!confirm('Enviar '+describe(local)+' para '+label+'? '+(remote?'Isso substitui a cópia na nuvem.':'')))return;
      await unchanged();
      const table=db.from('estudos_afn');
      const change=remote?table.update({payload:local,revision:remote.revision+1})
        .eq('owner',uid).eq('app',app).eq('revision',remote.revision)
        :table.insert({owner:uid,app,payload:local});
      const saved=checkedResult(await change.select('revision').single());
      if(active!==uid)return;
      remember(uid,saved.revision,local);
      panel.replaceChildren(note,close);
      note.textContent='Cópia enviada. No outro aparelho, clique no status de sincronização e escolha “Receber neste aparelho”.';
    });
    if(retry===Infinity)panel.insertBefore(send,close);
    if(remote && encode(remote.payload)!==encode(local))panel.insertBefore(button('Receber neste aparelho',async()=>{
      if(!confirm('Substituir os dados locais deste aplicativo pelos da conta '+label+'? Uma cópia anterior ficará neste navegador.'))return;
      if(checkedResult(await query())?.revision!==remote.revision)throw Error('Versão alterada');
      await unchanged();
      localStorage.setItem('cards-anterior-'+app+':user:'+encodeURIComponent(uid),encode(local));
      apply(remote.payload,uid);
      remember(uid,remote.revision,remote.payload);
      location.reload();
    }),close);
  }
  const menu=document.getElementById('cards-menu');
  const leave=document.getElementById('cards-leave');
  function toggleMenu(visible){
    menu.hidden=!visible;
    if(active)account.setAttribute('aria-expanded',String(visible));
    else account.removeAttribute('aria-expanded');
  }
  function showDetails(){
    toggleMenu(false);
    open().catch(()=>note.textContent='Não foi possível consultar a conta. Verifique a conexão.');
  }
  account.hidden=false;
  account.onclick=()=>{
    document.getElementById('cards-options')?.removeAttribute('open');
    if(active)toggleMenu(menu.hidden);
    else showDetails();
  };
  document.addEventListener('click',e=>{
    if(!menu.hidden && !account.parentElement.contains(e.target))toggleMenu(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !menu.hidden){toggleMenu(false);account.focus();}
  });
  account.parentElement.addEventListener('focusout',e=>{
    if(e.relatedTarget && !account.parentElement.contains(e.relatedTarget))toggleMenu(false);
  });
  leave.onclick=async()=>{
    leave.disabled=true;
    try{
      const db=await ready;
      if(hasUnsaved()){show('Exporte o progresso não salvo antes de sair');return;}
      await save(db);
      if((busy || encode(snapshot())!==last) &&
        !confirm('Há alterações sem confirmação na nuvem. Sair e manter a cópia local separada para esta conta neste navegador?'))return;
      checkedResult(await db.auth.signOut({scope:'local'}));
      toggleMenu(false);
      account.focus();
    }catch{if(active)show('Não foi possível sair. Tente novamente.');}
    finally{leave.disabled=false;}
  };
  const welcomeShown=new Map();
  function showWelcome(uid,name){
    const notice=document.getElementById('cards-notice');
    const title=document.getElementById('cards-title');
    if(!notice || !title || panel.open || notice.open)return;
    const now=new Date();
    const today=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
    const key='studia-cards:boas-vindas:'+(uid?'user:'+encodeURIComponent(uid):'guest');
    if(welcomeShown.get(key)===today)return;
    try{if(localStorage.getItem(key)===today)return;}catch{}
    title.textContent=uid && name && name!=='Conta'?'Bem-vindo, '+name.toLocaleUpperCase('pt-BR')+'!':'Bem-vindo!';
    notice.showModal();
    welcomeShown.set(key,today);
    try{localStorage.setItem(key,today);}catch{}
  }
  function applySession(event,session) {
    const cached=(!session && event!=='SIGNED_OUT' && event!=='RECONNECTED')?offlineIdentity():null;
    const uid=session?.user.id||cached?.id||null;
    if(session && uid && returning){
      const search=sessionStorage.getItem('cards-voltar');
      sessionStorage.removeItem('cards-voltar');
      if(search?.startsWith('?afn='))location.replace(home+search);
    }
    if(uid!==active || event==='OFFLINE_LOCAL'){
      active=uid;
      selectAccount(uid);
      toggleMenu(false);
      if(panel.open)panel.close();
      retry=0;
      last='';
      show(uid?(navigator.onLine===false?'Sem internet · salvo neste navegador':'Verificando progresso…'):'');
      if(status)status.hidden=!uid;
      if(uid && navigator.onLine!==false)ready.then(db=>{if(db)setTimeout(()=>save(db),0);});
    }
    const fullName=session?.user.user_metadata?.full_name;
    const name=typeof fullName==='string'?fullName.trim().split(/\s+/)[0]:'';
    if(account){
      account.textContent=uid?(name||session?.user.email?.split('@')[0]||cached?.name||'Conta').toLocaleUpperCase('pt-BR'):'Login';
      account.title=uid?'Menu da conta':'Entrar com Google';
      if(uid)account.removeAttribute('aria-haspopup');
      else account.setAttribute('aria-haspopup','dialog');
    }
    if(event==='INITIAL_SESSION' || event==='OFFLINE_LOCAL' || (uid && event==='SIGNED_IN')){
      showWelcome(uid,name||cached?.name||session?.user.email?.split('@')[0]||'');
    }
  }
  if(navigator.onLine===false)applySession('OFFLINE_LOCAL',null);
  window.addEventListener('storage',e=>{
    if(e.key===authStorageKey && active && offlineIdentity()?.id!==active && navigator.onLine===false){
      applySession('SIGNED_OUT',null);
    }
  });
  ready.then(db=>{if(db)db.auth.onAuthStateChange(applySession);else showWelcome(active,offlineIdentity()?.name);});
}

