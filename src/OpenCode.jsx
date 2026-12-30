import React,{useEffect,useRef,useState} from "react";
import {openCodeGoDefaultModel,runOpenCodeSample} from "./sampleApi.js";
import {references} from "./reference.js";

export const emptyConnection={key:"",model:openCodeGoDefaultModel};

export function OpenCode({connection,mode,text,busy,setBusy,onResult,onSample}){
  const [settings,change]=connection;
  const key=settings.key.trim(),model=settings.model.trim();
  const [message,setMessage]=useState("");
  const active=useRef(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function send(action){
    if(busy)return;
    if(action!=="local"&&(!key||!model)){
      setMessage("Enter your OpenCode Go key and model ID.");return;
    }
    const controller=new AbortController();
    active.current=controller;
    setBusy(true);
    setMessage("");
    try{
      if(action==="sample"){
        const description=await runOpenCodeSample(key,model);
        if(!controller.signal.aborted)onSample(description);
        return;
      }
      const local=action==="local";
      if(!local){
        const check=await fetch("/api/opencode-extract",{
          method:"HEAD",cache:"no-store",redirect:"error",credentials:"omit",
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)]),
        });
        if(!check.ok||check.headers.get("X-Care-API")!=="opencode-go"){
          setMessage("Open the Cloudflare app to use AI review. No text was sent.");
          return;
        }
      }
      const response=await fetch(local?"/api/quick-entry-test":"/api/opencode-extract",{
        method:"POST",cache:"no-store",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(26000)]),
        headers:local?{"X-Care-API-Test":"sample"}:{
          "Content-Type":"application/json","X-Care-API-Test":"extract",
          "X-Care-Model":model,Authorization:"Bearer "+key,
        },
        body:local?undefined:JSON.stringify({mode,text}),
      });
      const result=await response.json();
      if(controller.signal.aborted)return;
      if(!response.ok){setMessage(result.error||"Request failed. Check your connection.");return;}
      if(local)onSample(result.description);
      else onResult(result);
    }catch(error){
      if(!controller.signal.aborted)setMessage(error.publicMessage||"Could not connect. Check your internet and use the Cloudflare app.");
    }finally{
      setBusy(false);
    }
  }
  return <details className="form-details ai-panel" open={mode==="note"||undefined}>
    <summary>OpenCode Go</summary>
    <div className="ai-controls">
      <label>API key<input type="password" maxLength={512} autoComplete="off" spellCheck={false} readOnly={busy}
        value={settings.key} onChange={e=>change({...settings,key:e.target.value})}/></label>
      <label>Model ID<input maxLength={120} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={busy}
        value={settings.model} onChange={e=>change({...settings,model:e.target.value})}/></label>
      <p className="muted">Key kept in memory until lock or New Patient. {key&&<button type="button" disabled={busy} onClick={()=>change(emptyConnection)}>Forget key</button>}</p>
      <p><strong>Use fictional examples only.</strong> Sending shares the full {mode==="note"?"note":"description"} and your key with OpenCode Go through this app’s server. AI can make mistakes.</p>
      <button className="button primary" type="button" disabled={busy||!text.trim()} onClick={()=>send("extract")}>
        {busy?"Working…":mode==="note"?"Send note for order review":"Send description to OpenCode Go"}
      </button>
      {onSample&&<>
        <button className="button secondary" type="button" disabled={busy} onClick={()=>send("sample")}>Run fictional sample</button>
        {import.meta.env.DEV&&<button className="button secondary" type="button" disabled={busy} onClick={()=>send("local")}>Use local server settings</button>}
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
