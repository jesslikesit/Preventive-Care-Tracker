import { handleHostedApi, hostedApiRoute, extractionRoute } from "./hosted-api.mjs";
import { requestDescription } from "../src/sampleApi.js";

export const apiRoute = "/api/quick-entry-test";

export function apiTestPlugin(config){
  return {
    name:"care-local-api-test",
    configureServer(server){
      let running=false;
      server.middlewares.use((req,res,next)=>{
        const route=req.url?.split("?")[0];
        const host=req.headers.host||"";
        const loopback=/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
        const privatePreview=config.previewHost&&host===config.previewHost;
        if([hostedApiRoute,extractionRoute].includes(route)&&(loopback||privatePreview)){
          const origin=(privatePreview||req.socket.encrypted?"https://":"http://")+host;
          handleHostedApi({route,body:req,method:req.method,origin,headers:new Headers(req.headers)}).then(async response=>{
            res.writeHead(response.status,Object.fromEntries(response.headers));
            res.end(await response.text());
          });
          return;
        }
        if(route!==apiRoute)return next();
        function reply(code,payload){
          res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store"});
          res.end(JSON.stringify(payload));
        }
        const origin=["http://"+host,"https://"+host];
        if(req.method!=="POST"||!loopback||!origin.includes(req.headers.origin)||req.headers["x-care-api-test"]!=="sample"){
          return reply(403,{error:"Run the API test from the local app."});
        }
        if(!config.key||!config.model||!config.baseUrl){
          return reply(503,{error:"Set the API base URL, model, and key in .env.local, then restart the dev server."});
        }
        if(running)return reply(429,{error:"A test is already running."});
        running=true;
        requestDescription(config).then(description=>reply(200,{description}),()=>{
          reply(502,{error:"The provider request failed. Check the base URL, model ID, API key, and account access."});
        }).finally(()=>{running=false;});
      });
    },
  };
}
