import {references} from "./reference.js";
import {localDay,recordEvent} from "./visit.js";

export function validDay(day,today,birth=""){
  return /^\d{4}-\d{2}-\d{2}$/.test(day)&&day>= (birth||"1900-01-01")&&day<=today&&
    localDay(new Date(day+"T12:00:00"))===day;
}

// Accept only an unambiguous full date visible in the source excerpt.
export function excerptDay(quote){
  const months="jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  const dates=[];
  function add(y,m,d){
    dates.push([y,String(+m).padStart(2,"0"),String(+d).padStart(2,"0")].join("-"));
  }
  for(const [,y,m,d] of quote.matchAll(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/g))add(y,m,d);
  for(const [,a,b,y] of quote.matchAll(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/g)){
    if(+a<=12&&+b<=12&&+a!==+b)return "";
    add(y,+a>12?b:a,+a>12?a:b);
  }
  for(const [,month,d,y] of quote.matchAll(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/gi)){
    add(y,months.indexOf(month.slice(0,3).toLowerCase())+1,d);
  }
  return dates.length===1&&validDay(dates[0],"9999-12-31")?dates[0]:"";
}

export function noteHistory(entries,text){
  const result=[];
  for(const entry of Array.isArray(entries)?entries:[]){
    if(!references.some(r=>r.id===entry?.id))continue;
    const {id,quote}=entry;
    if(typeof quote!=="string"||!quote.trim()||quote.length>300||!text.includes(quote))continue;
    const day=excerptDay(quote);
    if(result.some(row=>row.id===id&&(day?row.day===day:row.quote===quote)))continue;
    result.push({id,quote,day});
  }
  return result;
}

export function completedDays(record){
  return (record?.events??[]).filter(e=>["Completed","Reconciled"].includes(e.action)).map(e=>e.day);
}

export function reconcileHistory(records,rows,today,birth){
  const next={...records};
  const newestFirst=[...rows].sort((a,b)=>String(b.day).localeCompare(String(a.day)));
  for(const {id,day,method,startDate} of newestFirst){
    if(!references.some(r=>r.id===id)||!validDay(day,today,birth))continue;
    const current=next[id]??{};
    const days=completedDays(current);
    if(days.includes(day))continue;
    const record=recordEvent(current,"Reconciled",day,today);
    record.noPrior=false;
    // Older history must never change the method for the most recent completion.
    if(!days.some(d=>d>day)&&!current.startDate&&!current.dueDate){
      record.method=method??null;
      record.startDate=validDay(startDate,today,birth)?startDate:"";
    }
    next[id]=record;
  }
  return next;
}
