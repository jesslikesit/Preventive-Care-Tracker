import {reconcileHistory} from "./noteHistory.js";
import {useConnections} from "./connections.js";
import {PreviousNote} from "./OpenCode.jsx";
import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import {Activity,ArrowLeft,ArrowRight,BookOpen,CalendarDays,Check,ChevronRight,ClipboardList,
  FileText,FlaskConical,HeartPulse,LockKeyhole,Moon,Palette,Plus,ScanLine,Search,Sun,Syringe,X} from "lucide-react";
import {references,patientSuggestions,nextQuestion,vaccineLinks} from "./reference.js";
import {actions,ageInMonths,careTiming,formatDay,localDay,patientBMI,recordEvent,summarySections,timingGroups} from "./visit.js";
import {Choice,PatientSetup,newProfile,yesNo} from "./PatientSetup.jsx";
import VisitSummary from "./VisitSummary.jsx";
import {themes,themeStyle} from "./themes.js";

// Support the branch alias and Cloudflare's direct version links during testing.
const testing=import.meta.env.DEV||
  /^(?:codex-opencode-go-review|[a-f0-9]{8})-preventive-care-tracker\.jessicacyim\.workers\.dev$/.test(location.hostname);
const categories={Vaccines:Syringe,Screenings:ScanLine,Labs:FlaskConical};
const routes=["reference","vaccines","screenings","labs","visit"];
const day=()=>localDay();
const visitedPage=()=>routes.includes(location.hash.slice(1))?location.hash.slice(1):"reference";
const readPreference=key=>{try{return localStorage.getItem(key)}catch{return null}};
const savePreference=(key,value)=>{try{localStorage.setItem(key,value)}catch{/* Preferences are optional. */}};
const emptyVisit=()=>({profile:{...newProfile},records:{},notePlans:{},added:[],excluded:[],started:false});

function Glyph({category}){
  const Icon=categories[category];
  return <span className={"glyph "+category.toLowerCase()}><Icon size={21}/></span>;
}

function CareRow({item,detail,onClick}){
  return <button className="care-row" onClick={onClick}>
    <Glyph category={item.category}/>
    <span className="row-text"><strong>{item.title}</strong><small>{detail??item.range}</small></span>
    <ChevronRight size={17} className="muted"/>
  </button>;
}

function Source({item}){
  const guideline=item.guideline;
  return <a className="source" href={guideline.url} target="_blank" rel="noreferrer">
    {guideline.name}{guideline.year?" · "+guideline.year:""} ↗
  </a>;
}

