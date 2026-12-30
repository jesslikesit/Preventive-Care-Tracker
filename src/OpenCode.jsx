import HistoryReview,{reviewRows} from "./HistoryReview.jsx";
import React,{useEffect,useRef,useState} from "react";
import {extract} from "../server/extract.mjs";
import {providers,requestDescription} from "./sampleApi.js";
import {noteAdditions} from "./quickEntry.js";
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
        {busy?"Working…":mode==="note"?"Review previous note":"Send description to "+name}
      </button>
      {onSample&&<>
        <button className="button secondary" type="button" disabled={disabled} onClick={()=>send("sample")}>Run fictional sample</button>
        {import.meta.env.DEV&&id==="opencode"&&<button className="button secondary" type="button" disabled={disabled} onClick={()=>send("local")}>Use local server settings</button>}
      </>}
      {message&&<p role="alert">{message}</p>}
    </div>
  </details>;
}

const labels={
  dob:"Date of birth",age:"Age",sex:"Sex (confirm at birth)",bmi:"BMI",height:"Height",weight:"Weight",
  smoking:"Smoking",quitYears:"Years since quitting",packYears:"Pack-years",familyCrc:"Family history of colorectal cancer",
  pregnant:"Pregnant",cervix:"Cervix present",diabetes:"Diabetes",type2:"Type 2 diabetes",kidney:"Chronic kidney disease",
  thyroid:"Treated thyroid condition",immunocompromised:"Immunocompromised",ace:"ACE inhibitor or ARB",
  statin:"Statin",metformin:"Metformin",warfarin:"Warfarin",diuretic:"Diuretic",
};

export function PreviousNote({connection,profile,records,today,add}){
  const [text,setText]=useState("");
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState(null);
  const [include,setInclude]=useState(true);
  const items=result?.items??[];
  const fields=noteAdditions(profile,result?.details?.fields??{});
  const entries=Object.entries(fields).filter(([k])=>k!=="ageUnit");
  const units={age:fields.ageUnit,height:profile.units==="us"?"in":"cm",weight:profile.units==="us"?"lb":"kg"};
  const [history,setHistory]=useState([]);
  const rows=reviewRows(history,include?{...profile,...fields}:profile,records,today);
  const confirmed=rows.filter(row=>row.checked);
  const blocked=confirmed.some(row=>row.problem);
  function apply(){
    if(blocked)return;
    const plans=Object.fromEntries(items.filter(item=>selected.includes(item.id)).map(item=>[item.id,item.quote]));
    add(include?fields:{},plans,confirmed);
  }
  const [selected,setSelected]=useState([]);
  const [error,setError]=useState("");
  function reset(value){
    setText(value);setResult(null);setHistory([]);setSelected([]);setError("");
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
      <OpenCode {...{connection,text,busy,setBusy}} mode="note" onResult={data=>{
        setResult(data);setHistory(data.completed??[]);setInclude(true);setSelected([]);
      }}/>}

    {result&&!busy&&<div className="ai-controls" role="status">
      {entries.length>0?<div className="quick-review">
        <label className="checkbox-line">
          <input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/>
          Fill blank patient details
        </label>
        {entries.map(([key,value])=><p key={key}>{labels[key]} · <strong>{value} {units[key]}</strong></p>)}
        <p className="muted">Verify the age and other details from this older note. Existing fields stay unchanged.</p>
      </div>:<p>No new patient details to fill. Check the form manually.</p>}
      {!!rows.length&&<HistoryReview {...{rows,today}} setEntries={setHistory}/>}
      {!!items.length&&<>
        <strong>Choose follow-ups for the chart</strong>
        <p className="muted">These follow-ups stay separate from completed care.</p>
        {items.map(({id,quote})=><label key={id} className="checkbox-line">
          <input type="checkbox" checked={selected.includes(id)} onChange={e=>setSelected(e.target.checked?[...selected,id]:selected.filter(v=>v!==id))}/>
          <span>{references.find(r=>r.id===id).title}<br/><small>“{quote}”</small></span>
        </label>)}
      </>}
      {!items.length&&<p>No matching follow-ups found.</p>}
      {(entries.length>0||items.length>0||rows.length>0)&&<button type="button" className="button primary"
        disabled={blocked||(!confirmed.length&&!selected.length&&(!include||!entries.length))} onClick={apply}>Apply to patient chart</button>}
    </div>}
  </div>;
}
