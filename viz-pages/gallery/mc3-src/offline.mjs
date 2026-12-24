import {build} from "vite";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
const dest=path.resolve("../../../MC3-Submission/assets");
const read=p=>fs.readFileSync("../../../data/process/"+p,"utf8");
const events=read('custom_dataset/events.jsonl').trim().split('\n').map(e=>JSON.parse(e));
const runs=JSON.parse(read('views/custom/views.json')).runs.map(({run_id,model,fixture,scenario,duration_seconds})=>({run_id,model,fixture,scenario,duration_seconds,events:events.filter(e=>e.run_id===run_id).sort((a,b)=>a.timestamp.localeCompare(b.timestamp))}));
fs.mkdirSync(dest,{recursive:true});
fs.writeFileSync(dest+'/runs.js','window.offlineRuns='+JSON.stringify(runs)+';');
await build({
 plugins:[{name:'local-traces',enforce:'pre',transform(s,id){
 if(id.endsWith('/main.jsx'))return s.replace('fetch("/api/investigation?scope=mc3")','Promise.resolve({ok:true,json:()=>({runs:window.offlineRuns})})');
 if(id.endsWith('/Coordinator.ts')&&s.includes('layout.worker.ts'))return 'import InlineWorker from "./layout.worker.ts?worker&inline";\n'+s.replace(/new Worker\(new URL\('\.\/layout.worker.ts'[\s\S]*?\}\) as TLayoutWorker/,'new InlineWorker() as TLayoutWorker');
 }}],
 build:{cssCodeSplit:false,outDir:dest,emptyOutDir:false,rollupOptions:{input:path.resolve('main.jsx'),output:{format:'iife',inlineDynamicImports:true,entryFileNames:'workspace.js',assetFileNames:'workspace.[ext]'}}}
});
fs.writeFileSync(dest+'/workspace.htm','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MC3 · 离线实验</title><link rel="stylesheet" href="workspace.css"><body style="margin:0;background:#091626;color:#deedfa"><div id="root">正在加载运行记录…</div><script src="runs.js"></script><script src="workspace.js"></script></body></html>');
