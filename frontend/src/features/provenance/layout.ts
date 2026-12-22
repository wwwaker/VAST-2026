import type {Edge, Node} from "./model";

export const scene = {width: 1050, height: 440};
export type Point = {x: number; y: number; width: number; height: number};
const slotX = [108, 290, 504, 741, 943];
const kindOrder = {agent: 0, file: 1, public: 2, event: 3, channel: 4};

export function layerLayout(nodes: Node[], edges: Edge[]) {
  const slots = new Map(nodes.map(node => [node.id,node.slot]));
  for (let i=0; i<nodes.length; i++) {
    let changed = false;
    for (const {source,target} of edges) {
      const from = slots.get(source), to = slots.get(target);
      if (from !== undefined && to !== undefined && to <= from && from < slotX.length - 1) {
        slots.set(target,from+1);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const buckets = new Map<string,Node[]>();
  for (const node of nodes) {
    const key = node.lane + ":" + slots.get(node.id);
    const bucket = buckets.get(key) ?? [];
    bucket.push(node);
    buckets.set(key,bucket);
  }

  const result = new Map<string,Point>();
  for (const [key,bucket] of buckets) {
    const priorY = (node: Node) => {
      const ys = edges.filter(edge => edge.target === node.id)
        .flatMap(edge => result.get(edge.source)?.y ?? []);
      return ys.length ? ys.reduce((a,b)=>a+b,0)/ys.length : 0;
    };
    bucket.sort((a,b)=>kindOrder[a.kind]-kindOrder[b.kind] ||
      a.timeUs-b.timeUs || priorY(a)-priorY(b) || a.id.localeCompare(b.id));
    const base = key.startsWith("source") ? 122 : 337;
    const step = bucket.length > 2 ? 44 : 66;
    bucket.forEach((node,index) => {
      const width = node.kind === "file" ? 196 : node.kind === "public" ? 156 : node.kind === "agent" ? 146 : 130;
      const height = node.kind === "public" ? 66 : node.kind === "agent" ? 41 : 51;
      result.set(node.id,{x:slotX[slots.get(node.id) ?? 0], y:base+(index-(bucket.length-1)/2)*step,width,height});
    });
  }
  return result;
}

export function edgeGeometry(source: Point, target: Point) {
  const x1=source.x+source.width/2, x2=target.x-target.width/2-6;
  const bend=Math.max(11,(x2-x1)*.49);
  return {
    path:`M${x1},${source.y} C${x1+bend},${source.y} ${x2-bend},${target.y} ${x2},${target.y}`,
    x:(x1+x2)/2,
    y:(source.y+target.y)/2-6,
  };
}
