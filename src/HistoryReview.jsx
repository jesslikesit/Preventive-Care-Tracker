import React from "react";
import {patientSuggestions,references} from "./reference.js";
import {completedDays,validDay} from "./noteHistory.js";
import {addInterval,formatDay} from "./visit.js";

export function reviewRows(entries,profile,records,today){
  const active=patientSuggestions(profile,today);
  return entries.map((entry,index)=>{
    const {id,day,checked}=entry;
    const item=active.find(i=>i.id===id);
    const record=records[id];
    const dates=completedDays(record);
    const intervals=item&&!item.discuss?item.intervals??[]:[];
    const routineColonoscopy=id==="crc"&&/\bnormal (?:screening )?colonoscopy\b/i.test(entry.quote)&&
      !/\b(?:abnormal|surveillance|polyp|repeat|history|incomplete|poor|positive|not)\b/i.test(entry.quote);
    const suggested=routineColonoscopy?intervals.findIndex(option=>option.label.startsWith("Colonoscopy")):-1;
    const method=intervals.length===0?-1:entry.method??(intervals.length===1&&id!=="diabetes-screen"?0:suggested);
    const interval=intervals[method];
    const startDate=interval?.event?entry.startDate:"";
    const duplicate=dates.includes(day)||entries.some((r,i)=>i<index&&r.checked&&r.id===id&&r.day===day&&day);
    const newer=dates.some(d=>d>day)||entries.some(r=>r.checked&&r.id===id&&r.day>day);
    const fixed=!!(record?.startDate||record?.dueDate);
    const problem=duplicate?"Already recorded for this date.":
      !validDay(day,today,profile.dob)?"Confirm the original completion date.":
      !fixed&&!newer&&interval?.event&&!validDay(startDate,today,profile.dob)?"Enter the event date or save history only.":"";
    return {...entry,method,startDate,interval,intervals,problem,newer,fixed,
      title:references.find(r=>r.id===id).title,
      due:checked&&!problem&&!newer&&!fixed&&interval?addInterval(startDate||day,interval):""};
  });
}

export default function HistoryReview({rows,setEntries,today}){
  function change(index,values){
    setEntries(old=>old.map((r,i)=>i===index?{...r,...values}:r));
  }
  return <>
    <strong>Previously completed care</strong>
    <p className="muted">Check each excerpt and date. Only select care you can confirm. Use history only for abnormal results or an uncertain schedule.</p>
    {rows.map(({id,title,checked,quote,day,problem,method,intervals,interval,startDate,due,newer,fixed},i)=>
      <div className="quick-review ai-controls" key={id+i}>
        <label className="checkbox-line">
          <input type="checkbox" checked={!!checked} onChange={e=>change(i,{checked:e.target.checked})}/>
          {title}
        </label>
        <small>“{quote}”</small>
        <label>Completed on<input type="date" max={today} value={day} onChange={e=>change(i,{day:e.target.value})}/></label>
        {checked&&!fixed&&!newer&&intervals.length>0&&<>
          <label>Method or timing scenario
            <select value={method} onChange={e=>change(i,{method:Number(e.target.value),startDate:""})}>
              <option value="-1">History only · verify timing</option>
              {intervals.map((option,n)=><option key={n} value={n}>{option.label}</option>)}
            </select>
          </label>
          {interval?.event&&<label>{interval.event} date<input type="date" max={today} value={startDate??""}
            onChange={e=>change(i,{startDate:e.target.value})}/></label>}
        </>}
        {problem?<p className="muted">{problem}</p>:checked&&<p>{newer?"Newer completion determines timing.":fixed?"Existing follow-up settings will be kept.":due?"Next due · "+formatDay(due):"Save history and review timing in the chart."}</p>}
      </div>)}
  </>;
}
