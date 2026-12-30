import test from "node:test";
import assert from "node:assert/strict";
import {excerptDay,noteHistory,reconcileHistory} from "../src/noteHistory.js";
import {patientSuggestions} from "../src/reference.js";
import {careTiming,summarySections} from "../src/visit.js";

const today="2026-06-01";
const active=patientSuggestions({age:"54",sex:"female",pregnant:"no",diabetes:"yes",thyroid:"yes"},today);
const due=(records,id)=>careTiming(active.find(i=>i.id===id),records[id],today,90).due;

test("source dates require one real, unambiguous day",()=>{
  for(const quote of ["FIT 03/05/2025","Tdap in 2020","2023-02-29","A1c 2022-10-10 and 2024-11-11","yesterday"])assert.equal(excerptDay(quote),"");
  assert.equal(excerptDay("Tdap February 29, 2024"),"2024-02-29");
  assert.equal(excerptDay("A1c 12/22/2025"),"2025-12-22");
});

test("ignore invented dates, unknown services and excerpts absent from source",()=>{
  const quote="TSH drawn 2025-01-01";
  const row={id:"tsh",day:"2025-02-01",quote};
  assert.deepEqual(noteHistory([row,row,{id:"fake",quote},{id:"a1c",quote:"missing"}],quote),
    [{...row,day:"2025-01-01"}]);
});

test("reviewed screening, vaccine and lab populate past history with calculated dates",()=>{
  const rows=[{id:"crc",day:"2020-04-15",method:0},{id:"tdap",day:"2021-06-02",method:0},
    {id:"a1c",day:"2025-11-20",method:0}];
  const records=reconcileHistory({},rows,today);
  assert.equal(due(records,"crc"),"2030-04-15");
  assert.equal(due(records,"tdap"),"2031-06-02");
  assert.equal(due(records,"a1c"),"2026-05-20");
  const sections=Object.fromEntries(summarySections(active,records,today,90));
  assert.equal(sections["Past history"].length,3);
  assert.equal(sections["Today's visit"],undefined);
  assert.deepEqual(reconcileHistory(records,rows,today),records);
});

test("reject impossible dates and preserve manual overrides, newer choices, and older events",()=>{
  const rows=["2023-02-29","2030-01-01","1960-01-01",""].map(day=>({day,id:"crc"}));
  assert.deepEqual(reconcileHistory({},rows,today,"1970-01-01"),{});
  const history=reconcileHistory({},[{day:"2025-05-16",id:"crc",method:1},{day:"2019-01-01",id:"crc",method:0}],today);
  assert.equal(due(history,"crc"),"2026-05-16");
  assert.equal(history.crc.events.length,2);
  const manual=reconcileHistory({crc:{dueDate:"2027-01-01"}},[{id:"crc",day:"2020-01-01",method:0}],today);
  assert.equal(due(manual,"crc"),"2027-01-01");
});

test("history only stays undated and medication changes require their own date",()=>{
  const row={id:"tsh",day:"2025-04-01",method:0};
  assert.equal(due(reconcileHistory({},[row],today),"tsh"),"");
  assert.equal(due(reconcileHistory({},[{...row,startDate:"2025-05-01"}],today),"tsh"),"2025-05-29");
  assert.equal(due(reconcileHistory({},[{id:"breast",day:"2025-02-20",method:-1}],today),"breast"),"");
});
