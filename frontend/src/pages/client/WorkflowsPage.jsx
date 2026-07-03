/**
 * XIOPATH — Workflow Studio Page
 * =================================
 * Visual DAG builder using ReactFlow.
 * Create, edit, and manage automation workflow graphs.
 */
import React, { useState, useCallback, useMemo } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  addEdge, useNodesState, useEdgesState,
  Handle, Position, Panel
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Network, Plus, Save, Trash2, Play, Upload, Download,
  Globe, MousePointer, Type, Clock, Zap, GitBranch, X,
  Settings, Eye
} from 'lucide-react';
import api from '../../lib/api';

// ─── Custom Node Component ─────────────────────────────
function WorkflowNode({ data, selected }) {
  const Icon = data.icon || Zap;
  return (
    <div style={{
      background: selected ? 'var(--xp-bg-elevated)' : 'var(--xp-bg-surface)',
      border: `1px solid ${selected ? 'var(--xp-cyan)' : 'var(--xp-border-default)'}`,
      borderRadius: 'var(--xp-radius-lg)',
      padding: '12px 16px',
      minWidth: '180px',
      boxShadow: selected ? 'var(--xp-shadow-glow-cyan)' : 'var(--xp-shadow-sm)',
      transition: 'all 200ms ease',
    }}>
      <Handle type="target" position={Position.Top}
        style={{ background: 'var(--xp-purple)', width: '8px', height: '8px', border: '2px solid var(--xp-bg-surface)' }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
        <div style={{
          width: 28, height: 28, borderRadius: 'var(--xp-radius-md)',
          background: `${data.color || 'var(--xp-cyan)'}18`,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon size={14} style={{ color: data.color || 'var(--xp-cyan)' }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: 'var(--xp-font-body)', fontSize: '12px',
            fontWeight: '600', color: 'var(--xp-text-primary)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {data.label}
          </div>
          <div style={{ fontSize: '10px', color: 'var(--xp-text-muted)' }}>
            {data.type_label || 'Action'}
          </div>
        </div>
      </div>
      {data.intent && (
        <div style={{
          padding: '4px 8px', background: 'var(--xp-bg-base)',
          borderRadius: 'var(--xp-radius-sm)', fontSize: '10px',
          fontFamily: 'var(--xp-font-mono)', color: 'var(--xp-text-secondary)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {data.intent}
        </div>
      )}
      <Handle type="source" position={Position.Bottom}
        style={{ background: 'var(--xp-cyan)', width: '8px', height: '8px', border: '2px solid var(--xp-bg-surface)' }}
      />
    </div>
  );
}

const nodeTypes = { workflow: WorkflowNode };

const NODE_TEMPLATES = [
  { type: 'navigate', label: 'Navigate', icon: Globe, color: 'var(--xp-cyan)', type_label: 'Navigation' },
  { type: 'click', label: 'Click Element', icon: MousePointer, color: 'var(--xp-purple)', type_label: 'Interaction' },
  { type: 'type', label: 'Type Text', icon: Type, color: 'var(--xp-blue)', type_label: 'Input' },
  { type: 'wait', label: 'Wait', icon: Clock, color: 'var(--xp-warning)', type_label: 'Delay' },
  { type: 'extract', label: 'Extract Data', icon: Eye, color: 'var(--xp-success)', type_label: 'Extraction' },
  { type: 'condition', label: 'Condition', icon: GitBranch, color: 'var(--xp-danger)', type_label: 'Logic' },
];

// Initial example workflow
const INITIAL_NODES = [
  {
    id: '1', type: 'workflow', position: { x: 250, y: 50 },
    data: { label: 'Start: Navigate', icon: Globe, color: 'var(--xp-cyan)', type_label: 'Navigation', intent: 'navigate_to_url' },
  },
  {
    id: '2', type: 'workflow', position: { x: 250, y: 200 },
    data: { label: 'Login Action', icon: MousePointer, color: 'var(--xp-purple)', type_label: 'Interaction', intent: 'click_login_button' },
  },
  {
    id: '3', type: 'workflow', position: { x: 250, y: 350 },
    data: { label: 'Enter Credentials', icon: Type, color: 'var(--xp-blue)', type_label: 'Input', intent: 'type_credentials' },
  },
];

const INITIAL_EDGES = [
  { id: 'e1-2', source: '1', target: '2', animated: true, style: { stroke: 'var(--xp-cyan)', strokeWidth: 2 } },
  { id: 'e2-3', source: '2', target: '3', animated: true, style: { stroke: 'var(--xp-cyan)', strokeWidth: 2 } },
];

export default function WorkflowsPage() {
  const [nodes, setNodes, onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);
  const [showNodePanel, setShowNodePanel] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);
  const [workflowName, setWorkflowName] = useState('Untitled Workflow');

  const onConnect = useCallback((params) => {
    setEdges((eds) => addEdge({
      ...params,
      animated: true,
      style: { stroke: 'var(--xp-cyan)', strokeWidth: 2 },
    }, eds));
  }, [setEdges]);

  const addNode = (template) => {
    const id = `node_${Date.now()}`;
    const newNode = {
      id,
      type: 'workflow',
      position: { x: 250, y: (nodes.length + 1) * 150 },
      data: {
        label: template.label,
        icon: template.icon,
        color: template.color,
        type_label: template.type_label,
        intent: '',
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setShowNodePanel(false);
  };

  const removeSelected = () => {
    setNodes((nds) => nds.filter((n) => !n.selected));
    setEdges((eds) => eds.filter((e) => {
      const selectedNodeIds = nodes.filter((n) => n.selected).map((n) => n.id);
      return !selectedNodeIds.includes(e.source) && !selectedNodeIds.includes(e.target);
    }));
  };

  const handleSave = async () => {
    const workflow = {
      name: workflowName,
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.data.type_label,
        label: n.data.label,
        intent: n.data.intent,
        position: n.position,
      })),
      edges: edges.map((e) => ({ source: e.source, target: e.target })),
    };
    try {
      await api.post('/memory/workflow', workflow);
      alert('Workflow saved!');
    } catch {
      // Save locally if endpoint doesn't exist
      localStorage.setItem(`xp_workflow_${Date.now()}`, JSON.stringify(workflow));
      alert('Workflow saved locally!');
    }
  };

  const handleExport = () => {
    const data = JSON.stringify({ name: workflowName, nodes, edges }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workflowName.replace(/\s+/g, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.nodes) setNodes(data.nodes);
          if (data.edges) setEdges(data.edges);
          if (data.name) setWorkflowName(data.name);
        } catch { alert('Invalid workflow file.'); }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  return (
    <div className="xp-animate-fade-in" style={{ height: 'calc(100vh - var(--xp-topbar-height) - var(--xp-space-12))' }}>
      {/* ─── Page Header ──────────────────────────── */}
      <div className="xp-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-3)' }}>
          <Network size={22} style={{ color: 'var(--xp-cyan)' }} />
          <div>
            <input
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              style={{
                background: 'none', border: 'none', outline: 'none', padding: 0,
                fontFamily: 'var(--xp-font-display)', fontSize: 'var(--xp-text-2xl)',
                fontWeight: 'var(--xp-weight-bold)', color: 'var(--xp-text-primary)',
                width: '300px',
              }}
            />
            <p className="xp-page-subtitle">{nodes.length} nodes · {edges.length} connections</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--xp-space-2)' }}>
          <button className="xp-btn xp-btn-ghost" onClick={handleImport}><Upload size={14} /> Import</button>
          <button className="xp-btn xp-btn-ghost" onClick={handleExport}><Download size={14} /> Export</button>
          <button className="xp-btn xp-btn-secondary" onClick={removeSelected}><Trash2 size={14} /> Delete</button>
          <button className="xp-btn xp-btn-primary" onClick={handleSave}><Save size={14} /> Save</button>
        </div>
      </div>

      {/* ─── ReactFlow Canvas ─────────────────────── */}
      <div style={{
        height: 'calc(100% - 80px)', borderRadius: 'var(--xp-radius-xl)',
        border: '1px solid var(--xp-border-subtle)', overflow: 'hidden',
        background: 'var(--xp-bg-void)',
      }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          snapToGrid
          snapGrid={[16, 16]}
          colorMode="dark"
        >
          <Background color="rgba(255,255,255,0.03)" gap={16} />
          <Controls
            style={{ background: 'var(--xp-bg-elevated)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-md)' }}
          />
          <MiniMap
            style={{ background: 'var(--xp-bg-base)', border: '1px solid var(--xp-border-subtle)' }}
            maskColor="rgba(10, 10, 15, 0.7)"
            nodeColor="var(--xp-cyan)"
          />

          {/* Add Node Panel */}
          <Panel position="top-left" style={{ margin: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--xp-space-2)' }}>
              <button
                className="xp-btn xp-btn-primary xp-btn-sm"
                onClick={() => setShowNodePanel(!showNodePanel)}
              >
                {showNodePanel ? <X size={14} /> : <Plus size={14} />}
                {showNodePanel ? 'Close' : 'Add Node'}
              </button>

              {showNodePanel && (
                <div style={{
                  background: 'var(--xp-bg-elevated)', border: '1px solid var(--xp-border-default)',
                  borderRadius: 'var(--xp-radius-lg)', padding: 'var(--xp-space-2)',
                  boxShadow: 'var(--xp-shadow-lg)', minWidth: '200px',
                }} className="xp-animate-scale-in">
                  <div style={{
                    fontSize: 'var(--xp-text-xs)', fontWeight: 'var(--xp-weight-medium)',
                    color: 'var(--xp-text-muted)', padding: '6px 8px',
                    textTransform: 'uppercase', letterSpacing: '0.05em',
                  }}>
                    Node Types
                  </div>
                  {NODE_TEMPLATES.map((tpl) => {
                    const TplIcon = tpl.icon;
                    return (
                      <button
                        key={tpl.type}
                        onClick={() => addNode(tpl)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '8px', width: '100%',
                          padding: '8px', background: 'transparent', border: 'none',
                          borderRadius: 'var(--xp-radius-md)', cursor: 'pointer',
                          color: 'var(--xp-text-primary)', fontFamily: 'var(--xp-font-body)',
                          fontSize: 'var(--xp-text-sm)', transition: 'background 100ms', textAlign: 'left',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <div style={{
                          width: 24, height: 24, borderRadius: 'var(--xp-radius-sm)',
                          background: `${tpl.color}18`, display: 'flex',
                          alignItems: 'center', justifyContent: 'center',
                        }}>
                          <TplIcon size={12} style={{ color: tpl.color }} />
                        </div>
                        <div>
                          <div style={{ fontWeight: '500' }}>{tpl.label}</div>
                          <div style={{ fontSize: '10px', color: 'var(--xp-text-muted)' }}>{tpl.type_label}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>
        </ReactFlow>
      </div>
    </div>
  );
}
