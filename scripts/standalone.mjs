import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { build } from "esbuild";

const destination=process.argv[2]||"dist/Preventive-Care-Tracker.html";
const {outputFiles}=await build({
  entryPoints:["src/main.jsx"],
  bundle:true,
  minify:true,
  define:{"import.meta.env.PROD":"false","import.meta.env.DEV":"false","process.env.NODE_ENV":'"production"'},
  loader:{".woff2":"dataurl"},
  outdir:"standalone",
  write:false,
});
const js=outputFiles.find(file=>file.path.endsWith(".js")).text.replace(/<\/script/gi,"<\\/script");
const css=outputFiles.find(file=>file.path.endsWith(".css")).text;
const packages=["react","react-dom","scheduler","lucide-react","@fontsource-variable/dm-sans","@fontsource-variable/fraunces"];
const licenses=await Promise.all(packages.map(async name=>name+"\n"+await readFile("node_modules/"+name+"/LICENSE","utf8")));
await mkdir(dirname(destination),{recursive:true});
await writeFile(destination,`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Preventive Care Tracker</title><style>${css}</style></head>
<body><div id="root"></div><script>${js}</script><!--${licenses.join("\n").replaceAll("--","—")}--></body></html>`);
console.log(destination);
