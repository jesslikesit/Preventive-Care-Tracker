import React,{useEffect,useRef,useState} from "react";
import {extract} from "../server/extract.mjs";
import {providers,requestDescription} from "./sampleApi.js";
import {references} from "./reference.js";

function validEndpoint(value){
  try{
    const url=new URL(value);
    return url.protocol==="https:"&&!url.username&&!url.password&&!url.search&&!url.hash&&!url.pathname.endsWith("/chat/completions");
  }catch{return false;}
}

export function OpenCode({connection,mode,text,busy,setBusy,onResult,onSample}){
  const {id,profile:settings,select,edit,persist,ready,pending}=connection;
  const {name,direct}=providers[id];
  const baseUrl=settings.baseUrl?.trim()??"";
  const disabled=busy||pending||!ready;
  const key=settings.key.trim(),model=settings.model.trim();
  const [message,setMessage]=useState("");
  const active=useRef(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  function valid(){
    if(direct&&!validEndpoint(baseUrl)){
      setMessage("Enter the official HTTPS API base URL without /chat/completions.");return false;
    }
    if(!/^[!-~]{1,512}$/.test(key)||!/^[-\w./:]{1,120}$/.test(model)){
      setMessage(`Enter your ${name} key and model ID.`);return false;
    }
    return true;
  }
  async function send(action){
    const local=action==="local",sample=action!=="extract";
    if(disabled||(!local&&!valid()))return;
    const controller=new AbortController();
    active.current=controller;
    setBusy(true);
    setMessage("");
    try{
      let result;
      if(direct&&!local){
        const config={baseUrl,key,model,mode,text};
        result=sample?{description:await requestDescription(config)}:await extract(config);
      }else{
        const route=local?"/api/quick-entry-test":sample?"/api/opencode-sample":"/api/opencode-extract";
        if(!local){
          const check=await fetch(route,{
            method:"HEAD",cache:"no-store",redirect:"error",credentials:"omit",
            signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)]),
          });
          if(!check.ok||check.headers.get("X-Care-API")!=="providers-v1"){
            setMessage("Open the updated Cloudflare preview to use AI review. No text was sent.");
            return;
          }
        }
        const response=await fetch(route,{
          method:"POST",cache:"no-store",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(26000)]),
          headers:local?{"X-Care-API-Test":"sample"}:{
            "Content-Type":"application/json","X-Care-API-Test":sample?"sample":"extract",
            "X-Care-Provider":id,"X-Care-Model":model,Authorization:"Bearer "+key,
          },
          body:sample?undefined:JSON.stringify({mode,text}),
        });
        result=await response.json();
        if(!response.ok){setMessage(result.error||"Request failed. Check your connection.");return;}
      }
      if(controller.signal.aborted)return;
      if(!local&&!settings.saved)await persist();
      if(controller.signal.aborted)return;
      if(sample)onSample(result.description);
      else onResult(result);
    }catch(error){
      if(!controller.signal.aborted)setMessage(direct
        ?`Check the ${name} URL, model and key. This API must allow browser requests.`
        :`Couldn’t reach ${name}. Check your connection and try the Cloudflare app.`);
    }finally{
      setBusy(false);
    }
  }
  return <details className="form-details ai-panel" open={mode==="note"||undefined}>
    <summary>AI settings · {name}</summary>
    <div className="ai-controls">
      <label>Provider<select disabled={disabled} value={id} onChange={e=>{setMessage("");select(e.target.value);}}>
        {Object.entries(providers).map(([value,p])=><option value={value} key={value}>{p.name}</option>)}
      </select></label>
      {direct&&<>
        <p className="muted">Use only the official OpenUncensored API address. Requires browser access and Chat Completions support.</p>
        <label>API base URL<input type="url" autoComplete="off" spellCheck={false} readOnly={disabled||!!key}
          value={settings.baseUrl??""} onChange={e=>edit({baseUrl:e.target.value})}/></label>
      </>}
      <label>API key<input type="password" maxLength={512} autoComplete="off" spellCheck={false} readOnly={disabled}
        value={settings.key} onChange={e=>{setMessage("");edit({key:e.target.value});}}/></label>
      <label>Model ID<input maxLength={120} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={disabled}
        value={settings.model} onChange={e=>{setMessage("");edit({model:e.target.value});}}/></label>
      <p className="muted" role="status">{settings.warning||(settings.saved?"Saved in this browser.":"Saves here after a successful request. Use a private device.")}</p>
      {!settings.saved&&<button type="button" className="button secondary" disabled={disabled||!key} onClick={()=>{setMessage("");if(valid())persist();}}>Save key and model</button>}
      {(settings.saved||key||settings.warning)&&<button type="button" className="button secondary" disabled={disabled} onClick={()=>{setMessage("");persist(true);}}>Forget key</button>}
      <p><strong>Fictional examples only.</strong> Sending shares the full {mode==="note"?"note":"description"} and key with {name}{direct?" at "+baseUrl:" through this app’s server"}. AI can make mistakes.</p>
      <button className="button primary" type="button" disabled={disabled||!text.trim()} onClick={()=>send("extract")}>
        {busy?"Working…":mode==="note"?"Send note for order review":"Send description to "+name}
      </button>
      {onSample&&<>
        <button className="button secondary" type="button" disabled={disabled} onClick={()=>send("sample")}>Run fictional sample</button>
        {import.meta.env.DEV&&id==="opencode"&&<button className="button secondary" type="button" disabled={disabled} onClick={()=>send("local")}>Use local server settings</button>}
      </>}
      {message&&<p role="alert">{message}</p>}
    </div>
  </details>;
}

