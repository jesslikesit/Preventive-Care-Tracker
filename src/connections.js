import {useEffect,useRef,useState} from "react";
import {providers} from "./sampleApi.js";

// Each provider owns its own encrypted record. The browser holds the
// non-exportable wrapping key. This does not protect against same-origin scripts.
async function record(id,operation,value){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open("care.connections",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("profiles");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction("profiles",operation==="get"?"readonly":"readwrite");
      const store=tx.objectStore("profiles");
      const req=operation==="put"?store.put(value,id):store[operation](id);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}

const encode=value=>new TextEncoder().encode(value);
async function storeProfile(id,profile){
  const secret=await crypto.subtle.generateKey({name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encode(id)},secret,encode(JSON.stringify(profile)));
  await record(id,"put",{secret,iv,data});
}
async function loadProfile(id){
  const entry=await record(id,"get");
  if(!entry)return null;
  const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:entry.iv,additionalData:encode(id)},entry.secret,entry.data);
  return JSON.parse(new TextDecoder().decode(data));
}
const blank=id=>({key:"",model:providers[id].model});
export function useConnections(){
  const [id,setId]=useState(()=>{
    try{
      const saved=localStorage.getItem("care.provider");
      if(Object.hasOwn(providers,saved))return saved;
    }catch{/* Private browsing may block preferences. */}
    return "opencode";
  });
  const [profiles,setProfiles]=useState({});
  const [pending,setPending]=useState(false);
  const revision=useRef(0);
  const profile=profiles[id]??blank(id);
  const ready=!!profiles[id];
  function update(target,values){
    setProfiles(all=>({...all,[target]:values}));
  }
  useEffect(()=>{
    if(ready)return;
    let cancelled=false;
    loadProfile(id).then(saved=>{
      if(!cancelled)update(id,saved?{...saved,saved:true}:blank(id));
    }).catch(()=>{
      if(!cancelled)update(id,{...blank(id),warning:"Couldn’t load saved settings. Check browser storage."});
    });
    return ()=>{cancelled=true;};
  },[id,ready]);
  function select(next){
    setId(next);
    try{localStorage.setItem("care.provider",next);}catch{/* Keep session selection. */}
  }
  function edit(values){
    revision.current++;
    update(id,{...profile,...values,saved:false,warning:""});
  }
  async function persist(remove=false){
    if(pending||!ready)return;
    const version=revision.current;
    const clean={key:profile.key.trim(),model:profile.model.trim(),baseUrl:profile.baseUrl?.trim()};
    setPending(true);
    try{
      if(remove)await record(id,"delete");
      else await storeProfile(id,clean);
      if(version===revision.current)update(id,remove?blank(id):{...clean,saved:true});
    }catch{
      update(id,{...profile,warning:remove?"Couldn’t delete this key. Clear site data to remove it.":"Couldn’t save on this device. Settings are temporary."});
    }finally{setPending(false);}
  }
  return {id,profile,ready,pending,select,edit,persist};
}
