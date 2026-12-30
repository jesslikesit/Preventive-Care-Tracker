import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const scope="https://example.test/app/";
function worker(cache){
  const handlers={};
  runInNewContext(readFileSync("src/offline-worker.js","utf8"),{
    self:{registration:{scope},addEventListener:(name,handler)=>{handlers[name]=handler;}},
    caches:{open:async()=>cache},fetch:async()=>"online",Request,URL,
    VERSION:"test",ASSETS:["index.html","assets/app.js"]
  });
  return handlers;
}

test("install caches the scope directly without following index.html redirects",async()=>{
  let pending;
  const handlers=worker({addAll:requests=>{
    assert.deepEqual(Array.from(requests,r=>r.url),[scope,scope+"assets/app.js"]);
    assert.ok(requests.every(r=>r.redirect==="error"));
  }});
  handlers.install({waitUntil:p=>{pending=p;}});
  await pending;
});

test("repeat navigation uses a clean cached shell and recovers from broken caches",async()=>{
  const clean={ok:true,redirected:false};
  for(const [match,expected] of [[url=>url===scope&&clean,clean],[()=>({ok:true,redirected:true}),"online"],[()=>{throw Error("storage unavailable");},"online"]]){
    let pending;
    worker({match}).fetch({request:{method:"GET",mode:"navigate",url:scope+"?visit"},respondWith:p=>{pending=p;}});
    assert.equal(await pending,expected);
  }
});
