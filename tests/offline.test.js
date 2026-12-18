import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { AUTH_STORAGE_KEY, readOfflineIdentity } from "../src/utils/offlineIdentity.js";
import { readLocalCollection, collectionKey } from "../src/utils/collectionStorage.js";

const uid = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const storedSession = { access_token: "test-only", refresh_token: "test-only", user: { id: uid, user_metadata:{ full_name:"Ana Teste" } } };
const collection = front => ({ decks:[{ id:"geral", name:"Geral" }], cards:[{ id:1, front }] });
const storage = data => ({ getItem: key => data[key] ?? null });

test("offline account uses only the current stored session and keeps guest and other accounts separate", () => {
  const db = storage({
    [AUTH_STORAGE_KEY]:JSON.stringify(storedSession),
    [collectionKey(uid)]:JSON.stringify(collection("A")),
    [collectionKey(other)]:JSON.stringify(collection("B")),
    [collectionKey(null)]:JSON.stringify(collection("Guest")),
  });
  assert.deepEqual(readOfflineIdentity(db), {id:uid,name:"Ana"});
  assert.equal(readLocalCollection(db,readOfflineIdentity(db).id).cards[0].front,"A");
  assert.equal(readLocalCollection(db,null).cards[0].front,"Guest");
  assert.equal(readLocalCollection(db,other).cards[0].front,"B");
});

test("missing, corrupt, expired-away or signed-out session does not select another local account", () => {
  for (const raw of [null,"invalid",JSON.stringify({user:{id:uid}}),JSON.stringify({...storedSession,user:{id:"wrong"}})]) {
    assert.equal(readOfflineIdentity(storage({[AUTH_STORAGE_KEY]:raw})),null);
  }
});

const template = readFileSync(new URL("../scripts/service-worker.js",import.meta.url),"utf8");
const scope = "https://grec100001.github.io/Studia-Cards-app/";
function worker(online = false) {
  const events = new Map(), deleted=[], installed=[], network=[];
  const files = ["index.html","assets/app.js","conta.js?v=cards3"];
  const cache = { addAll: async requests => installed.push(...requests),
    match: async url => files.some(f=>new URL(f,scope).href===url) ? "cached:"+url : undefined };
  const caches = { open:async()=>cache, keys:async()=>["studia-cards-offline-old","studia-cards-offline-test","another-app"], delete:async key=>deleted.push(key) };
  vm.runInNewContext(template.replace("__BUILD_VERSION__","test").replace("__PRECACHE_FILES__",JSON.stringify(files)),{
    URL, Request, Set, caches, self:{registration:{scope},clients:{claim:async()=>{}},addEventListener:(name,fn)=>events.set(name,fn)},
    fetch:async request=>{network.push(request.url);if(!online)throw Error("offline");return "network:"+request.url;},
  });
  const run = (name,request) => {let result;events.get(name)({request,waitUntil:p=>result=p,respondWith:p=>result=p});return result;};
  return {run,installed,deleted,network};
}
const req = (url,mode="navigate",method="GET") => ({url,mode,method});
test("service worker pre-caches only public files, cleans its own versions, and reopens known routes offline",async()=>{
  const w=worker();
  await w.run("install");
  assert.equal(w.installed.length,3);
  assert.ok(w.installed.every(r=>r.credentials==="omit"));
  await w.run("activate");
  assert.deepEqual(w.deleted,["studia-cards-offline-old"]);
  for (const path of ["","study","review/","stats","create","decks"]) {
    assert.equal(await w.run("fetch",req(scope+path)),"cached:"+scope+"index.html");
  }
  assert.equal(await w.run("fetch",req(scope+"conta.js?v=cards3","cors")),"cached:"+scope+"conta.js?v=cards3");
});
test("service worker never caches or intercepts cloud data, OAuth callbacks, unknown files or writes",()=>{
  const w=worker();
  for (const request of [
    req("https://inpgivqtczajzwblonfu.supabase.co/rest/v1/estudos_afn","cors"),req(scope+"?code=example"),
    req(scope+"?error=example"),req(scope+"unknown"),req(scope+"assets/unknown.js","cors"),
    req(scope+"study","navigate","POST"),req("https://grec100001.github.io/another-app/"),
  ]) assert.equal(w.run("fetch",request),undefined);
});
test("online navigation uses the network; scripts are served from the matching build",async()=>{
  const w=worker(true);
  assert.equal(await w.run("fetch",req(scope+"study")),"network:"+scope+"study");
  assert.equal(await w.run("fetch",req(scope+"assets/app.js","cors")),"cached:"+scope+"assets/app.js");
});

