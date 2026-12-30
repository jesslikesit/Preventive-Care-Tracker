import React, {useState} from "react";
import {Copy, Pencil} from "lucide-react";

export default function VisitSummary({sections,excluded,setExcluded}){
  const [draft,setDraft]=useState(null);
  const [message,setMessage]=useState("");
  const included=row=>!excluded.includes(row.id);
  const text=sections.flatMap(([title,rows])=>{
    const lines=rows.filter(included).map(row=>"- "+row.text);
    return lines.length ? [[title,...lines].join("\n")] : [];
  }).join("\n\n");

  function include(rows,checked){
    const ids=rows.map(row=>row.id);
    setExcluded(old=>[...old.filter(id=>!ids.includes(id)),...(checked?[]:ids)]);
    setMessage("");
  }

  async function copy(){
    const value=draft??text;
    try{
      await navigator.clipboard.writeText(value);
    }catch{
      const box=document.createElement("textarea");
      box.value=value;
      document.querySelector("dialog").append(box);
      box.select();
      const ok=document.execCommand("copy");
      box.remove();
      if(!ok){
        setDraft(value);
        setMessage("Clipboard unavailable. Copy the text from the field.");
        return;
      }
    }
    setMessage("Copied");
  }

  return <div className="visit-summary">
    {draft===null ? <>
      <p className="muted">Checked items copy even when a section is closed.</p>
      {sections.map(([title,rows])=>{
        const count=rows.filter(included).length;
        return <details key={title} className="summary-section" open={!["Upcoming","Past history"].includes(title)}>
          <summary>
            <input type="checkbox" aria-label={"Include all "+title} checked={count===rows.length}
              ref={el=>{if(el)el.indeterminate=count>0&&count<rows.length}}
              onChange={e=>include(rows,e.target.checked)}/>
            {title}<span className="pill">{count}/{rows.length}</span>
          </summary>
          {rows.map(row=><label key={row.id} className="summary-row">
            <input type="checkbox" checked={included(row)} onChange={e=>include([row],e.target.checked)}/>{row.text}
          </label>)}
        </details>;
      })}
      {!sections.length&&<p className="muted">Add patient details or record a visit action to create a summary.</p>}
      {!!text&&<button className="button secondary" onClick={()=>{setDraft(text);setMessage("")}}><Pencil size={16}/>Edit text</button>}
    </>:<>
      <textarea aria-label="Editable visit summary" rows="14" value={draft} onChange={e=>{setDraft(e.target.value);setMessage("")}}/>
      <button className="button secondary" onClick={()=>{setDraft(null);setMessage("")}}>Return to checklist</button>
    </>}
    <button className="button primary" disabled={!(draft??text).trim()} onClick={copy}><Copy size={16}/>Copy summary</button>
    <p aria-live="polite" className="muted">{message}</p>
  </div>;
}
