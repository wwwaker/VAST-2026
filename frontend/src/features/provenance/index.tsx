import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Graph } from "./Graph";
import { fileName, kindLabels, levelLabels, operationLabels, relationshipLabels, shortId,
  type Evidence, type Kind, type Level, type Packet, type Selection } from "./model";
import "./style.css";

const kinds=Object.keys(kindLabels) as Kind[];
const levels=Object.keys(levelLabels) as Level[];
const limits={nearby:"发布前后 1 分钟", before:"发布前 1 分钟至发布", history:"含此前 14 天"};
const embedded=window.parent!==window;
const duration=(diff:number)=> diff===0?"与发布同秒":`${Math.abs(diff/1e6).toLocaleString("zh-CN")} 秒${diff<0?"前":"后"}`;

function App() {
  const [packet,setPacket]=useState<Packet>();
  const [error,setError]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/gallery/provenance",{signal:controller.signal}).then(async response=>{
      if(!response.ok) throw new Error("暂时无法读取 MC2 原始记录。");
      setPacket(await response.json() as Packet);
    }).catch((err:unknown)=>{if(!controller.signal.aborted)setError(err instanceof Error?err.message:"载入失败");});
    return ()=>controller.abort();
  },[]);
  if(!packet) return <main className="load" role="status">{error||"正在载入来源和原始证据…"}</main>;
  return <Investigation packet={packet}/>;
}