function Reference({page,query,setQuery,open}){
  const [chart,setChart]=useState(false);
  const category=Object.keys(categories).find(name=>name.toLowerCase()===page);
  const matches=references.filter(item=>(!category||item.category===category)&&
    query.toLowerCase().trim().split(/\s+/).every(word=>[item.title,item.tags,item.range,item.category].join(" ").toLowerCase().includes(word)));
  const home=!category&&!query.trim();
  const listed=home?matches.filter(item=>item.preferred):matches;
  const vaccineGroups=[
    ["Infancy and early childhood",["hepb","rota","dtap","hib","pcv-child","ipv","mmr","var","hepa","flu"]],
    ["Adolescence",["teen-tdap","menacwy","menb","hpv","flu"]],
    ["Adults",["flu","covid","tdap","pcv","shingles","hepb-adult","rsv"]],
  ];
  return <section className={home?"reference-home":""}>
    <div className="page-heading"><div><h1>{category||"Quick Reference"}</h1><p>{category?{
      Vaccines:"Routine, catch-up, and risk-based guidance.",
      Screenings:"Preventive recommendations and screening options.",
      Labs:"Look up tests by name, condition, or medication.",
    }[category]:"Vaccine schedules, preventive screenings, and lab monitoring."}</p></div></div>
    <label className="searchbox"><Search size={20}/><input type="search" aria-label="Search references" placeholder="Search a test, condition, or medication" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Clear search" onClick={()=>setQuery("")}><X size={17}/></button>}</label>
    {home&&<div className="category-grid">{Object.entries(categories).map(([label,Icon])=>
      <a key={label} className={"category "+label.toLowerCase()} href={"#"+label.toLowerCase()}>
        <span><Icon size={27}/></span><strong>{label}</strong><ArrowRight className="category-arrow" size={17}/>
      </a>)}</div>}
    {category==="Vaccines"&&<>
      <div className="segmented" aria-label="Vaccine view">
        <button aria-pressed={!chart} onClick={()=>setChart(false)}>Vaccine cards</button>
        <button aria-pressed={chart} onClick={()=>setChart(true)}>Age-based chart</button>
      </div>
      <details className="panel links"><summary>Schedules and catch-up tables</summary>
      {vaccineLinks.map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</details>
    </>}
    <div className="panel list">
      <div className="list-heading"><h2>{home?"Common lookups":query?"Search results":category==="Vaccines"&&chart?"By age group":"Browse "+category.toLowerCase()}</h2><span className="pill">{listed.length}</span></div>
      {category==="Vaccines"&&chart?vaccineGroups.map(([label,ids])=>{
        const group=ids.map(id=>listed.find(item=>item.id===id)).filter(Boolean);
        return !!group.length&&<details className="age-group" open key={label}><summary>{label}</summary>
          {group.map(item=><CareRow key={item.id} item={item} onClick={()=>open({type:"reference",id:item.id})}/>)}</details>;
      }):listed.map(item=><CareRow key={item.id} item={item} onClick={()=>open({type:"reference",id:item.id})}/>)}
      {!listed.length&&<p className="list-empty">No matches. Try a shorter search.</p>}
    </div>
  </section>;
}

async function pinDigest(pin,salt){
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:200000},material,256);
  return Array.from(new Uint8Array(bits)).join(",");
}

function PinGate({access,setAccess,unlock,reset}){
  const [pin,setPin]=useState("");
  const [confirm,setConfirm]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [confirmReset,setConfirmReset]=useState(false);
  const retryAt=useRef(0);
  async function submit(event){
    event.preventDefault();
    if(Date.now()<retryAt.current){setError("Wait a few seconds before trying again.");return;}
    if(!/^[0-9]{6,12}$/.test(pin)){setError("Enter a 6–12 digit PIN.");return;}
    if(!access&&pin!==confirm){setError("The PINs do not match.");return;}
    setBusy(true);
    try{
      const salt=access?.salt??crypto.getRandomValues(new Uint8Array(16));
      const digest=await pinDigest(pin,salt);
      if(access&&digest!==access.digest){retryAt.current=Date.now()+3000;setError("Incorrect PIN.");return;}
      if(!access)setAccess({salt,digest});
      unlock();
    }catch{setError("PIN access requires a secure browser context.");}
    finally{setBusy(false);}
  }
  return <section>
    <h1>Patient Visit</h1>
    <form className="panel pin-card" onSubmit={submit}>
      <span className="pin-icon"><LockKeyhole size={25}/></span>
      <h2>{access?"Unlock visit":"Set a visit PIN"}</h2>
      <p className="muted">{access?"Enter the PIN to resume this visit.":"Use a PIN to reopen the patient view after a lock. This visit lives in the current tab."}</p>
      <label>Visit PIN<input type="password" inputMode="numeric" autoComplete={access?"current-password":"new-password"} value={pin} onChange={e=>setPin(e.target.value)} required/></label>
      {!access&&<label>Confirm PIN<input type="password" inputMode="numeric" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label>}
      {error&&<p role="alert" className="error">{error}</p>}
      <button className="button primary" disabled={busy}>{access?"Unlock":"Set PIN"}</button>
      {access&&(!confirmReset?<button type="button" className="button secondary" onClick={()=>setConfirmReset(true)}>Forgot PIN?</button>:
        <div>
          <p>Resetting the PIN clears the current patient’s visit.</p>
          <button type="button" className="button secondary" onClick={()=>setConfirmReset(false)}>Cancel</button>
          <button type="button" className="button secondary" onClick={reset}>Clear visit and reset PIN</button>
        </div>)}
    </form>
  </section>;
}

