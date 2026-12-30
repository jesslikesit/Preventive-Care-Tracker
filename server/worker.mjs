import { handleHostedSample, hostedApiRoute } from "./hosted-api.mjs";

export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname===hostedApiRoute){
      return handleHostedSample({method:request.method,origin:url.origin,headers:request.headers});
    }
    return env.ASSETS.fetch(request);
  }
};
