import React, {useEffect,useState} from "react";
import {ArrowRight, FileText, SlidersHorizontal, TextCursorInput} from "lucide-react";
import {ageInMonths, patientBMI} from "./visit.js";
import {parseQuickEntry} from "./quickEntry.js";
import {OpenCode} from "./OpenCode.jsx";

export const newProfile = {age:"",ageUnit:"years",dob:"",sex:"",units:"us",smoking:"",quitYears:"",pregnant:""};
export const yesNo = [["yes","Yes"],["no","No"],["unknown","Unknown"]];

export function Choice({name,value,options,update}){
  return <label>{name}<select value={value || ""} onChange={e=>update(e.target.value)}>
    <option value="">Select if known</option>
    {options.map(([value,label])=><option key={value} value={value}>{label}</option>)}
  </select></label>;
}

export function PatientSetup({draft,setDraft,imported,save,today,onNotes,editing,connection,added}){
  const [ageMode,setAgeMode]=useState(draft.dob?"dob":"age");
  const [error,setError]=useState("");
  const [quickText,setQuickText]=useState("");
  const [apiBusy,setApiBusy]=useState(false);
  const [review,setReview]=useState(null);
  const [reviewedText,setReviewedText]=useState("");
  const [showRisks,setShowRisks]=useState(false);
  const [showMeasurements,setShowMeasurements]=useState(false);
  useEffect(()=>{
    if(!imported)return;
    if(imported.dob||imported.age)setAgeMode(imported.dob?"dob":"age");
    if(imported.height||imported.weight)setShowMeasurements(true);
    if(Object.keys(imported).some(k=>!["age","ageUnit","dob","sex","bmi","height","weight"].includes(k)))setShowRisks(true);
    setError("");
  },[imported]);
  const set=(key,value)=>setDraft(previous=>({...previous,[key]:value}));
  const age=ageInMonths(draft,today);
  const bmi=patientBMI(draft);
  const smokingOptions=[["never","Never"],["current","Current"],["former","Former"],["unknown","Unknown"]];
  function reviewDetails(text=quickText,result=parseQuickEntry(text,today)){
    const {fields}=result;
    setDraft(previous=>{
      const next={...previous,...fields};
      for(const [key,factor] of [["height",2.54],["weight",0.45359237]]){
        if(fields[key])next[key]=String(Math.round(Number(fields[key])/(previous.units==="us"?factor:1)*10)/10);
      }
      if(fields.dob)next.age="";
      if(fields.age!==undefined)next.dob="";
      if(fields.smoking&&fields.smoking!==previous.smoking){
        next.packYears=fields.packYears??"";
        next.quitYears=fields.quitYears??"";
      }
      return next;
    });
    if(fields.dob)setAgeMode("dob");
    else if(fields.age!==undefined)setAgeMode("age");
    if(fields.height||fields.weight)setShowMeasurements(true);
    if(Object.keys(fields).some(key=>!["dob","age","ageUnit","sex","bmi","height","weight"].includes(key)))setShowRisks(true);
    setReviewedText(text);
    setReview(result);
    setError("");
  }
  function submit(e){
    e.preventDefault();
    if(apiBusy)return;
    if(quickText.trim()&&quickText!==reviewedText){
      setError("Review typed details first, or clear the box to use the form alone.");return;
    }
    const next={...draft,age:ageMode==="age"?draft.age:"",dob:ageMode==="dob"?draft.dob:""};
    const months=ageInMonths(next,today);
    if(months===null||!Number.isFinite(months)||months<0||months>1560){
      setError("Enter an age or valid date of birth.");return;
    }
    save(next);
  }
  return <section>
    <div className="page-heading"><div><h1>Patient Visit</h1><p>{editing?"Update patient details":"Start with the details you know."}</p></div>
      <button className="button secondary" disabled={apiBusy} onClick={onNotes}><FileText size={17}/>Previous note</button></div>
    <form className="panel form-card" onSubmit={submit}>
      <h2>Quick patient setup</h2>
      {imported&&<p className="quick-review" role="status">Check the filled details before showing suggestions. Age and measurements may be out of date. Confirm sex at birth.</p>}
      {!!added.length&&<p role="status">On checklist · {added.join(", ")}</p>}
      <details className="quick-entry">
        <summary><TextCursorInput size={18}/>Type patient details</summary>
        <div className="quick-entry-body">
          <label>Short patient description
            <textarea rows="2" maxLength={800} readOnly={apiBusy} value={quickText}
              placeholder="54-year-old woman, BMI 28, former smoker"
              aria-describedby="quick-entry-hint" autoComplete="off" spellCheck={false}
              onChange={e=>{setQuickText(e.target.value);setReview(null);setError("");}}/>
          </label>
          <p id="quick-entry-hint" className="muted">Use short phrases separated by commas. For a date of birth, use YYYY-MM-DD.</p>
          <button className="button secondary" type="button" disabled={apiBusy||!quickText.trim()} onClick={()=>reviewDetails()}>
            Fill in fields offline
          </button>
          <OpenCode connection={connection} mode="details" text={quickText} busy={apiBusy} setBusy={setApiBusy}
            onResult={result=>reviewDetails(quickText,result)}
            onSample={!editing&&!quickText.trim()&&!Object.keys(draft).some(key=>draft[key]!==newProfile[key])
              ?description=>{setQuickText(description);reviewDetails(description);}:null}/>
          {review&&<div className="quick-review" role="status">
            <strong>{Object.keys(review.fields).length?"Review the filled fields below":"No fields filled"}</strong>
            {review.sexNeedsConfirmation&&<p>Confirm the sex at birth field before continuing.</p>}
            {(review.unmatched>0||review.conflicts.length>0)&&<p>Some details were unclear or unsupported. Enter or correct them in the form if relevant.</p>}
          </div>}
        </div>
      </details>
      <fieldset disabled={apiBusy} className="draft-fields">
      <div className="segmented" aria-label="Age entry">
        <button type="button" aria-pressed={ageMode==="age"} onClick={()=>{setAgeMode("age");set("dob","")}}>Age</button>
        <button type="button" aria-pressed={ageMode==="dob"} onClick={()=>{setAgeMode("dob");set("age","")}}>Date of birth</button>
      </div>
      <div className="field-grid">
        {ageMode==="age"?<>
          <label>Age<input type="number" min="0" max={draft.ageUnit==="months"?1560:130} required value={draft.age} onChange={e=>set("age",e.target.value)}/></label>
          <label>Age unit<select value={draft.ageUnit} onChange={e=>set("ageUnit",e.target.value)}><option value="years">Years</option><option value="months">Months</option></select></label>
        </>:<label>Date of birth<input type="date" required value={draft.dob} max={today} onChange={e=>set("dob",e.target.value)}/></label>}
        <Choice name="Sex at birth" value={draft.sex} update={value=>set("sex",value)} options={[["female","Female"],["male","Male"],["unknown","Unknown or other"]]}/>
        <label>BMI <span className="optional">optional</span><input type="number" min="1" max="150" step="0.1" placeholder={bmi?String(bmi):"Enter BMI"} value={draft.bmi??""} onChange={e=>set("bmi",e.target.value)}/></label>
      </div>
      <details className="form-details" open={showMeasurements} onToggle={e=>setShowMeasurements(e.currentTarget.open)}>
        <summary>Height and weight {bmi&&<span className="pill">BMI {bmi}</span>}</summary>
        <div className="field-grid">
          <label>Units<select value={draft.units} onChange={e=>setDraft(p=>({...p,units:e.target.value,height:"",weight:""}))}><option value="us">lb / in</option><option value="metric">kg / cm</option></select></label>
          <label>Height ({draft.units==="us"?"in":"cm"})<input type="number" min="1" step="0.1" value={draft.height??""} onChange={e=>set("height",e.target.value)}/></label>
          <label>Weight ({draft.units==="us"?"lb":"kg"})<input type="number" min="1" step="0.1" value={draft.weight??""} onChange={e=>set("weight",e.target.value)}/></label>
        </div>
        {age!==null&&age<216&&<p className="muted">Use age-specific growth charts to interpret pediatric BMI.</p>}
      </details>
      <details className="form-details" open={showRisks} onToggle={e=>setShowRisks(e.currentTarget.open)}>
        <summary><SlidersHorizontal size={17}/>Risk factors and conditions</summary>
        <div className="field-grid">
          <Choice name="Smoking history" value={draft.smoking} update={value=>set("smoking",value)} options={smokingOptions}/>
          {(["current","former"].includes(draft.smoking)||draft.packYears)&&<label>Pack-years<input type="number" min="0" step="0.1" value={draft.packYears??""} onChange={e=>set("packYears",e.target.value)}/></label>}
          {(draft.smoking==="former"||draft.quitYears)&&<label>Years since quitting<input type="number" min="0" step="0.1" value={draft.quitYears} onChange={e=>set("quitYears",e.target.value)}/></label>}
          {[
            ["familyCrc","Family history of colorectal cancer"],["cervix","Cervix present"],["pregnant","Pregnant"],
            ["immunocompromised","Immunocompromised"],["rsvRisk","Increased RSV risk"],["hepBRisk","Hepatitis B risk"],
            ["tbRisk","Increased tuberculosis risk"],["diabetes","Diagnosed diabetes"],["type2","Type 2 diabetes"],["thyroid","Treated thyroid condition"],
            ["kidney","Chronic kidney disease"],["ace","ACE inhibitor or ARB"],["diuretic","Diuretic"],["statin","Statin"],["metformin","Metformin"],["warfarin","Warfarin"],
          ].map(([key,name])=><Choice key={key} name={name} value={draft[key]} options={yesNo} update={value=>set(key,value)}/>)}
        </div>
      </details>
      </fieldset>
      {error&&<p role="alert" className="error">{error}</p>}
      <button className="button primary" type="submit">Show suggestions <ArrowRight size={17}/></button>
    </form>
  </section>;
}
