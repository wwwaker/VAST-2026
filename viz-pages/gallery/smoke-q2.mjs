import p from "../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const b=await p.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await b.newPage();const errors=[];
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 page.setDefaultTimeout(6500);
 await page.setViewport({width:1440,height:900,deviceScaleFactor:0.64});
 const keys=['file-origin','post-sequence','post-flow'];
 await page.goto('http://127.0.0.1:8094/?chart=file-origin');
 const f=await(await page.waitForSelector('iframe:not([hidden])')).contentFrame();
 for(const [i,k] of keys.entries()){
  await f.waitForSelector('body[data-view="'+k+'"] svg path');
  await wait(640);
  console.log(k,await f.$eval('body',n=>n.dataset.post),await f.$$eval('svg path',n=>n.length));
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/'+k+'.png'});
  await f.click('nav button:nth-child(2)');await f.click('section button:nth-child(2)');
  await wait(450);await f.click('#tabs button');await f.waitForSelector('dialog[open] pre');
  assert.match(await f.$eval('pre',n=>n.textContent),/MellowOtter/);await f.click('#close');
  if(i<2)await f.click('#tabs button:nth-child('+(i+3)+')');
 }
 await page.setOfflineMode(true);
 await page.setViewport({width:1360,height:760,deviceScaleFactor:1.25});
 for(const [i,k] of ['crew','path-diff','run-map','version-trace'].entries()){
  await page.goto(pathToFileURL(resolve(repoRoot,'MC3-Submission/assets/workspace.htm')).href+'?view='+k);
  await page.waitForSelector(['.react-flow__node','.DiffNode','.heat canvas','.elk [role=button]'][i],{visible:true});
  await wait(700);console.log('offline',k);
  if(process.env.CAPTURE)await page.screenshot({path:resolve(repoRoot,'MC3-Submission/assets/'+k+'.png'),fullPage:true});
  await page.click('header button');await page.waitForSelector('.ant-drawer-open pre');
 }
 await page.goto(pathToFileURL(resolve(repoRoot,'MC3-Submission/index.htm')).href);
 assert.equal(await page.$$eval('img',imgs=>imgs.filter(n=>n.naturalWidth>0).length),4);
 assert.equal(await page.$$eval('a',links=>new Set(links.map(a=>a.href)).size),5);
 const pages=(Buffer.from(await page.pdf({preferCSSPageSize:true})).toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
 console.log('Print pages',pages);
 await page.evaluate(()=>{const video=document.createElement('video');video.src=document.querySelector('a').href;video.muted=true;document.body.append(video);return video.play()});
 await page.waitForFunction(()=>document.querySelector('video').currentTime>.15);
 console.log('Video playing');
 assert.equal(pages,4);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
