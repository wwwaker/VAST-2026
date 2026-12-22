import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { select, zoom, zoomIdentity } from "d3";
import { kindLabels, relationshipLabels, levelLabels, shortId, timeLabel, type Edge, type Node, type Packet, type Selection } from "./model";
import { edgeGeometry, layerLayout, scene } from "./layout";

interface Props {
  packet: Packet;
  nodes: Node[];
  edges: Edge[];
  selection: Selection | null;
  onSelect: (selection: Selection) => void;
  reset: number;
  focusRequest: {id: string; version: number} | null;
}

const activate = (event: KeyboardEvent, action: () => void) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
};

const displayActor = (s: string) => s.replace(/^.*person:/, "").replace(/_/g," ");
function nodeLines(node: Node, packet: Packet): [string, string] {
  const event = packet.events.find(e=>e.eventId === node.evidenceIds[0]);
  if (node.kind === "file") {
    const split = node.label.indexOf("_");
    return split > 0 ? [node.label.slice(0,split), node.label.slice(split)] : [node.label,""];
  }
  if (node.kind === "agent") return [displayActor(node.label), node.id.includes("@target:") ? "任务接收方" : "执行者"];
  if (node.kind === "event") return [node.label, "#" + shortId(node.id) + " · " + (event ? event.timestamp.slice(11,19) : "")];
  if (node.kind === "public") return [node.label, event ? timeLabel(event.timestamp) : ""];
  return [node.label,""];
}