export function PreviousNote({connection,add}){
  const [text,setText]=useState("");
  const [busy,setBusy]=useState(false);
  const [items,setItems]=useState(null);
  const [selected,setSelected]=useState([]);
  const [error,setError]=useState("");
  function reset(value){
    setText(value);setItems(null);setSelected([]);setError("");
  }
  async function upload(event){
    const file=event.target.files[0];
    event.target.value="";
    if(!file)return;
    setBusy(true);
    try{
      if(file.size>48000||!file.name.toLowerCase().endsWith(".txt"))throw new Error();
      const value=await file.text();
      if(value.length>12000||value.includes("\0"))throw new Error();
      reset(value);
    }catch{setError("Use a plain .txt file up to 12,000 characters.");}
    finally{setBusy(false);}
  }
  return <div className="ai-controls">
    <label>Paste previous note
      <textarea rows="6" autoComplete="off" spellCheck={false} value={text} readOnly={busy}
        placeholder="Fictional example only. Plan to repeat TSH after dose change."
        onChange={e=>reset(e.target.value)}/>
    </label>
    <label>Or load a text file<input type="file" accept=".txt,text/plain" disabled={busy} onChange={upload}/></label>
    {error&&<p role="alert">{error}</p>}
    {text.length>12000?<p role="alert">Shorten the note to 12,000 characters.</p>:
      <OpenCode {...{connection,text,busy,setBusy}} mode="note" onResult={result=>{setItems(result.items);setSelected([]);}}/>}
    {items&&<div className="ai-controls" role="status">
      <strong>{items.length?"Check each suggestion against the note":"No matching plans found. Check the note manually."}</strong>
      {!!items.length&&<>
        <p className="muted">Up to six possible follow-ups. Selected items go on the checklist. Nothing is ordered or marked complete.</p>
        {items.map(({id,quote})=><label key={id} className="checkbox-line">
          <input type="checkbox" checked={selected.includes(id)} onChange={e=>setSelected(e.target.checked?[...selected,id]:selected.filter(v=>v!==id))}/>
          <span>{references.find(r=>r.id===id).title}<br/><small>“{quote}”</small></span>
        </label>)}
        <button type="button" className="button primary" disabled={busy||!selected.length} onClick={()=>add(selected)}>Add selected to checklist</button>
      </>}
    </div>}
  </div>;
}
