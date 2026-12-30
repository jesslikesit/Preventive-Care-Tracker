import test from "node:test";
import assert from "node:assert/strict";
import {handleHostedApi,extractionRoute} from "../server/hosted-api.mjs";
import {openCodeGoDefaultModel} from "../src/sampleApi.js";

const origin="https://example.test";
const headers=new Headers({origin,Authorization:"Bearer dummy","X-Care-Model":openCodeGoDefaultModel,"X-Care-API-Test":"extract"});
function call(input,provider,options={}){
  const body=new Response(JSON.stringify(input)).body;
  return handleHostedApi({method:"POST",origin,route:extractionRoute,headers,body,...options},provider);
}
function completion(data){
  return Response.json({choices:[{message:{content:JSON.stringify(data)}}]});
}

test("OpenCode receives only the requested text with a per-request session",async()=>{
  const text="Fictional 54F with BMI 28";
  const response=await call({mode:"details",text,extra:"unrelated"},(url,options)=>{
    assert.equal(options.redirect,"manual");
    assert.equal(url.href,"https://opencode.ai/zen/go/v1/chat/completions");
    assert.equal(options.headers.Authorization,"Bearer dummy");
    assert.ok(options.headers["X-OpenCode-Session"]);
    const payload=JSON.parse(options.body);
    assert.equal(payload.model,"deepseek-v4.1-flash");
    assert.equal(payload.messages[1].content,text);
    assert.ok(!options.body.includes("unrelated"));
    return completion({facts:["age 54","female","BMI 28","never smoker","former smoker","order MRI"]});
  });
  assert.equal(response.status,200);
  assert.equal(response.headers.get("cache-control"),"no-store");
  const result=await response.json();
  assert.deepEqual(result.fields,{age:"54",ageUnit:"years",sex:"female",bmi:"28"});
  assert.ok(result.conflicts.includes("smoking"));
});

test("only unique catalog matches with literal excerpts reach note review",async()=>{
  const item={id:"tsh",quote:"Repeat TSH"};
  const res=await call({mode:"note",text:"Repeat TSH next visit."},()=>completion({items:[
    item,item,{...item,id:"other"},{id:"a1c",quote:"check glucose"}
  ]}));
  assert.deepEqual(await res.json(),{items:[item]});
});

test("invalid requests never contact the provider",async()=>{
  let called=false;
  const request=()=>{called=true;};
  const input={mode:"note",text:"Example"};
  for(const invalid of [{mode:"chat"},{text:" "},{text:"a".repeat(12001)},{mode:"details",text:"x".repeat(801)}]){
    assert.equal((await call({...input,...invalid},request)).status,400);
  }
  assert.equal((await call(input,request,{origin:"https://elsewhere.test"})).status,403);
  const missing=new Headers(headers);
  missing.delete("authorization");
  assert.equal((await call(input,request,{headers:missing})).status,400);
  assert.equal(called,false);
});

test("malformed and rejected responses do not echo sensitive data",async()=>{
  for(const [status,reply] of [[502,completion({facts:"private"})],[401,new Response("private",{status:401})]]){
    const res=await call({mode:"details",text:"Example"},()=>reply);
    assert.equal(res.status,status);
    assert.doesNotMatch(await res.text(),/private|dummy/);
  }
});

test("Worker uses supported redirect handling and stops at the first redirect",async()=>{
  let calls=0;
  const res=await call({mode:"details",text:"Example"},(url,options)=>{
    calls++;
    assert.equal(options.redirect,"manual");
    return Response.redirect("https://elsewhere.test",307);
  });
  assert.equal(calls,1);
  assert.equal(res.status,502);
  assert.match((await res.json()).error,/redirected/);
});

test("timeout, malformed reply and provider failure have distinct safe messages",async()=>{
  for(const [provider,pattern] of [
    [()=>{throw new DOMException("private","TimeoutError")},/too long/],
    [()=>new Response("private"),/read the result/],
    [()=>new Response("private",{status:503}),/server error/],
  ]){
    const res=await call({mode:"details",text:"Example"},provider);
    const {error}=await res.json();
    assert.match(error,pattern);
    assert.doesNotMatch(error,/private|dummy/);
  }
});

test("OpenRouter routes only to its Chat Completions API without OpenCode headers",async()=>{
  const h=new Headers(headers);
  h.set("x-care-provider","openrouter");
  h.set("x-care-model","openai/gpt-4o-mini");
  const res=await call({mode:"details",text:"54F",baseUrl:"https://example.test"},(url,options)=>{
    assert.equal(url.href,"https://openrouter.ai/api/v1/chat/completions");
    assert.equal(JSON.parse(options.body).model,"openai/gpt-4o-mini");
    assert.equal(options.headers["X-OpenCode-Session"],undefined);
    return completion({facts:["age 54"]});
  },{headers:h});
  assert.equal(res.status,200);
});

test("unrecognized and browser-only providers never forward a key through the server",async()=>{
  for(const id of ["openuncensored","constructor","https://example.test"]){
    const h=new Headers(headers);
    h.set("x-care-provider",id);
    let called=false;
    const res=await call({mode:"details",text:"54F"},()=>{called=true;},{headers:h});
    assert.equal(res.status,400);
    assert.equal(called,false);
  }
});

test("previous notes yield editable details and verified follow-ups together",async()=>{
  const item={id:"tsh",quote:"Repeat TSH"};
  const res=await call({mode:"note",text:"54F taking metformin. Repeat TSH."},()=>completion({
    facts:["age 54","female","metformin"],items:[item]
  }));
  const body=await res.json();
  assert.deepEqual(body.details.fields,{age:"54",ageUnit:"years",sex:"female",metformin:"yes"});
  assert.deepEqual(body.items,[item]);
});