const accountScript = readFileSync(new URL("../public/conta.js",import.meta.url),"utf8");
async function accountHarness({ remoteRevision=4, realSession=true, sharedStorage, identity={id:uid,name:"Ana"} }={}) {
  const listeners = new Map(), calls=[], timers=[];
  const node = () => ({hidden:false,open:false,textContent:"",style:{},
    className:"",setAttribute(){},removeAttribute(){},addEventListener(){},append(){},
    replaceChildren(){},showModal(){this.open=true;},close(){this.open=false;},
    focus(){},contains(){return false;},parentElement:{addEventListener(){},contains(){return false;}},
  });
  const dom = new Map(["cards-account","cards-sync","cards-saved","cards-menu","cards-leave","cards-notice","cards-title","cards-options"].map(id=>[id,node()]));
  const saved = sharedStorage || new Map([["cards-sync-base:cards:user:"+uid,JSON.stringify({uid,revision:4})]]);
  const navigator = {onLine:false};
  const data = collection("edited offline");
  let selected=null, authCallback;
  const auth = {getSession:async()=>({data:{session:realSession?{user:{id:uid}}:null},error:null}),
    onAuthStateChange(fn){authCallback=fn;}};
  function from(table){
    calls.push(["table",table]);return {
      select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{revision:remoteRevision,payload:collection("old")},error:null}),
      update(change){calls.push(["update",change]);return this;},single:async()=>({data:{revision:remoteRevision+1},error:null})
    };
  }
  const context=vm.createContext({
    URL,URLSearchParams,Date,JSON,Promise,navigator,location:{search:""},
    localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},
    document:{getElementById:id=>dom.get(id),createElement:node,body:{append(){}},addEventListener(){}},
    window:{addEventListener:(name,fn)=>{if(!listeners.has(name))listeners.set(name,[]);listeners.get(name).push(fn);}},
    setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},setInterval(){},
  });
  vm.runInContext(accountScript,context);
  await context.iniciarConta({app:"cards",home:scope,createClient:()=>({auth,from}),authStorageKey:AUTH_STORAGE_KEY,offlineIdentity:()=>identity,
    snapshot:()=>data,selectAccount:id=>{selected=id;},hasUnsaved:()=>false,relevantStorageKey:()=>false});
  await new Promise(resolve=>setImmediate(resolve));
  authCallback("INITIAL_SESSION",null);
  const fire=async name=>{for(const fn of listeners.get(name)||[])await fn();};
  return {calls,navigator,dom,fire,saved,selected:()=>selected,drain:async()=>{while(timers.length)await timers.shift()();}};
}
test("offline edits stay local and sync after reconnection with the same authenticated account",async()=>{
  const h=await accountHarness();
  assert.equal(h.selected(),uid);
  assert.equal(h.dom.get("cards-sync").textContent,"Sem internet · salvo neste navegador");
  await h.fire("studia-collection-saved");
  assert.equal(h.calls.length,0);
  h.navigator.onLine=true;
  await h.fire("online");
  await h.drain();
  assert.ok(h.calls.some(([kind,change])=>kind==="update" && change.revision===5 && change.payload.cards[0].front==="edited offline"));
  assert.equal(h.dom.get("cards-sync").textContent,"Salvo na nuvem");
});
test("reconnecting without an authenticated session never uploads offline data",async()=>{
  const h=await accountHarness({realSession:false});
  h.navigator.onLine=true;
  await h.fire("online");
  await h.drain();
  assert.equal(h.selected(),null);
  assert.equal(h.calls.length,0);
});
test("offline changes do not overwrite a newer cloud revision",async()=>{
  const h=await accountHarness({remoteRevision:5});
  h.navigator.onLine=true;
  await h.fire("online");
  await h.drain();
  assert.equal(h.calls.filter(([kind])=>kind==="update").length,0);
  assert.match(h.dom.get("cards-sync").textContent,/comparar versões/);
});

test("welcome is personalized and appears only once a day for each local profile",async()=>{
  const first = await accountHarness();
  assert.equal(first.dom.get("cards-notice").open,true);
  assert.equal(first.dom.get("cards-title").textContent,"Bem-vindo, Ana!");
  const repeated = await accountHarness({sharedStorage:first.saved});
  assert.equal(repeated.dom.get("cards-notice").open,false);
  const guest = await accountHarness({sharedStorage:first.saved,identity:null,realSession:false});
  assert.equal(guest.dom.get("cards-title").textContent,"Bem-vindo!");
  assert.equal(guest.dom.get("cards-notice").open,true);
  const guestAgain = await accountHarness({sharedStorage:first.saved,identity:null,realSession:false});
  assert.equal(guestAgain.dom.get("cards-notice").open,false);
  for (const key of first.saved.keys()) if (key.startsWith("studia-cards:boas-vindas:")) first.saved.set(key,"2000-1-1");
  const nextDay = await accountHarness({sharedStorage:first.saved});
  assert.equal(nextDay.dom.get("cards-notice").open,true);
});
