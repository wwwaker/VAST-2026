// Adapted for the MC3 gallery. See SOURCES.md for changes.
import { useEffect, useState } from 'react';
import dagre from '@dagrejs/dagre';
import {
  ReactFlow,
  useNodesInitialized, Controls, Background, MiniMap,
  ReactFlowProvider,
  addEdge,
  Connection,
  CoordinateExtent,
  Position,
  useNodesState,
  useEdgesState,
  MarkerType,
  EdgeMarker,
  Panel,
  useReactFlow,
} from '@xyflow/react';



import styles from './layouting.module.css';


const LayoutFlow = ({initialItems,onPick}) => {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialItems.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialItems.edges);
  const { fitView } = useReactFlow();
  const initialized = useNodesInitialized();
  const [layout, setLayout] = useState(0);
  useEffect(() => {
    if (initialized && layout) fitView({padding:0.08});
  }, [initialized, layout, fitView]);

  const onLayout = (direction: string) => {
    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));
    const isHorizontal = direction === 'LR';
    dagreGraph.setGraph({ rankdir: direction, ranksep: 85, nodesep: 44 });

    nodes.forEach((node) => {
      dagreGraph.setNode(node.id, { width: 150, height: 50 });
    });

    edges.forEach((edge) => {
      dagreGraph.setEdge(edge.source, edge.target);
    });

    dagre.layout(dagreGraph);

    const layoutedNodes = nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);

      return {
        ...node,
        targetPosition: isHorizontal ? Position.Left : Position.Top,
        sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
        position: {
          x: nodeWithPosition.x,
          y: nodeWithPosition.y,
        },
      };
    });

    setNodes(layoutedNodes);
    setLayout(version=>version+1);
  };

  const unselect = () => {
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
  };

  const changeMarker = () => {
    setEdges((eds) =>
      eds.map((e) => ({
        ...e,
        markerEnd: {
          type: (e.markerEnd as EdgeMarker)?.type === MarkerType.Arrow ? MarkerType.ArrowClosed : MarkerType.Arrow,
        },
      }))
    );
  };

  return (
    <div className={styles.layoutflow} style={{height:"100%"}}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        colorMode="dark"
        nodesConnectable={false} deleteKeyCode={null}
        onNodeClick={(_,n)=>onPick(n.data.events)}
        onEdgeClick={(_,e)=>onPick(e.data.events)}
        onInit={() => onLayout('LR')}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
      >
        <Controls />
        <Background /><MiniMap pannable zoomable nodeColor={n=>n.style?.borderColor} />
      </ReactFlow>
      <Panel position="top-right">
        <button onClick={() => onLayout('TB')}>纵向</button>
        <button onClick={() => onLayout('LR')}>横向</button>
        <button onClick={() => unselect()}>取消选中</button>
        <button onClick={() => changeMarker()}>切换箭头</button>
        <button onClick={() => fitView()}>适应画布</button>
        <button onClick={() => fitView({ nodes: nodes.slice(0, 2) })}>聚焦起点</button>
      </Panel>
    </div>
  );
};

export default (props) => (
  <ReactFlowProvider>
    <LayoutFlow {...props} />
  </ReactFlowProvider>
);
