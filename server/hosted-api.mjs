import { extract, readInput } from "./extract.mjs";
import { providers, requestDescription } from "../src/sampleApi.js";

export const hostedApiRoute="/api/opencode-sample";

export const extractionRoute="/api/opencode-extract";

export async function handleHostedApi({method,origin,headers,body,route=hostedApiRoute},request=fetch){
  function reply(status,payload){
    return Response.json(payload,{status,headers:{"Cache-Control":"no-store"}});
  }
  const extracting=route===extractionRoute;
  if(method==="HEAD"){
    return new Response(null,{headers:{"X-Care-API":"providers-v1","Cache-Control":"no-store"}});
  }
  if(method!=="POST"||headers.get("origin")!==origin||headers.get("x-care-api-test")!==(extracting?"extract":"sample")){
    return reply(403,{error:"Open the hosted app to use AI review."});
  }

  const id=headers.get("x-care-provider")??"opencode";
  if(!Object.hasOwn(providers,id)||!providers[id].baseUrl)return reply(400,{error:"Unsupported provider."});
  const {baseUrl,name}=providers[id];
  const key=headers.get("authorization")?.match(/^Bearer ([!-~]{1,512})$/)?.[1];
  const model=headers.get("x-care-model");
  if(!key||!model||!/^[\w./:-]{1,120}$/.test(model)){
    return reply(400,{error:`Enter a valid ${name} API key and model ID.`});
  }

  let input;
  if(extracting){
    try{input=await readInput(body);}
    catch{return reply(400,{error:"Check the text and its length, then try again."});}
  }
  try{
    if(extracting)return reply(200,await extract({baseUrl,key,model,...input},request));
    const description=await requestDescription({baseUrl,key,model},request);
    return reply(200,{description});
  }catch(error){
    const status=error.status;
    if(status===401||status===403)return reply(status,{error:`${name} rejected the API key or account access.`});
    if(status===402)return reply(402,{error:`Check your ${name} credit balance.`});
    if(status===429)return reply(status,{error:`${name} returned a usage limit. Check your plan or try again later.`});
    if([400,404,422].includes(status))return reply(status,{error:`${name} rejected this model or request. Check the model ID and Chat Completions support.`});
    if(error.name==="TimeoutError")return reply(504,{error:`${name} took too long. Try again with a shorter example.`});
    if(status>=300&&status<400)return reply(502,{error:`${name} redirected the request. The app stopped to protect your key.`});
    if(status>=500)return reply(502,{error:`${name} reported a server error. Try again later.`});
    if(error instanceof SyntaxError||["Invalid upstream response","Invalid facts","Invalid items"].includes(error.message)){
      return reply(502,{error:`${name} replied, but the app couldn’t read the result. Try a shorter example.`});
    }
    return reply(502,{error:`The app server couldn’t connect to ${name}. Try again later.`});
  }
}
