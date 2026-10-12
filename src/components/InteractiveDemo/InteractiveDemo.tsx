import { useCallback, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

// Custom Node Components
const TopicNode = ({ data }: { data: { label: string; color?: string; icon?: string } }) => {
  return (
    <div
      className={`px-4 py-3 rounded-xl shadow-lg border-2 min-w-[140px] text-center transition-all duration-200 hover:scale-105 hover:shadow-xl ${
        data.color || "bg-primary-600 border-primary-400"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-white/50 !w-3 !h-3" />
      <div className="flex items-center justify-center gap-2">
        {data.icon && <span className="text-lg">{data.icon}</span>}
        <span className="text-white font-semibold text-sm">{data.label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-white/50 !w-3 !h-3" />
    </div>
  );
};

const SubtopicNode = ({ data }: { data: { label: string; color?: string; completed?: boolean } }) => {
  return (
    <div
      className={`px-3 py-2 rounded-lg shadow-md border min-w-[120px] text-center transition-all duration-200 hover:scale-105 ${
        data.completed
          ? "bg-green-500/20 border-green-500 text-green-400"
          : data.color || "bg-ink-800 border-ink-600 text-ink-200"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-ink-400 !w-2 !h-2" />
      <div className="flex items-center justify-center gap-2">
        {data.completed && <span className="text-green-400">✓</span>}
        <span className="text-xs font-medium">{data.label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-ink-400 !w-2 !h-2" />
    </div>
  );
};

const MilestoneNode = (_props: { data: { label: string } }) => {
  return (
    <div className="w-12 h-12 rotate-45 bg-yellow-500 rounded-lg shadow-lg flex items-center justify-center border-2 border-yellow-300 transition-all duration-200 hover:scale-110">
      <Handle type="target" position={Position.Top} className="!bg-yellow-200 !w-2 !h-2 !-rotate-45" />
      <span className="-rotate-45 text-lg">🏆</span>
      <Handle type="source" position={Position.Bottom} className="!bg-yellow-200 !w-2 !h-2 !-rotate-45" />
    </div>
  );
};

// Node types registration
const nodeTypes: NodeTypes = {
  topic: TopicNode,
  subtopic: SubtopicNode,
  milestone: MilestoneNode,
};

// Initial nodes - Learning Roadmap Example
const initialNodes: Node[] = [
  // Main Title
  {
    id: "start",
    type: "topic",
    position: { x: 250, y: 0 },
    data: { label: "Start Learning", icon: "🚀", color: "bg-emerald-600 border-emerald-400" },
  },
  // Phase 1
  {
    id: "fundamentals",
    type: "topic",
    position: { x: 250, y: 100 },
    data: { label: "Fundamentals", icon: "📚", color: "bg-primary-600 border-primary-400" },
  },
  {
    id: "html",
    type: "subtopic",
    position: { x: 80, y: 180 },
    data: { label: "HTML Basics", completed: true },
  },
  {
    id: "css",
    type: "subtopic",
    position: { x: 230, y: 180 },
    data: { label: "CSS Styling", completed: true },
  },
  {
    id: "js",
    type: "subtopic",
    position: { x: 380, y: 180 },
    data: { label: "JavaScript", completed: false },
  },
  // Milestone 1
  {
    id: "milestone1",
    type: "milestone",
    position: { x: 270, y: 270 },
    data: { label: "Milestone" },
  },
  // Phase 2
  {
    id: "framework",
    type: "topic",
    position: { x: 250, y: 360 },
    data: { label: "Framework", icon: "⚛️", color: "bg-purple-600 border-purple-400" },
  },
  {
    id: "react",
    type: "subtopic",
    position: { x: 100, y: 440 },
    data: { label: "React", color: "bg-accent-900/50 border-accent-500 text-accent-300" },
  },
  {
    id: "state",
    type: "subtopic",
    position: { x: 250, y: 440 },
    data: { label: "State Management" },
  },
  {
    id: "routing",
    type: "subtopic",
    position: { x: 400, y: 440 },
    data: { label: "Routing" },
  },
  // Phase 3
  {
    id: "advanced",
    type: "topic",
    position: { x: 250, y: 530 },
    data: { label: "Advanced", icon: "🎯", color: "bg-orange-600 border-orange-400" },
  },
  // Final
  {
    id: "complete",
    type: "topic",
    position: { x: 250, y: 620 },
    data: { label: "You're Ready!", icon: "🎉", color: "bg-pink-600 border-pink-400" },
  },
];

// Initial edges
const initialEdges: Edge[] = [
  { id: "e-start-fund", source: "start", target: "fundamentals", animated: true, style: { stroke: "#10b981", strokeWidth: 2 } },
  { id: "e-fund-html", source: "fundamentals", target: "html", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-fund-css", source: "fundamentals", target: "css", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-fund-js", source: "fundamentals", target: "js", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-html-m1", source: "html", target: "milestone1", style: { stroke: "#22c55e", strokeWidth: 1.5 } },
  { id: "e-css-m1", source: "css", target: "milestone1", style: { stroke: "#22c55e", strokeWidth: 1.5 } },
  { id: "e-js-m1", source: "js", target: "milestone1", style: { stroke: "#6b7385", strokeWidth: 1.5, strokeDasharray: "5,5" } },
  { id: "e-m1-fw", source: "milestone1", target: "framework", animated: true, style: { stroke: "#a855f7", strokeWidth: 2 } },
  { id: "e-fw-react", source: "framework", target: "react", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-fw-state", source: "framework", target: "state", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-fw-routing", source: "framework", target: "routing", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-react-adv", source: "react", target: "advanced", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-state-adv", source: "state", target: "advanced", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-routing-adv", source: "routing", target: "advanced", style: { stroke: "#6b7385", strokeWidth: 1.5 } },
  { id: "e-adv-complete", source: "advanced", target: "complete", animated: true, style: { stroke: "#ec4899", strokeWidth: 2 } },
];

export default function InteractiveDemo() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
    
    // Toggle completed status for subtopic nodes
    if (node.type === "subtopic") {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === node.id) {
            return {
              ...n,
              data: {
                ...n.data,
                completed: !n.data.completed,
              },
            };
          }
          return n;
        })
      );
    }
  }, [setNodes]);

  return (
    <div className="w-full h-[600px] rounded-2xl overflow-hidden border border-ink-700/50 bg-[#0d1117] shadow-2xl">
      {/* Header */}
      <div className="bg-ink-900 px-4 py-3 border-b border-ink-700/50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
          </div>
          <span className="text-ink-400 text-sm font-medium">Frontend Developer Roadmap</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-500">
          <span className="px-2 py-1 rounded bg-ink-800 border border-ink-700">
            🖱️ Drag to move
          </span>
          <span className="px-2 py-1 rounded bg-ink-800 border border-ink-700">
            🔍 Scroll to zoom
          </span>
          <span className="px-2 py-1 rounded bg-ink-800 border border-ink-700">
            👆 Click to complete
          </span>
        </div>
      </div>

      {/* ReactFlow Canvas */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        className="bg-[#0d1117]"
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#1e293b" gap={20} size={1} />
        <Controls 
          className="!bg-ink-800 !border-ink-700 !rounded-xl !shadow-lg [&>button]:!bg-ink-700 [&>button]:!border-ink-600 [&>button]:!text-ink-300 [&>button:hover]:!bg-ink-600"
        />
        <MiniMap
          className="!bg-ink-900 !border-ink-700 !rounded-xl"
          nodeColor={(node) => {
            if (node.type === "topic") return "#0ea5e9";
            if (node.type === "milestone") return "#f59e0b";
            if (node.data?.completed) return "#22c55e";
            return "#475569";
          }}
          maskColor="rgba(0,0,0,0.8)"
        />
      </ReactFlow>

      {/* Selected node info */}
      {selectedNode && (
        <div className="absolute bottom-20 left-4 bg-ink-900/95 backdrop-blur-sm rounded-xl p-3 border border-ink-700 shadow-xl animate-fade-in-up max-w-[200px]">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-2 h-2 rounded-full ${selectedNode.data?.completed ? "bg-green-500" : "bg-primary-500"}`}></div>
            <span className="text-white text-sm font-medium">{selectedNode.data?.label as string}</span>
          </div>
          <p className="text-ink-400 text-xs">
            {selectedNode.type === "subtopic" 
              ? (selectedNode.data?.completed ? "✅ Completed!" : "Click to mark as complete")
              : "Drag to reposition"}
          </p>
        </div>
      )}
    </div>
  );
}
