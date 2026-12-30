export const openCodeGoBaseUrl = "https://opencode.ai/zen/go/v1";
export const openCodeGoDefaultModel = "deepseek-v4.1-flash";
const apiSample = "54-year-old woman, BMI 28, former smoker";

export async function requestDescription({baseUrl,key,model},request=fetch){
  return requestCompletion({baseUrl,key,model,
      messages:[
        {role:"system",content:"Extract explicit facts from this fictional patient example. Return only one line of plain text, with short comma-separated phrases. Use formats such as age 54, female, BMI 28, former smoker. Do not infer missing facts, generate recommendations, or add commentary."},
        {role:"user",content:apiSample},
      ],
  },request);
}

export async function requestCompletion({baseUrl,key,model,messages,maxLength=500},request=fetch){
  const endpoint=new URL(baseUrl.replace(/\/+$/,"")+"/chat/completions");
  if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password||endpoint.search||endpoint.hash){
    throw new Error("Invalid API base URL");
  }
  const headers={Authorization:"Bearer "+key,"Content-Type":"application/json"};
  if(endpoint.href===openCodeGoBaseUrl+"/chat/completions"){
    headers["X-OpenCode-Session"]=globalThis.crypto.randomUUID();
  }
  const response=await request(endpoint,{
    method:"POST",
    // Workers allow manual redirects. The status check below rejects them without forwarding the key.
    redirect:"manual",
    cache:"no-store",
    credentials:"omit",
    referrerPolicy:"no-referrer",
    signal:AbortSignal.timeout(20000),
    headers,
    body:JSON.stringify({
      model,
      messages,
    }),
  });
  if(!response.ok){
    const error=new Error("Upstream request failed");
    error.status=response.status;
    throw error;
  }
  const body=await response.json();
  const description=body.choices?.[0]?.message?.content;
  if(typeof description!=="string"||!description.trim()||description.length>maxLength)throw new Error("Invalid upstream response");
  return description.trim();
}

export async function runOpenCodeSample(key,model){
  const route="/api/opencode-sample";
  let hosted=false;
  if(["https:","http:"].includes(location.protocol)){
    try{
      const check=await fetch(route,{method:"HEAD",cache:"no-store",signal:AbortSignal.timeout(3000)});
      hosted=check.ok&&check.headers.get("X-Care-API")==="opencode-go";
    }catch{
      // The downloadable file and static-only hosts can still try the provider directly.
    }
  }
  if(!hosted)return requestDescription({baseUrl:openCodeGoBaseUrl,key,model});
  const response=await fetch(route,{
    method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(25000),
    headers:{Authorization:"Bearer "+key,"X-Care-Model":model,"X-Care-API-Test":"sample"},
  });
  const body=await response.json();
  if(!response.ok){
    const error=new Error("Hosted sample failed");
    error.publicMessage=body.error;
    throw error;
  }
  if(typeof body.description!=="string")throw new Error("Missing sample description");
  return body.description;
}
