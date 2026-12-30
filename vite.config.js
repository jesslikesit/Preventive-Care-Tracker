import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import { apiTestPlugin } from "./server/quick-entry-api.mjs";
import react from "@vitejs/plugin-react";

function offlineBuild(){
  return {
    name:"care-offline-build",
    async writeBundle(options,bundle){
      const directory=options.dir;
      const publicFiles=["manifest.webmanifest","icon-192.png","icon-512.png","maskable-192.png","maskable-512.png","apple-touch-icon.png"];
      const assets=[...Object.keys(bundle),...publicFiles];
      const worker=await readFile(resolve("src/offline-worker.js"),"utf8");
      const hash=createHash("sha256").update(worker);
      for(const file of assets) hash.update(await readFile(resolve(directory,file)));
      const version=hash.digest("hex").slice(0,16);
      await writeFile(resolve(directory,"sw.js"),`const VERSION = ${JSON.stringify(version)};
const ASSETS = ${JSON.stringify(assets)};
${worker}`);
    },
  };
}

export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),"CARE_AI_");
  const previewHost=process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS;
  if(previewHost&&process.env.HTTPS_PROXY)http.setGlobalProxyFromEnv?.();
  return {
    plugins:[
      react(),
      offlineBuild(),
      apiTestPlugin({
        baseUrl:env.CARE_AI_BASE_URL,model:env.CARE_AI_MODEL,key:env.CARE_AI_KEY,
        previewHost,
      }),
    ],
    base:"./",
    server:previewHost ? {allowedHosts:[previewHost]} : {},
  };
});