function PatientDashboard({visit,patch,items,today,horizon,setHorizon,open,edit}){
  const [view,setView]=useState("timing");
  const age=ageInMonths(visit.profile,today);
  const bmi=patientBMI(visit.profile);
  const question=nextQuestion(visit.profile,today);
  const rows=items.map(item=>({item,timing:careTiming(item,visit.records[item.id],today,horizon)}));
  const reconciled=rows.filter(({item})=>visit.records[item.id]?.events?.some(e=>e.action==="Reconciled"));
  const due=rows.filter(row=>row.timing.status==="Due now").length;
  function renderRow({item,timing}){
    return <CareRow key={item.id} item={item} detail={timing.due?formatDay(timing.due)+" · "+timing.status:timing.reason}
      onClick={()=>open({type:"care",id:item.id})}/>;
  }
  const timeline=rows.filter(row=>row.timing.due&&row.timing.status!=="Up to date")
    .sort((a,b)=>a.timing.due.localeCompare(b.timing.due));
  const unverified=rows.filter(row=>row.timing.status==="Needs verification").length;
  const groups=view==="category"?[...Object.keys(categories),"Discuss with patient"]:timingGroups;
  return <section>
    <div className="page-heading"><div><h1>Patient Visit</h1><p>{age<24?age+" months":Math.floor(age/12)+" years"}{visit.profile.sex&&visit.profile.sex!=="unknown"?" · "+visit.profile.sex:""}{bmi?" · BMI "+bmi:""}</p></div>
       <button className="button secondary" onClick={edit}>Edit details</button></div>
    <div className="visit-banner">
      <div className="due-count"><strong>{due}</strong><span>Due now</span></div>
      <div className="visit-controls">
        <button className="button primary" onClick={()=>open({type:"summary"})}><ClipboardList size={17}/>Visit summary</button>
        <button className="button secondary" onClick={()=>open({type:"notes"})}><FileText size={17}/>Previous note</button>
      </div>
    </div>
    {Object.keys(visit.notePlans).length>0&&<section className="panel focused-question note-plans">
      <h2>From previous note</h2>
      <div className="note-links">{rows.filter(({item})=>visit.notePlans[item.id]).map(({item})=>
        <button type="button" key={item.id} className="button secondary" onClick={()=>open({type:"care",id:item.id})}>{item.title}<ChevronRight size={16}/></button>
      )}</div>
    </section>}
    {!!reconciled.length&&<details className="panel list checklist-group" open>
      <summary>Reconciled history <span className="pill">{reconciled.length}</span></summary>
      {reconciled.map(({item,timing})=>{
        const last=visit.records[item.id].events.filter(e=>e.action==="Reconciled").map(e=>e.day).sort().at(-1);
        return <CareRow key={item.id} item={item} detail={formatDay(last)+" · "+(timing.due?"Next due "+formatDay(timing.due):timing.status)}
          onClick={()=>open({type:"care",id:item.id})}/>;
      })}
    </details>}
    {question&&<div className="panel focused-question">
      <Choice name={question.label} value="" options={question.options?[...question.options,["unknown","Unknown"]]:yesNo}
        update={value=>value&&patch(old=>({...old,profile:{...old.profile,[question.key]:value}}))}/>
      <p className="muted">{question.why}</p>
    </div>}
    <div className="checklist-head"><h2>Care checklist</h2>
      <div className="segmented" aria-label="Group recommendations">
        {[["timing","Timing"],["category","Category"],["timeline","Timeline"]].map(([id,label])=>
          <button key={id} aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}
      </div>
    </div>
    <label className="horizon">Coming up<select value={horizon} onChange={e=>setHorizon(Number(e.target.value))}>
      {[30,60,90,180,365].map(days=><option key={days} value={days}>Next {days} days</option>)}
    </select></label>
    {view==="timing"&&unverified>0&&<p className="muted">Check previous care before marking an item due. Expand Needs verification when you’re ready to review the history.</p>}
    {view==="timeline"?<div className="panel list timeline">
      {timeline.map(row=><div className="timeline-event" key={row.item.id}><span>{formatDay(row.timing.due)}</span>{renderRow(row)}</div>)}
      {!timeline.length&&<p className="list-empty">Dated items due now or coming up will appear here.</p>}
    </div>:groups.map((label,i)=>{
      const list=rows.filter(row=>view==="timing"||label==="Discuss with patient"?
        row.timing.status===label:row.item.category===label&&row.timing.status!=="Discuss with patient");
      if(!list.length&&!(view==="timing"&&label==="Due now"))return null;
      return <details key={view+label} className="panel list checklist-group" open={view==="timing"?["Due now","Coming up"].includes(label):label==="Vaccines"}>
        <summary><span className={"status-dot status-"+(view==="timing"?i:"category")}/>{label}<span className="pill">{list.length}</span></summary>
        {list.map(renderRow)}
        {!list.length&&<p className="list-empty">No confirmed items due.</p>}
      </details>;
    })}
    <p className="chart-footer muted">Review the source guidance and patient history before acting on a suggestion.</p>
  </section>;
}

function CareDetail({item,record,update,today,horizon}){
  const [action,setAction]=useState("");
  const [eventId,setEventId]=useState(undefined);
  const [eventDate,setEventDate]=useState("");
  const [plan,setPlan]=useState(record.plan??"");
  const timing=careTiming(item,record,today,horizon);
  const interval=item.intervals?.[record.method??(item.intervals?.length===1?0:-1)];
  const guidelineTiming=careTiming(item,{...record,dueDate:""},today,horizon);
  const haveCompletion=record.events?.some(e=>["Completed","Reconciled"].includes(e.action));
  function history(event){
    setAction(event.action);
    setEventDate(event.day);
    setEventId(event.id);
  }
  return <>
    <p>{item.description}</p><Source item={item}/>
    <div className="timing-card"><strong>{timing.status}</strong>
      <span>{timing.due&&formatDay(timing.due)+" · "}{timing.reason}</span>
    </div>
    <details className="form-details">
      <summary>Follow-up and calculation</summary>
      {(item.intervals?.length>1||item.intervals?.length===1&&record.method!=null)&&<Choice name="Method or timing scenario" value={record.method===-1?"":record.method?.toString()} options={item.intervals.map((i,n)=>[String(n),i.label])}
        update={value=>update({method:value===""?-1:Number(value),startDate:""})}/>}
      {interval&&<label>{interval.event||"Starting date, if different from last completion"}<input type="date" max={today} value={record.startDate??""}
        onChange={e=>update({startDate:e.target.validity.valid?e.target.value:""})}/></label>}
      <label>Next due date override<input type="date" value={record.dueDate??""} onChange={e=>update({dueDate:e.target.value})}/></label>
      <label>Documented follow-up plan<textarea rows="2" value={plan} onChange={e=>{setPlan(e.target.value);update({plan:e.target.value})}}/></label>
      <p className="muted">{guidelineTiming.due?"Guideline date · "+formatDay(guidelineTiming.due):guidelineTiming.reason}</p>
      {record.dueDate&&guidelineTiming.due&&record.dueDate!==guidelineTiming.due&&<p>Entered date differs from the calculated date.</p>}
    </details>
    {!haveCompletion&&!item.requiresPlan&&!item.discuss&&<label className="checkbox-line"><input type="checkbox" checked={!!record.noPrior} onChange={e=>update({noPrior:e.target.checked})}/>Confirmed no prior completion</label>}
    <h3>Record care</h3>
    <div className="action-grid">{actions.map(label=><button key={label} className="button secondary" aria-pressed={action===label} onClick={()=>{
      setAction(label);setEventId(undefined);setEventDate(label==="Reconciled"?"":today);
    }}>{label}</button>)}</div>
    {action&&<form className="event-form" onSubmit={e=>{
      e.preventDefault();
      update(recordEvent(record,action,eventDate,today,eventId));
      setAction("");
    }}>
      <label>{action==="Deferred"?"Deferral date":action==="Declined"?"Decline date":action==="Ordered"?"Order date":"Original completion date"}
      <input required type="date" max={today} value={eventDate} onChange={e=>setEventDate(e.target.value)}/></label>
      <button className="button primary"><Check size={17}/>Save {action.toLowerCase()}</button>
      {eventId&&<button className="button secondary" type="button" onClick={()=>{
        update({events:record.events.filter(e=>e.id!==eventId)});setAction("");
      }}>Remove entry</button>}
    </form>}
    {!!record.events?.length&&<ul className="event-history">
      {[...record.events].reverse().map(event=><li key={event.id}><button onClick={()=>history(event)}>
        {event.action} · {formatDay(event.day)} <ChevronRight size={16}/></button></li>)}
    </ul>}
  </>;
}

export default function App(){
  const [page,setPage]=useState(visitedPage);
  const [query,setQuery]=useState("");
  const [panel,setPanel]=useState(null);
  const [visit,patch]=useState(emptyVisit);
  const [draft,changeDraft]=useState(null);
  const [imported,setImported]=useState(null);
  function setDraft(update){
    changeDraft(current=>update(current??visit.profile));
  }
  const [editMode,setEditMode]=useState(false);
  const [access,setAccess]=useState(null);
  const connection=useConnections();
  const [generation,setGeneration]=useState(0);
  const [unlocked,setUnlocked]=useState(testing);
  const [themeName,changeTheme]=useState(()=>readPreference("care.theme")||themes[0].name);
  const [appearance,setAppearance]=useState(()=>readPreference("care.appearance")||"device");
  const [deviceDark,setDeviceDark]=useState(()=>matchMedia("(prefers-color-scheme: dark)").matches);
  const [horizon,setHorizon]=useState(90);
  const [today,setToday]=useState(day);
  const [release,setRelease]=useState(false);
  const modal=useRef(null);
  const viewportPositions=useRef({});
  const lockedViewport=useRef(null);
  const previousPanel=useRef(null);
  const invalidated=useRef(0);
  const theme=themes.find(t=>t.name===themeName)??themes[0];
  const dark=appearance==="dark"||appearance==="device"&&deviceDark;
  const activeItems=patientSuggestions(visit.profile,today);
  const patientItems=[
    ...activeItems,
    ...references.filter(item=>(visit.added.includes(item.id)||visit.records[item.id])&&!activeItems.some(a=>a.id===item.id))
      .map(item=>({...item,intervals:[],requiresPlan:true,once:false})),
  ];
  const item=panel?.id&&(panel.type==="care"?patientItems:references).find(i=>i.id===panel.id);

  useEffect(()=>{
    function sync(){
      const next=visitedPage();
      setPage(next);
      setPanel(history.state?.visitGeneration===invalidated.current?history.state?.panel??null:null);
      requestAnimationFrame(()=>window.scrollTo(0,viewportPositions.current[next]??0));
    }
    const media=matchMedia("(prefers-color-scheme: dark)");
    function updateTheme(event){setDeviceDark(event.matches);}
    const timer=setInterval(()=>setToday(day()),60000);
    window.addEventListener("popstate",sync);
    media.addEventListener("change",updateTheme);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener("popstate",sync);
      media.removeEventListener("change",updateTheme);
    };
  },[]);
  useEffect(()=>{
    function updateReady(){setRelease(true);}
    window.addEventListener("care:update",updateReady);
    if(window.careUpdateReady) updateReady();
    return ()=>window.removeEventListener("care:update",updateReady);
  },[]);
  const privatePanel=["care","summary","notes","clear"].includes(panel?.type);
  const showDialog=!!panel&&(!privatePanel||unlocked);
  useLayoutEffect(()=>{
    const dialog=modal.current;
    const samePanel=previousPanel.current===panel;
    previousPanel.current=panel;
    if(lockedViewport.current&&!unlocked&&page==="visit")window.scrollTo(0,0);
    if(lockedViewport.current&&unlocked){
      window.scrollTo(0,lockedViewport.current.page===page?lockedViewport.current.scrollY:0);
    }
    if(showDialog&&!dialog.open)dialog.showModal();
    if(!showDialog&&dialog.open)dialog.close();
    if(!samePanel)dialog.scrollTop=0;
    if(lockedViewport.current&&unlocked){
      if(showDialog&&samePanel)dialog.scrollTop=lockedViewport.current.dialogScroll;
      lockedViewport.current=null;
    }
  },[panel,showDialog,unlocked,page]);
  useEffect(()=>{
    function onVisibilityChange(){
      setToday(day());
      if(!testing&&unlocked&&document.visibilityState==="hidden")lock();
    }
    document.addEventListener("visibilitychange",onVisibilityChange);
    return ()=>document.removeEventListener("visibilitychange",onVisibilityChange);
  },[page,unlocked]);

  function navigate(next){
    if(next===page)return;
    viewportPositions.current[page]=window.scrollY;
    if(page!=="visit"&&next!=="visit")setQuery("");
    history.pushState(null,"","#"+next);
    setPage(next);
    setPanel(null);
    window.scrollTo(0,viewportPositions.current[next]??0);
  }
  function open(next){
    viewportPositions.current[page]=window.scrollY;
    history.pushState({panel:next,visitGeneration:invalidated.current},"");
    setPanel(next);
  }
  function close(){history.back();}
  function lock(){
    lockedViewport.current={page,scrollY:window.scrollY,dialogScroll:modal.current.scrollTop};
    setUnlocked(false);
  }
  function clear(resetPin=false){
    setGeneration(n=>n+1);
    changeDraft(null);
    setImported(null);
    patch(emptyVisit());
    setEditMode(false);
    setHorizon(90);
    lockedViewport.current=null;
    invalidated.current++;
    setPanel(null);
    history.replaceState(null,"");
    if(resetPin){
      setAccess(null);
      setUnlocked(false);
    }
    window.scrollTo(0,0);
  }
  function saveRecord(id,values){
    patch(old=>({...old,records:{...old.records,[id]:{...old.records[id],...values}}}));
  }
  function manageItem(id){
    if(!patientItems.some(item=>item.id===id))patch(old=>({...old,added:[...new Set([...old.added,id])]}));
    navigate("visit");
    open({type:"care",id});
  }
  const nav=[
    ["reference","Quick Reference",BookOpen],["vaccines","Vaccines",Syringe],
    ["screenings","Screenings",ScanLine],["labs","Labs",FlaskConical],["visit","Patient Visit",ClipboardList],
  ];
  const title=item?.title??{settings:"Appearance",notes:"Previous note",clear:"Start a new patient?",summary:"Visit summary"}[panel?.type];

  return <div className={"app"+(dark?" dark":"")} style={themeStyle(theme,dark)}>
    <header className="app-header">
      <a className="brand" href="#reference" onClick={e=>{e.preventDefault();navigate("reference")}}><span><HeartPulse size={23}/></span>Preventive Care</a>
      <button className="appearance-button" aria-label="Appearance and theme" onClick={()=>open({type:"settings"})}>
        <Palette size={19}/><span>Appearance</span>
      </button>
    </header>
    <nav className="navigation" aria-label="Main navigation">
      {nav.map(([id,label,Icon])=><a key={id} href={"#"+id} aria-current={page===id?"page":undefined}
        onClick={e=>{e.preventDefault();navigate(id)}}><Icon size={20}/><span>{label}</span></a>)}
    </nav>
    <main>
      {release&&<div className="release-note" role="status">An app update is ready. Finish your visit, then close and reopen the app to apply it.</div>}
      {page!=="visit"&&<Reference page={page} query={query} setQuery={setQuery} open={open}/>}
      {page==="visit"&&!unlocked&&<PinGate key={generation} access={access} setAccess={setAccess} unlock={()=>setUnlocked(true)} reset={()=>clear(true)}/>}
      <div className="visit-screen" hidden={page!=="visit"||!unlocked}>
        <div className="visit-toolbar">
          <button className="button secondary" onClick={()=>open({type:"clear"})}><Plus size={17}/>New Patient</button>
          {testing?<span className="muted">Testing · PIN off</span>:<button className="button secondary" onClick={lock}><LockKeyhole size={17}/>Lock visit</button>}
        </div>
        {!visit.started||editMode?<PatientSetup key={generation} connection={connection} added={references.filter(r=>visit.added.includes(r.id)).map(r=>r.title)} draft={draft??visit.profile} setDraft={setDraft} imported={imported} today={today} onNotes={()=>open({type:"notes"})} editing={editMode}
          save={profile=>{changeDraft(null);setImported(null);patch(old=>({...old,profile,started:true}));setEditMode(false);}}/>:
        <PatientDashboard key={generation} visit={visit} patch={patch} items={patientItems} today={today} horizon={horizon} setHorizon={setHorizon}
          open={open} edit={()=>setEditMode(true)}/>}
      </div>
    </main>
    <dialog ref={modal} aria-label={title||"Details"} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===modal.current)close()}}>
      {panel&&<div className="dialog-body">
        <button className="back" onClick={close}><ArrowLeft size={17}/>Back</button>
        {item&&<Glyph category={item.category}/>}
        <h2>{title}</h2>
        {panel.type==="settings"&&<>
          <div className="segmented" aria-label="Color mode">{[["device","Device"],["light","Light"],["dark","Dark"]].map(([id,label])=>
            <button key={id} aria-pressed={appearance===id} onClick={()=>{setAppearance(id);savePreference("care.appearance",id)}}>{label}</button>)}</div>
          <div>{themes.map(option=><button className="theme-choice" key={option.name} aria-pressed={theme===option}
            onClick={()=>{changeTheme(option.name);savePreference("care.theme",option.name)}}>
            <span className="swatches">{option.colors.map(hex=><i key={hex} style={{background:"#"+hex}}/>)}</span>
            {option.name}{theme===option&&<Check size={17}/>}</button>)}</div>
        </>}
        {panel.type==="reference"&&item&&<>
          <p className="eyebrow">{item.range}</p><p>{item.description}</p>
          {!!item.intervals?.length&&<details className="form-details"><summary>Timing and options</summary>
            <ul>{item.intervals.map(i=><li key={i.label}>{i.label}</li>)}</ul>
          </details>}
          {item.category==="Vaccines"&&<details className="form-details"><summary>Products, precautions, and administration</summary>
            <p>Use the schedule notes and the product instructions to confirm the correct formulation, dose, and route.</p>
            <a href={vaccineLinks[3][1]} target="_blank" rel="noreferrer">CDC precautions and contraindications ↗</a>
          </details>}
          <Source item={item}/>
          {unlocked&&visit.started&&<button className="button secondary" onClick={()=>manageItem(item.id)}>
            <Plus size={17}/>Open in patient visit
          </button>}
        </>}
        {panel.type==="care"&&visit.notePlans[item?.id]&&<p className="quick-review">Previous note · “{visit.notePlans[item.id]}”</p>}
        {panel.type==="care"&&item&&<CareDetail key={item.id} item={item} record={visit.records[item.id]??{}} today={today}
          horizon={horizon} update={values=>saveRecord(item.id,values)}/>}
        {panel.type==="notes"&&<PreviousNote connection={connection} profile={draft??visit.profile} records={visit.records} today={today} add={(fields,plans,confirmed)=>{
          if(Object.keys(fields).length){
            setDraft(previous=>({...previous,...fields}));
            setImported(fields);
            setEditMode(visit.started);
          }
          patch(old=>({...old,notePlans:{...old.notePlans,...plans},
            records:reconcileHistory(old.records,confirmed,today,fields.dob||(draft??old.profile).dob),
            added:[...new Set([...old.added,...Object.keys(plans),...confirmed.map(r=>r.id)])]}));
          close();
        }}/>}
        {panel.type==="summary"&&<VisitSummary sections={summarySections(patientItems,visit.records,today,horizon)} excluded={visit.excluded}
          setExcluded={update=>patch(old=>({...old,excluded:update(old.excluded)}))}/>}
        {panel.type==="clear"&&<>
          <p>This clears the current patient’s details, care history, and visit actions from this tab.</p>
          <button className="button primary" onClick={()=>clear()}>Clear and start new patient</button>
        </>}
      </div>}
    </dialog>
  </div>;
}
