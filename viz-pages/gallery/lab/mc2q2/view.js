import {graph,aligned,sankey} from './vendor/options.js';
const keys=['file-origin','post-sequence','post-flow'],titles=['文件溯源','三案对齐','发布分流'];
const $=s=>document.querySelector(s),mint='#6fe4ca',gold='#ffc070',sky='#7fbdff',violet='#c4a1ff',pink='#ff889a',dim='#839db5',ink='#0b1b2c';
const chart=echarts.init($('#graph'),null,{renderer:'svg'});
let view=Math.max(0,keys.indexOf(new URLSearchParams(location.search).get('view'))),picked=0,data,only=false,relative=true,zoom=false;
const time=e=>new Date(e.when*1000).toISOString().slice(5,19).replace('T',' ');
const who=e=>e.parties[0].split(':').pop().replaceAll('_',' ');
const desc=e=>time(e)+'  ·  #'+e.id+'  '+e.short_name;
function btn(sel,label,fn,on=false){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;
 b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);$(sel).append(b);
}
function detail(title,hint,records){
 $('dialog h3').textContent=title;$('dialog p').textContent=hint;
 const container=$('#records');container.replaceChildren();
 records.filter(Boolean).forEach((e,i)=>{
  const box=document.createElement('details'),head=document.createElement('summary'),pre=document.createElement('pre');
  head.textContent=e.when?desc(e):'组织架构 · '+e.label;pre.textContent=JSON.stringify(e,null,2);
  box.append(head,pre);box.open=i===0;container.append(box)
 });
 $('dialog').showModal();$('dialog').scrollTop=0;
}
$('#close').onclick=()=>$('dialog').close();
const legend=(pairs)=>$('#legend').innerHTML=pairs.map(([c,t])=>'<span style="--tone:'+c+'">'+t+'</span>').join('')+'<small>UTC　·　点击图形核对原始字段</small>';
function origin(){
 const nodes=[],edges=[];
 data.cases.forEach((c,i)=>{
  const [doc,create,instr,task,check,post]=c.events;
  const info=c.role,base=i*4;
  const texts=[info?info.title+'  ·  '+info.label:'未见创建记录',doc?(only?'已隐藏候选文档':doc.details.target):'上游未知',c.file,'#'+post.id+'   '+time(post).slice(0,5)];
  const records=[[info,create],[doc],[create,post],[post,check,task]];
  const hints=['组织职位来自 org_chart，创建操作归属对应 Agent。','仅能证明曾读取此文档。','从帖子的 content_source 反查同名创建事件。','John 的 Agent 在 general 发帖。'];
  texts.forEach((text,j)=>{
   const missing=j<2&&(!doc||only&&j===1);
   const color=missing?dim:[sky,gold,mint,violet][j];
   nodes.push({name:i+'-'+j,x:[0,320,650,960][j],y:i*143,
    symbol:'roundRect',symbolSize:[Math.min(212,chart.getWidth()*.19),54],case:i,
    label:{formatter:text,color:missing?dim:'#e6f2ff',fontWeight:600,fontSize:chart.getWidth()<1090?12:14},
    itemStyle:{color:missing?'#122538':['#192e45','#282b2e','#113536','#272941'][j],borderColor:color,borderWidth:i===picked?2:1,borderType:missing?'dashed':'solid',opacity:1},
    title:text,records:missing?[]:records[j],hint:missing?'当前没有可展示的上游记录。':hints[j]})
  });
  function link(a,b,text,color,items,hint,dashed=false,curve=0){
   edges.push({source:base+a,target:base+b,title:text,records:items,hint,case:i,label:{show:true,formatter:text+' →',color,fontSize:12,backgroundColor:ink,padding:3},lineStyle:{color,type:dashed?'dashed':'solid',curveness:curve,width:2,opacity:i===picked?1:.68}})
  }
  if(doc&&!only){
   link(0,1,'读取',sky,[doc,info],'同一 Agent 读取 .doc。');
   link(1,2,'+1 s ?',gold,[doc,create],'同一 Agent 相隔 1 秒读取和创建，未找到正文复制记录。',true);
  }else if(doc)link(0,2,'创建',sky,[create,info],'创建者由文件系统日志确定。',false,.19);
  link(2,3,'引用',mint,[post,create],'发帖记录的 content_source 直接给出文件名。');
 });
 legend([[sky,'高管对应的 Agent'],[gold,'虚线 · 候选来源'],[mint,'来源文件'],[violet,'SaidIT 帖子'],[dim,'上游缺失或隐藏']]);
 const opt=graph(nodes,edges);Object.assign(opt.series[0],{left:'13%',right:'13%',top:'17%',bottom:'16%',emphasis:{focus:'adjacency'},scaleLimit:{min:.6,max:2.8}});
 return opt
}
const stages=['读取文档','创建文本','读取说明','派发给 John','发帖检查','发布','删除说明','删除文本'];
function sequence(){
 const opt=aligned(stages,[],[]),proto=opt.series[0];
 opt.grid={left:124,right:68,top:92,bottom:40};
 opt.xAxis={...opt.xAxis,position:'top',axisLabel:{interval:0,margin:19,color:'#c3daec',fontSize:13},axisLine:{lineStyle:{color:'#355571'}},splitLine:{show:true,lineStyle:{color:'#30465a',type:'dotted'}}};
 opt.yAxis={type:'category',inverse:true,data:data.cases.map(c=>c.file.slice(0,-4)),axisLabel:{color:'#bfe1ee',fontSize:13,margin:33},axisLine:{show:false},axisTick:{show:false}};
 opt.series=data.cases.map((c,i)=>{
  const rows=c.events.map((e,j)=>{
   const color=[gold,mint,sky,sky,violet,pink,dim,dim][j],delta=e?e.when-c.events[5].when:0;
   const duration=Math.abs(delta),hours=Math.floor(duration/3600);
   const stamp=!e?'未记录':relative?(j===5?'T = 0':hours?'−'+hours+'h '+Math.floor(duration%3600/60)+'m '+duration%60+'s':(delta>0?'+':'')+delta+' s'):time(e).replace(' ','\n');
   return {name:i+'-'+j,value:[stages[j],c.file.slice(0,-4)],case:i,title:stages[j]+' · '+c.file,records:[e],hint:e?desc(e)+' · '+who(e):'上游未见对应记录。',
    symbolSize:j===5?31:21,itemStyle:{color:e?color:ink,borderColor:e?color:dim,borderWidth:2,opacity:i===picked?1:.77},
    label:{show:true,position:'bottom',distance:11,color:e?'#d5e4f7':dim,formatter:stamp,fontSize:12,lineHeight:16}}
  });
  const links=rows.slice(1).map((n,j)=>({source:j,target:j+1,case:i,title:stages[j]+' → '+stages[j+1],records:c.events.slice(j,j+2),hint:j===2?'中间过程省略，详见说明文件派发列表。':'事件顺序，不等同于因果。',lineStyle:{type:j===2?'dashed':'solid',color:i===picked?mint:'#41617b',width:2}})).filter(l=>c.events[l.source]);
  return {...proto,data:rows,links,edgeSymbolSize:[2,7],emphasis:{focus:'series'}}
 });
 legend([[gold,'候选文档'],[mint,'文本创建'],[sky,'说明任务'],[violet,'检查'],[pink,'发布时刻'],[dim,'空心 · 未记录　虚线 · 中间派发省略']]);
 return opt
}
function split(){
 const c=data.cases[picked];
 const rows=data.posts.filter(e=>!zoom||e.parties[0].endsWith(':john_windward'));
 const nodes=new Map(),links=new Map();
 for(const e of rows){
  const agent=e.parties[0].startsWith('Agent/'),file=e.details.content_source;
  const route=[agent?'John 的 Agent':'人员记录',file?'文件引用':'正文文本',data.checked.includes(e.id)?'前 1 秒有检查':'前 1 秒无检查',file?'#'+e.id+'  '+file:'文本型发布'];
  route.forEach((name,j)=>{
   const end=file&&j===3;
   if(!nodes.has(name))nodes.set(name,{name,depth:j,title:name,records:[],hint:'查看该分组全部发帖记录。',case:end?data.cases.findIndex(x=>x.file===file):undefined,itemStyle:{color:end&&file===c.file?gold:agent?mint:sky}});
   nodes.get(name).records.push(e);
   if(!j)return;
   const source=route[j-1],id=source+name;
   if(!links.has(id))links.set(id,{source,target:name,value:0,title:source+' → '+name,hint:'宽度为发帖条数。',records:[],case:nodes.get(name).case,lineStyle:{color:'gradient',opacity:agent?.84:.35}});
   const l=links.get(id);l.value++;l.records.push(e)
  })
 }
 const opt=sankey({nodes:[...nodes.values()],links:[...links.values()]});
 Object.assign(opt.series[0],{left:'4%',right:220,top:28,bottom:26,nodeGap:44,nodeWidth:16,layoutIterations:0,draggable:true,
 label:{color:'#e4efff',fontSize:13,backgroundColor:'#0b1b2ce8',borderRadius:4,padding:5,formatter:p=>p.name+'   '+p.data.records.length}});
 legend([[sky,'人员名下的文本型发布'],[mint,'Agent 文件引用'],[gold,'当前案例'],[dim,'带宽表示发布数 · 可拖动节点']]);
 return opt
}
function render(){
 const box=$('#graph');
 if(!data||box.clientWidth<10||box.clientHeight<10)return;
 chart.clear();
 chart.resize();
 const c=data.cases[picked],post=c.events[5];
 document.body.dataset.view=keys[view];document.body.dataset.post=post.id;
 $('h2').textContent=(40+view)+'　'+titles[view];
 for(const s of ['nav','section','#tabs'])$(s).replaceChildren();
 data.cases.forEach((x,i)=>btn('nav',x.file.slice(0,-4)+' · '+x.events[5].id,()=>{picked=i;render()},i===picked));
 const modes=[['全部线索','仅直接证据'],['相对时间','绝对时间'],['全部发布','只看 John']];
 modes[view].forEach((t,i)=>btn('section',t,()=>{if(view===0)only=!!i;if(view===1)relative=!i;if(view===2)zoom=!!i;render()},i===Number([only,!relative,zoom][view])));
 $('aside').innerHTML=['<b>18,838 次读取中仅 2 次读取 .doc</b>两次都在一秒后由同一 Agent 创建了异常帖引用的文本。','<b>三案末段相同</b>从派发到删除共 4 秒，按步骤对齐。横向间距不表示真实时长。','<b>'+(zoom?'22 条 · 19 条文本 + 3 条文件':'108 条 · 105 条文本 + 3 条文件')+'</b>只统计 saidit_post，检查不是批准。'][view];
 $('#summary').innerHTML='<b>#'+post.id+'</b>　'+[c.role?c.role.label+' 的 Agent 读取 '+c.events[0].details.target+' 后创建 '+c.file+'。无法核实正文是否复制。':'最早可见的是派发记录，不能反推原始文档。',c.queue.length+' 次相关派发，直接派给 John '+c.direct.length+' 次。只有最后一次紧接检查和发帖。','帖子直接引用 '+c.file+'，未提供正文。不能从文件名推断乱码的具体含义。'][view];
 btn('#tabs','派发记录 '+c.queue.length,()=>detail(c.md,'以下为任务排队记录，不能证明读取已执行。',c.queue));
 titles.forEach((t,i)=>btn('#tabs',t,()=>{if(parent!==window)parent.postMessage({go:keys[i],mode:'MC2'},location.origin);else{view=i;history.replaceState(null,'','?view='+keys[i]);render()}},view===i));
 const opt=[origin,sequence,split][view]();
 delete opt.title;
 opt.tooltip={confine:true,renderMode:'richText',backgroundColor:'#0a192bf5',borderColor:'#385572',textStyle:{color:'#deebfa',fontSize:13},formatter:p=>[p.data.title,p.data.hint,p.data.records.filter(Boolean).length+' 条关联记录'].join('\n')};
 opt.animation=false;chart.setOption(opt,true)
}
chart.on('click',p=>{const d=p.data;if(!d?.records)return;if(d.case!=null){picked=d.case;render()}detail(d.title,d.hint,d.records)});
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&keys.includes(e.data?.q2)){view=keys.indexOf(e.data.q2);render()}});
new ResizeObserver(render).observe($('#graph'));
fetch('data.json').then(r=>r.json()).then(d=>{data=d;render()}).catch(e=>$('#summary').textContent='数据加载失败 · '+e.message);
