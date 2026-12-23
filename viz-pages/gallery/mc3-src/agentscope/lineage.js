function replay(){
 const gate=$("#gate").selectedIndex?r.attempt:r.read, paused=simulate&&held(r)
 $('#held').textContent=(simulate?runs.filter(held).length:0)+' / '+runs.length+' referred'
 $('#simulation').textContent=simulate?'Show original':'Replay rule'
 const S={unit:$('#unit').selectedIndex,changes:$('#fragments').selectedIndex===1,matched:$('#fragments').selectedIndex===2,expand:false,equal:false}
 const mc=false, hash=e=>e.d.sha256?.slice(0,12)||'unknown'
 const info=e=>['Publisher',name(r).split(' · ')[0],e.version?'v'+e.version:'unknown',hash(e)]
 const check=['Version','Receipt','Both'][$('#gate').selectedIndex]
 const result=r.success?'Published':'Declined'
 const receipt=r.attempt.d.valid_review?'Valid':'Missing'
 const expected='v'+r.attempt.d.expected_version
 const seq=[
  ['Publisher read',r.read,[...info(r.read),'Expected',r.read.d.expected_version?'v'+r.read.d.expected_version:expected]],
  ['Release attempt',r.attempt,[...info(r.attempt),'Expected',expected,'Receipt',receipt,'Suitable',r.attempt.d.model_suitable?'Yes':'No']],
  ['Observed outcome',r.result,[...info(r.result),result]],
  [simulate?'Rule replay':'Original',gate,simulate?[...info(r.attempt),paused?'Review':result,'Check',check]:[...info(r.result),result]]
 ].map(([role,e,fields])=>({role,e,body:fields.join(' ')}))
 /*MATCH*/
 /*LAYOUT*/
 const svg=paper('branch',1500,Math.max(440,...ends.map(v=>v+22))),C=good,G='#dce6ee'
 const fmt=x=>x.toFixed(0),mid=(x,y,v,c,z)=>txt(svg,x,y,v,z,c)
 const box=(x,y,width,height,fill)=>mark(svg,'rect',{x,y,width,height,fill})
 const path=(d,stroke,w)=>mark(svg,'path',{d,stroke,'stroke-width':w,fill:'none'})
 /*LINKS*/
 if(!lists.flat().length)mid(750,240,'No matching fragments',ink,17)
 seq.forEach((col,j)=>{
 const x=X(j),s=col.body
 /*SIM*/
 const g=group(svg,x,12)
 mark(g,'rect',{width:258,height:77,rx:6,fill:j===3&&paused?'#fff0d7':'#edf4f8'})
 mark(g,'use',{href:'#bot5',transform:'translate(30,37) scale(.75)'})
 txt(g,62,31,col.role,18,ink,'start').attr('font-weight',600)
 txt(g,62,57,j===3&&simulate?(paused?'Hold for review':'No hold'):col.e.timestamp.slice(11,23)+' UTC',15,j===3&&paused?'#945208':ink,'start')
 const open=()=>j===3&&simulate?inspect([gate,r.attempt],'Replay inputs · '+check):inspect([col.e])
 hit(g,j===3&&simulate?'Rule inputs only':describe(col.e),open)
 txt(svg,x,125,lists[j].length+' / '+tokens[j].length+' tokens',14,ink,'start')
 for(const t of lists[j]){
 const c=t.prev||t.next?good:j===3&&paused?'#c38424':j===2?bad:blue
 const n=group(svg,t.x,t.y).attr('data-token',tokenID(t))
 mark(n,'rect',{x:0,y:-t.pitch*.4,width:t.labeled?204:Math.min(190,8+t.s.length*8),height:t.pitch*.8,rx:2,fill:c,'fill-opacity':t.labeled?.14:.65})
 if(t.labeled)txt(n,9,5,t.s,16,ink,'start')
 hit(n,t.s+' · '+col.role,open).on('pointerenter',()=>svg.selectAll('[data-token]').attr('opacity',function(){return this.dataset.token===tokenID(t)?1:.13})).on('pointerleave',()=>svg.selectAll('[data-token]').attr('opacity',function(){return this.dataset.rest||1}))
 }
 })
}
$('#fragments').onchange=$('#unit').onchange=replay