function Investigation({packet}:{packet:Packet}) {
  const [range,setRange]=useState<keyof typeof limits>("nearby");
  const [hops,setHops]=useState(2);
  const [type,setType]=useState<Kind|"all">("all");
  const [relation,setRelation]=useState("all");
  const [visibleLevels,setLevels]=useState<Level[]>(["explicit"]);
  const [selection,setSelection]=useState<Selection|null>(null);
  const [reset,setReset]=useState(0);
  const [focusRequest,setFocusRequest]=useState<{id:string;version:number}|null>(null);
  const evidence=useMemo(()=>new Map(packet.events.map(e=>[e.eventId,e])),[packet]);
  const seed=evidence.get(packet.anchorId)!;
  const [lo,hi]=range==="before" ? [packet.windows.nearby[0],seed.timeUs] : packet.windows[range];
  const inTime=(id:string)=>{
    const item=evidence.get(id);
    return item&&item.timeUs>=lo&&item.timeUs<=hi;
  };
  const eligible=new Set(packet.nodes.filter(n=>n.hop<=hops&&n.evidenceIds.some(inTime)).map(n=>n.id));
  const byId=new Map(packet.nodes.map(n=>[n.id,n]));
  const edges=packet.edges.filter(edge=>eligible.has(edge.source)&&eligible.has(edge.target)&&
    edge.evidenceRefs.some(ref=>inTime(ref.eventId))&&visibleLevels.includes(edge.evidenceLevel)&&
    (relation==="all"||relation===edge.relation)&&
    (type==="all"||byId.get(edge.source)?.kind===type||byId.get(edge.target)?.kind===type));
  const linked=new Set(edges.flatMap(e=>[e.source,e.target]));
  const nodes=packet.nodes.filter(n=>linked.has(n.id) || (edges.length>0&&n.id===packet.anchorId));
  const ids=new Set([...nodes.filter(n=>n.kind==="public"||n.kind==="event").map(n=>n.id),
    ...edges.flatMap(e=>e.evidenceRefs.map(ref=>ref.eventId))]);
  const rows=packet.events.filter(e=>ids.has(e.eventId)&&inTime(e.eventId));
  const currentNode=selection?.kind==="node"?nodes.find(n=>n.id===selection.key):undefined;
  const currentEdge=selection?.kind==="edge"?edges.find(e=>e.edgeId===selection.key):undefined;
  const selectedIds=currentNode?.evidenceIds.filter(inTime) ?? currentEdge?.evidenceRefs.map(r=>r.eventId) ?? [];
  const changeRange=(value:keyof typeof limits)=>{
    setRange(value);
    if(value==="history") setHops(3);
    else setHops(Math.min(2,hops));
    setSelection(null);
  };
  const selectRow=(row:Evidence)=>{
    const node=nodes.find(n=>n.id===row.eventId);
    if(node){
      setSelection({kind:"node",key:node.id});
      setFocusRequest({id:node.id,version:(focusRequest?.version??0)+1});
    }else{
      const edge=edges.find(e=>e.evidenceRefs.some(ref=>ref.eventId===row.eventId));
      if(edge) setSelection({kind:"edge",key:edge.edgeId});
    }
  };
  const investigate=()=>{
    setSelection({kind:"node",key:packet.anchorId});
    setType("all");setRelation("all");setLevels(["explicit"]);setFocusRequest(null);setReset(reset+1);
  };
  const toggleLevel=(level:Level)=>{
    setLevels(values=>values.includes(level)?values.filter(v=>v!==level):[...values,level]);
    setSelection(null);
  };
  return <main className="provenance">
    <header className="toolbar">
      {!embedded&&<div><h1>信息传播溯源</h1><p>从公开发布回查来源文件与执行记录。</p></div>}
      <div className="top-fields">
        <label>数据集 <select aria-label="数据集"><option>MC2</option></select></label>
        <label>发布锚点 <select aria-label="发布锚点"><option>{`#${seed.recordId} · SaidIt`}</option></select></label>
        <label>时间范围 <select aria-label="时间范围" value={range} onChange={e=>changeRange(e.target.value as keyof typeof limits)}>
          {Object.entries(limits).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
        <button onClick={()=>{setType("all");setRelation("all");setLevels(["explicit"]);changeRange("nearby");setHops(2);setFocusRequest(null);setReset(reset+1);}}>还原视图</button>
      </div>
      <div className="legend" aria-label="证据等级图例">
        {levels.map(level=><label className="legend-option" key={level}><input type="checkbox" checked={visibleLevels.includes(level)} onChange={()=>toggleLevel(level)}/><i className={level}/>{levelLabels[level]}</label>)}
      </div>
    </header>
    <div className={"workspace"+(currentNode||currentEdge?" inspecting":"")}>
      <aside className="filters" aria-label="调查条件">
        <h2>调查条件</h2>
        <label>实体类型<select aria-label="实体类型" value={type} onChange={e=>{setType(e.target.value as Kind|"all");setSelection(null);}}>
          <option value="all">全部</option>{kinds.map(k=><option key={k} value={k}>{kindLabels[k]}</option>)}
        </select></label>
        <label>关系类型<select aria-label="关系类型" value={relation} onChange={e=>{setRelation(e.target.value);setSelection(null);}}>
          <option value="all">全部</option>{[...new Set(packet.edges.map(e=>e.relation))].map(k=><option key={k} value={k}>{relationshipLabels[k]}</option>)}
        </select></label>
        <label>展开跳数<select aria-label="展开跳数" value={hops} onChange={e=>{
          const value=Number(e.target.value);setHops(value);setRange(value===3?"history":"nearby");setSelection(null);
        }}><option value="1">1 跳</option><option value="2">2 跳</option><option value="3">3 跳</option></select></label>
        <button className="upstream" onClick={()=>changeRange(range==="nearby"?"history":"nearby")}>{range==="nearby"?"展开更早记录":"折叠更早记录"}</button>
        <div className="filter-context"><b>文件身份</b><span>{fileName(packet.sourceFileId)}</span>{packet.relatedFileId&&<span>{fileName(packet.relatedFileId)}</span>}</div>
      </aside>
      <section className="graph" aria-label="传播关系画布">
        <div className="graph-head"><h2>证据路径</h2><span>{nodes.length} 节点 · {edges.length} 关系</span></div>
        {nodes.length ? <Graph packet={packet} nodes={nodes} edges={edges} selection={selection} onSelect={setSelection} reset={reset} focusRequest={focusRequest}/> :
          <div className="empty"><strong>当前条件下没有可画的关系</strong><span>切回「明确记录」或调整关系筛选。</span></div>}
        {visibleLevels.includes("computed")&&<p className="scope-note" data-testid="computed">列表显示相对发布时间。时间差由原始时间计算。</p>}
        {visibleLevels.includes("inferred")&&<p className="scope-note" data-testid="inferred">本案例未添加推断关系。</p>}
      </section>
      {(currentNode||currentEdge)&&<aside className="inspector" aria-label="证据详情">
        <div className="inspect-top"><h2>证据详情</h2><button onClick={()=>setSelection(null)}>关闭</button></div>
        <h3>{currentNode?.label??relationshipLabels[currentEdge!.relation]}</h3>
        <p className="evidence-type">{currentNode?kindLabels[currentNode.kind]:levelLabels[currentEdge!.evidenceLevel]}</p>
        {currentEdge&&<p className="direction">{byId.get(currentEdge.source)?.label} → {byId.get(currentEdge.target)?.label}</p>}
        {currentNode?.id===packet.anchorId&&<button className="anchor-action" onClick={investigate}>从这个发布回查</button>}
        {selectedIds.map(id=>{
          const item=evidence.get(id);
          if(!item) return null;
          return <EvidenceCard key={id} item={item} field={currentEdge?.evidenceRefs.find(r=>r.eventId===id)?.field}/>;
        })}
      </aside>}
    </div>
    <details className="records" open>
      <summary>按序证据 <span>{rows.length} 条 · UTC</span></summary>
      {rows.length ? <div className="record-scroll"><table>
        <thead><tr>{["时间","记录","执行者","操作","文件","等级"].map(s=><th key={s} scope="col">{s}</th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row.eventId} data-record={row.recordId} className={selectedIds.includes(row.eventId)?"active":""}>
          <td>{row.timestamp.slice(5,10)} {row.timestamp.slice(11,19)}{visibleLevels.includes("computed")&&<small>{duration(row.timeUs-seed.timeUs)}</small>}</td>
          <td><button aria-pressed={selectedIds.includes(row.eventId)} onClick={()=>selectRow(row)}>#{row.recordId??shortId(row.eventId)}</button></td>
          <td>{row.actor?.replace(/^.*person:/,"").replace(/_/g," ")??"未归属"}</td>
          <td>{operationLabels[row.eventType]??row.eventType}</td><td>{fileName(row.fileId)}</td><td>明确记录</td>
        </tr>)}</tbody>
      </table></div> : <p className="scope-note">没有符合条件的证据。</p>}
    </details>
  </main>;
}

function Field({label,children}:{label:string;children:ReactNode}) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}
function EvidenceCard({item,field}:{item:Evidence;field?:string}) {
  return <article className="evidence">
    <h4>#{item.recordId} · {operationLabels[item.eventType]??item.eventType}</h4>
    <dl>
      <Field label="事件 ID">{item.eventId}</Field><Field label="时间">{item.timestamp}</Field>
      <Field label="数据集">{item.dataset}</Field><Field label="源文件">{item.sourceFile}</Field>
      <Field label="JSON Pointer">{item.pointer}</Field>
      {field&&<Field label="相关字段">{field}</Field>}
    </dl>
    <details><summary>原始字段</summary><pre>{JSON.stringify(item.raw,null,2)}</pre></details>
  </article>;
}
createRoot(document.getElementById("provenance-root")!).render(<App/>);
