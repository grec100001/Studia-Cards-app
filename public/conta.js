// Same origin and storage key on both GitHub Pages sites. Public settings only.
const projetoAFN = { url: '', publishableKey: '' };

async function iniciarConta({app, snapshot, apply, describe, home}) {
  if (!projetoAFN.url || !projetoAFN.publishableKey) return;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projetoAFN.url) ||
      !projetoAFN.publishableKey.startsWith('sb_publishable_')) return;
  const panel = document.createElement('dialog');
  panel.style.cssText='margin:auto;padding:20px;max-width:min(440px,94vw);border-radius:14px;background:white;color:#152a31;line-height:1.5';
  document.body.append(panel);
  const note=document.createElement('p');
  note.setAttribute('role','status');
  function button(label,action){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.style.cssText='cursor:pointer;margin:6px 6px 6px 0;padding:8px 12px;background:#16534f;color:white;border-radius:8px';
    b.onclick=async()=>{
      b.disabled=true;
      try {await action();}
      catch {note.textContent='Operação interrompida. Verifique a conexão e confira as versões antes de tentar novamente.';}
      finally {b.disabled=false;}
    };
    return b;
  }
  const close=button('Fechar',()=>panel.close());
  const script=document.createElement('script');
  script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/dist/umd/supabase.js';
  script.crossOrigin='anonymous';
  script.integrity='sha384-g8TQpKstPpyDTjwOLNQvGR++9KAGGvtxWv+P5XmDd3QZQx1jie8r1hx0gVpD+cdb';
  const ready=new Promise(resolve=>{
    script.onload=()=>resolve(window.supabase.createClient(projetoAFN.url,projetoAFN.publishableKey,{
      auth:{storageKey:'afn-studia-auth-v1',flowType:'pkce'}
    }));
    script.onerror=()=>resolve(null);
  });
  document.head.append(script);
  const checkedResult=({data,error})=>{if(error)throw error;return data};
  async function open(){
    panel.replaceChildren(note,close);
    if(!panel.open)panel.showModal();
    note.textContent='Consultando conta…';
    const db=await ready;
    if(!db){note.textContent='Conta indisponível. Você pode continuar estudando localmente.';return;}
    const session=checkedResult(await db.auth.getSession()).session;
    if(!session){
      note.textContent='Use a mesma conta nos dois aplicativos. O envio dos dados é opcional.';
      panel.prepend(button('Entrar com Google',async()=>{
        const redirectTo=new URL(home,location.origin);
        if(location.pathname===redirectTo.pathname && location.search.includes('afn=')){
          sessionStorage.setItem('afn-voltar',location.search);
        }
        checkedResult(await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectTo.href}}));
      }));
      return;
    }
    const uid=session.user.id;
    const label=session.user.email||'Conta Google';
    const leave=button('Sair',async()=>{
      checkedResult(await db.auth.signOut({scope:'local'}));
      panel.replaceChildren(note,close);
      note.textContent='Sessão encerrada. A cópia local continua neste navegador.';
    });
    panel.prepend(leave);
    const query=()=>db.from('estudos_afn').select('payload,revision').eq('owner',uid).eq('app',app).maybeSingle();
    const remote=checkedResult(await query());
    const local=snapshot();
    note.textContent=label+' · Neste navegador: '+describe(local)+'. Nuvem: '+
      (remote?describe(remote.payload):'sem cópia')+'. Sair mantém os dados locais neste aparelho.';
    const unchanged=async()=>{
      if(checkedResult(await db.auth.getSession()).session?.user.id!==uid ||
         JSON.stringify(snapshot())!==JSON.stringify(local))throw Error('Atualize a comparação');
    };
    const send=button('Enviar para a nuvem',async()=>{
      if(!confirm('Enviar '+describe(local)+' para '+label+'? '+(remote?'Isso substitui a cópia na nuvem.':'')))return;
      await unchanged();
      const table=db.from('estudos_afn');
      const change=remote?table.update({payload:local,revision:remote.revision+1})
        .eq('owner',uid).eq('app',app).eq('revision',remote.revision)
        :table.insert({owner:uid,app,payload:local});
      checkedResult(await change.select('revision').single());
      panel.replaceChildren(note,close);
      note.textContent='Cópia enviada. No outro aparelho, abra Conta e escolha receber.';
    });
    panel.insertBefore(send,leave);
    if(remote)panel.insertBefore(button('Receber neste aparelho',async()=>{
      if(!confirm('Substituir os dados locais deste aplicativo pelos da conta '+label+'? Uma cópia anterior ficará neste navegador.'))return;
      if(checkedResult(await query())?.revision!==remote.revision)throw Error('Versão alterada');
      await unchanged();
      localStorage.setItem('afn-anterior-'+app,JSON.stringify(local));
      apply(remote.payload);
      location.reload();
    }),leave);
  }
  function bind(){
    const trigger=document.getElementById('conta-afn');
    if(!trigger)return;
    trigger.hidden=false;
    trigger.onclick=()=>{
      trigger.closest('details')?.removeAttribute('open');
      open().catch(()=>note.textContent='Não foi possível consultar a conta. Verifique o projeto e a conexão.');
    };
  }
  bind();
  new MutationObserver(bind).observe(document.body,{childList:true,subtree:true});
  if(new URLSearchParams(location.search).has('code')){
    const db=await ready;
    if(db && (await db.auth.getSession()).data.session){
      const search=sessionStorage.getItem('afn-voltar');
      sessionStorage.removeItem('afn-voltar');
      if(app==='cards' && search?.startsWith('?afn='))location.replace(home+search);
      else document.getElementById('conta-afn')?.click();
    }
  }
}