export function Graph({packet,nodes,edges,selection,onSelect,reset,focusRequest}: Props) {
  const ref=useRef<SVGSVGElement>(null);
  const control=useRef<ReturnType<typeof zoom> | null>(null);
  const [transform,setTransform]=useState(zoomIdentity);
  const [hover,setHover]=useState<Selection|null>(null);
  const positions=layerLayout(packet.nodes,packet.edges);
  const active=hover ?? selection;
  const activeNode=active?.kind === "node" ? nodes.find(n=>n.id===active.key) : undefined;
  const equivalent=new Set(activeNode ? nodes.filter(n=>n.entityKey===activeNode.entityKey).map(n=>n.id) : []);
  const highlighted=new Set(edges.filter(e=>active?.kind==="edge" ? e.edgeId===active.key :
    equivalent.has(e.source)||equivalent.has(e.target)).map(e=>e.edgeId));
  const adjacent=new Set([...equivalent,...edges.filter(e=>highlighted.has(e.edgeId)).flatMap(e=>[e.source,e.target])]);
  const dim=adjacent.size>0;

  useEffect(()=>{
    if (!ref.current) return;
    const surface=select(ref.current);
    const behavior=zoom().scaleExtent([.7,3.2]).on("zoom",e=>setTransform(e.transform));
    surface.call(behavior);
    control.current=behavior;
    return ()=>{surface.on(".zoom",null);control.current=null;};
  },[]);
  useEffect(()=>{
    if(ref.current&&control.current) control.current.transform(select(ref.current),zoomIdentity);
  },[reset]);
  useEffect(()=>{
    if(!focusRequest||!ref.current||!control.current) return;
    const p=layerLayout(packet.nodes,packet.edges).get(focusRequest.id);
    if(!p) return;
    const surface=select(ref.current);
    control.current.transform(surface,zoomIdentity.translate(scene.width*.56-p.x, scene.height*.53-p.y));
    const target=[...ref.current.querySelectorAll<SVGGElement>("[data-node]")].find(e=>e.dataset.node===focusRequest.id);
    target?.focus({preventScroll:true});
  },[focusRequest,packet]);

  const scale=(factor:number)=>{ if(ref.current&&control.current) control.current.scaleBy(select(ref.current),factor); };
  return <div className="graph-surface">
    <svg ref={ref} viewBox={`0 0 ${scene.width} ${scene.height}`} aria-label="从上游操作到公开发布的两条证据轨" role="group">
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#2a3a50"/></pattern>
        <marker id="arrow" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="#819ab7"/></marker>
        <marker id="arrow-accent" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#86e2c9"/></marker>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)"/>
      <g transform={transform.toString()}>
        <rect x="14" y="35" width="1022" height="167" rx="10" className="lane lane-source"/>
        <rect x="14" y="255" width="1022" height="158" rx="10" className="lane"/>
        <text x="31" y="59" className="lane-title source">发布证据</text>
        <text x="31" y="280" className="lane-title">相关记录</text>
        <line x1="26" x2="1025" y1="228" y2="228" className="gap-line"/>
        <rect x="349" y="214" width="352" height="27" rx="5" className="gap-badge"/>
        <text x="525" y="232" textAnchor="middle" className="gap-label">两份文件之间缺少直接来源证据</text>
        {edges.map(edge=>{
          const from=positions.get(edge.source),to=positions.get(edge.target);
          if(!from||!to) return null;
          const g=edgeGeometry(from,to), sel=selection?.key===edge.edgeId;
          const emphasized=edge.relation==="cite"||highlighted.has(edge.edgeId);
          const item:Selection={kind:"edge",key:edge.edgeId};
          const a=packet.nodes.find(n=>n.id===edge.source), b=packet.nodes.find(n=>n.id===edge.target);
          const label=`${a?.label} → ${b?.label} · ${relationshipLabels[edge.relation]} · ${levelLabels[edge.evidenceLevel]}`;
          return <g key={edge.edgeId} role="button" tabIndex={0} aria-label={label} aria-pressed={sel}
            data-edge={edge.relation} className={`edge ${edge.evidenceLevel} ${emphasized?"strong":""} ${dim&&!highlighted.has(edge.edgeId)?"dim":""}`}
            onMouseEnter={()=>setHover(item)} onMouseLeave={()=>setHover(null)}
            onClick={()=>onSelect(item)} onKeyDown={e=>activate(e,()=>onSelect(item))}>
            <title>{label}</title>
            <path d={g.path} className="edge-hit"/>
            <path d={g.path} className="edge-line" markerEnd={emphasized?"url(#arrow-accent)":"url(#arrow)"}/>
            {(edge.relation==="cite"||highlighted.has(edge.edgeId))&&
              <text x={g.x} y={g.y} textAnchor="middle" className="edge-label">{relationshipLabels[edge.relation]}</text>}
          </g>;
        })}
        {nodes.map(node=>{
          const p=positions.get(node.id);
          if(!p) return null;
          const [label,sub]=nodeLines(node,packet);
          const w=p.width/2,h=p.height/2;
          const item:Selection={kind:"node",key:node.id},sel=selection?.key===node.id;
          return <g key={node.id} transform={`translate(${p.x} ${p.y})`} tabIndex={0} role="button"
            data-node={node.id} aria-label={`${kindLabels[node.kind]} ${node.label} ${sub}`} aria-pressed={sel}
            className={`node ${node.kind} ${sel?"selected":""} ${dim&&!adjacent.has(node.id)?"dim":""}`}
            onMouseEnter={()=>setHover(item)} onMouseLeave={()=>setHover(null)}
            onClick={()=>onSelect(item)} onKeyDown={e=>activate(e,()=>onSelect(item))}>
            <title>{node.label}</title>
            {node.kind==="file" ? <path className="node-border" d={`M${-w} ${-h}H${w-13}L${w} ${-h+13}V${h}H${-w}Z`}/> :
              <rect className="node-border" x={-w} y={-h} width={p.width} height={p.height} rx={node.kind==="agent"?16:7}/>}
            {node.kind==="public"&&<text y="-14" textAnchor="middle" className="public-hint">公开发布</text>}
            <text y={node.kind==="public"?6:sub?-2:4} textAnchor="middle" className="node-label">{label}</text>
            {sub&&<text y={node.kind==="public"?22:15} textAnchor="middle" className={node.kind==="file"?"file-sub":"node-sub"}>{sub}</text>}
          </g>;
        })}
      </g>
    </svg>
    <div className="zoom-tools" aria-label="画布缩放"><button onClick={()=>scale(1.24)} aria-label="放大">+</button><output aria-label="缩放比例">{Math.round(transform.k*100)}%</output><button onClick={()=>scale(1/1.24)} aria-label="缩小">−</button></div>
  </div>;
}
