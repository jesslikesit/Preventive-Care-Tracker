import { openCodeGoBaseUrl, requestDescription } from "../src/sampleApi.js";

export const hostedApiRoute="/api/opencode-sample";

export async function handleHostedSample({method,origin,headers},request=fetch){
  function reply(status,payload){
    return Response.json(payload,{status,headers:{"Cache-Control":"no-store"}});
  }
  if(method==="HEAD"){
    return new Response(null,{headers:{"X-Care-API":"opencode-go","Cache-Control":"no-store"}});
  }
  if(method!=="POST"||headers.get("origin")!==origin||headers.get("x-care-api-test")!=="sample"){
    return reply(403,{error:"Open the hosted app to run the fictional sample."});
  }

  const key=headers.get("authorization")?.match(/^Bearer ([!-~]{1,512})$/)?.[1];
  const model=headers.get("x-care-model");
  if(!key||!model||!/^[\w./:-]{1,120}$/.test(model)){
    return reply(400,{error:"Enter a valid OpenCode Go API key and model ID."});
  }

  try{
    const description=await requestDescription({baseUrl:openCodeGoBaseUrl,key,model},request);
    return reply(200,{description});
  }catch(error){
    const status=error.status;
    if(status===401||status===403)return reply(status,{error:"OpenCode Go rejected the API key or account access."});
    if(status===429)return reply(status,{error:"OpenCode Go returned a usage limit. Check your plan or try again later."});
    if([400,404,422].includes(status))return reply(status,{error:"OpenCode Go rejected this model or request. Check the model ID and Chat Completions support."});
    return reply(502,{error:"The app server could not get a usable response from OpenCode Go."});
  }
}
