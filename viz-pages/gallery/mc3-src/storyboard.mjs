import p from "../../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import fs from 'node:fs';
const assets=new URL('../../../MC3-Submission/assets/',import.meta.url);
const frames=[
 ['crew','Follow the handoffs','Replay the run. The researcher returns work to the coordinator before drafting resumes.'],
 ['path-diff','Compare with the matched control','Follow the bypass route. The publisher receives a draft without a review decision.'],
 ['run-map','Check all eight comparisons','Look down the review columns. All eight bypass runs omit review and still publish.'],
 ['version-trace','Check which version actually went out','In G1 the publisher reads v1. The workflow expects v2. A valid receipt alone misses this error.']
].map(([k,...t])=>['data:image/png;base64,'+fs.readFileSync(new URL(k+'.png',assets)).toString('base64'),...t]);
const browser=await p.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage();
 const movie=await page.evaluate(async frames=>{
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1100;
  const ctx=canvas.getContext('2d'),stream=canvas.captureStream(12);
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:4200000});
  const chunks=[];recorder.ondataavailable=e=>chunks.push(e.data);
  const done=new Promise(resolve=>recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks))});
  recorder.start();
  for(const [i,[src,title,note]] of frames.entries()){
   const img=new Image();img.src=src;await img.decode();
   ctx.fillStyle='#091626';ctx.fillRect(0,0,1600,1100);
   ctx.fillStyle='#70e4c8';ctx.font='bold 32px Arial';ctx.fillText('0'+(i+1)+'    /    '+title,48,57);
   const scale=Math.min(1520/img.width,915/img.height);
   ctx.drawImage(img,(1600-img.width*scale)/2,85,img.width*scale,img.height*scale);
   ctx.fillStyle='#edf4ff';ctx.font='29px Arial';ctx.fillText(note,48,1056,1500);
   for(let j=0;j<80;j++){ctx.fillStyle='#70e4c8';ctx.fillRect(0,1093,(80*i+j+1)*5,7);await new Promise(r=>setTimeout(r,100))}
  }
  recorder.stop();return done;
 },frames);
 fs.writeFileSync(new URL('walkthrough.webm',assets),Buffer.from(movie,'base64'));
}finally{await browser.close()}
