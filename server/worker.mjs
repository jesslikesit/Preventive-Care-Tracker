import { handleHostedApi, hostedApiRoute, extractionRoute } from "./hosted-api.mjs";

export default {
  fetch(request,env){
    const url=new URL(request.url);
    if([hostedApiRoute,extractionRoute].includes(url.pathname)){
      return handleHostedApi({route:url.pathname,body:request.body,method:request.method,origin:url.origin,headers:request.headers});
    }
    return env.ASSETS.fetch(request);
  }
};
