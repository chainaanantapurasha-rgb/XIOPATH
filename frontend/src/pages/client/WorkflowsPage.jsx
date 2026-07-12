/**
 * XIOPATH — Workflow Studio v2
 * =================================
 * Enterprise-grade Visual DAG builder.
 * Dynamically reads node types from the v5 Type Registry.
 * Full integration with the v5 workflowsAPI.
 */
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  addEdge, useNodesState, useEdgesState,
  Handle, Position, Panel
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Network, Plus, Save, Trash2, Play, GitBranch, Zap,
  Activity, Settings, Eye, Globe, Type, MousePointer, 
  FolderPlus, FolderOpen, ShieldCheck, CheckCircle2
} from 'lucide-react';
import { typesAPI, workflowsAPI } from '../../lib/api-v2';

// ─── Custom Node Component ─────────────────────────────
function WorkflowNode({ data, selected }) {
  const Icon = data.icon || Zap;
  return (
    <div style={{
      background: selected ? 'var(--xp-bg-elevated)' : 'var(--xp-bg-surface)',
      border: `1px solid ${selected ? 'var(--xp-cyan)' : 'var(--xp-border-default)'}`,
      borderRadius: 'var(--xp-radius-lg)',
      padding: '12px 16px',
      minWidth: '220px',
      boxShadow: selected ? 'var(--xp-shadow-glow-cyan)' : 'var(--xp-shadow-sm)',
      transition: 'all 200ms ease',
    }}>
      <Handle type="target" position={Position.Top}
        style={{ background: 'var(--xp-purple)', width: '8px', height: '8px', border: '2px solid var(--xp-bg-surface)' }}
      />
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
        <div style={{
          width: 32, height: 32, borderRadius: 'var(--xp-radius-md)',
          background: `${data.color || 'var(--xp-cyan)'}15`,
          border: `1px solid ${data.color || 'var(--xp-cyan)'}40`,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon size={16} style={{ color: data.color || 'var(--xp-cyan)' }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: 'var(--xp-font-body)', fontSize: '13px',
            fontWeight: '600', color: 'var(--xp-text-primary)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {data.label}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--xp-text-muted)', fontFamily: 'var(--xp-font-mono)' }}>
            {data.type_id || 'custom'}
          </div>
        </div>
      </div>
      
      {data.description && (
        <div style={{ fontSize: '11px', color: 'var(--xp-text-secondary)', marginBottom: '8px', lineHeight: 1.4 }}>
          {data.description}
        </div>
      )}

      {data.is_builtin && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '9px', padding: '2px 6px', background: 'var(--xp-bg-subtle)', color: 'var(--xp-text-muted)', borderRadius: 'var(--xp-radius-full)', fontWeight: 600 }}>
          <ShieldCheck size={10} /> BUILT-IN
        </div>
      )}
      
      <Handle type="source" position={Position.Bottom}
        style={{ background: 'var(--xp-cyan)', width: '8px', height: '8px', border: '2px solid var(--xp-bg-surface)' }}
      />
    </div>
  );
}

const nodeTypes = { workflow: WorkflowNode };

export default function WorkflowsPage() {
  // Registry Data
  const [registryNodes, setRegistryNodes] = useState([]);
  
  // Workflows List Data
  const [savedWorkflows, setSavedWorkflows] = useState([]);
  const [activeWorkflow, setActiveWorkflow] = useState(null);

  // Canvas State
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [workflowName, setWorkflowName] = useState('Untitled Workflow');
  const [saving, setSaving] = useState(false);

  // Fetch Types from Registry (action_type)
  useEffect(() => {
    typesAPI.list('action_type').then(res => {
      const actions = res.data?.types || [];
      const templates = actions.map(act => ({
        type_id: act.name,
        label: act.display_name || act.name,
        description: act.description,
        is_builtin: act.is_builtin,
        // Map common names to icons/colors dynamically
        icon: act.name.includes('navigate') ? Globe : 
              act.name.includes('click') ? MousePointer : 
              act.name.includes('extract') ? Eye : 
              act.name.includes('condition') ? GitBranch : Zap,
        color: act.name.includes('navigate') ? 'var(--xp-cyan)' :
               act.name.includes('click') ? 'var(--xp-purple)' :
               act.name.includes('condition') ? 'var(--xp-warning)' : 'var(--xp-blue)'
      }));
      setRegistryNodes(templates);
    }).catch(console.error);
    
    fetchWorkflowsList();
  }, []);

  const fetchWorkflowsList = async () => {
    try {
      const res = await workflowsAPI.list();
      setSavedWorkflows(res.data?.workflows || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadWorkflow = async (wf) => {
    try {
      const res = await workflowsAPI.get(wf.id);
      const data = res.data;
      setActiveWorkflow(data.id);
      setWorkflowName(data.name || 'Untitled Workflow');
      
      // Parse layout if stored in metadata
      const layoutNodes = data.metadata?.layout?.nodes || [];
      const layoutEdges = data.metadata?.layout?.edges || [];
      
      setNodes(layoutNodes);
      setEdges(layoutEdges);
    } catch (err) {
      alert("Failed to load workflow.");
    }
  };

  const createNew = () => {
    setActiveWorkflow(null);
    setWorkflowName('New Workflow');
    setNodes([{
      id: 'start', type: 'workflow', position: { x: 250, y: 100 },
      data: { label: 'Start Trigger', type_id: 'trigger', icon: Play, color: 'var(--xp-success)' },
    }]);
    setEdges([]);
  };

  const onConnect = useCallback((params) => {
    setEdges((eds) => addEdge({
      ...params,
      animated: true,
      style: { stroke: 'var(--xp-cyan)', strokeWidth: 2 },
    }, eds));
  }, [setEdges]);

  const addNodeToCanvas = (template) => {
    const id = `node_${Date.now()}`;
    const newNode = {
      id,
      type: 'workflow',
      position: { x: 300, y: (nodes.length + 1) * 150 },
      data: { ...template },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      name: workflowName,
      status: 'draft',
      metadata: {
        layout: { nodes, edges }
      }
    };
    
    try {
      if (activeWorkflow) {
        await workflowsAPI.update(activeWorkflow, payload);
      } else {
        const res = await workflowsAPI.create(payload);
        setActiveWorkflow(res.data.id);
      }
      fetchWorkflowsList();
      alert('Workflow saved successfully!');
    } catch (err) {
      alert('Failed to save workflow: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="xp-animate-fade-in" style={{ display: 'flex', height: '100%', width: '100%' }}>
      
      {/* ─── Left Sidebar: Workflows List ───────────────────────── */}
      <div style={{
        width: '280px', flexShrink: 0, borderRight: '1px solid var(--xp-border-default)',
        background: 'var(--xp-bg-surface)', display: 'flex', flexDirection: 'column'
      }}>
        <div style={{ padding: 'var(--xp-space-4)', borderBottom: '1px solid var(--xp-border-subtle)' }}>
          <h2 style={{ margin: '0 0 var(--xp-space-3)', fontSize: 'var(--xp-text-lg)', color: 'var(--xp-text-primary)' }}>
            Workflow Studio
          </h2>
          <button className="xp-btn xp-btn-primary" style={{ width: '100%' }} onClick={createNew}>
            <Plus size={16} /> New Workflow
          </button>
        </div>
        
        <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--xp-space-3)' }}>
          <div style={{ fontSize: 'var(--xp-text-xs)', textTransform: 'uppercase', color: 'var(--xp-text-muted)', marginBottom: '8px' }}>
            Saved Workflows
          </div>
          {savedWorkflows.length === 0 ? (
            <div style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', textAlign: 'center', marginTop: '20px' }}>
              No workflows found.
            </div>
          ) : (
            savedWorkflows.map(wf => (
              <div 
                key={wf.id}
                onClick={() => loadWorkflow(wf)}
                style={{
                  padding: '10px 12px', borderRadius: 'var(--xp-radius-md)', cursor: 'pointer',
                  background: activeWorkflow === wf.id ? 'var(--xp-bg-elevated)' : 'transparent',
                  border: `1px solid ${activeWorkflow === wf.id ? 'var(--xp-cyan)' : 'transparent'}`,
                  marginBottom: '4px', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '8px'
                }}
              >
                <Network size={14} color={activeWorkflow === wf.id ? 'var(--xp-cyan)' : 'var(--xp-text-muted)'} />
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div style={{ fontSize: 'var(--xp-text-sm)', color: activeWorkflow === wf.id ? 'var(--xp-cyan)' : 'var(--xp-text-primary)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {wf.name}
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--xp-text-muted)', fontFamily: 'var(--xp-font-mono)' }}>
                    {wf.id.slice(0,8)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ─── Main Canvas Area ───────────────────────────────────── */}
      <div style={{ flex: 1, position: 'relative', background: 'var(--xp-bg-void)' }}>
        {nodes.length === 0 && !activeWorkflow ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--xp-text-muted)', flexDirection: 'column', gap: '16px' }}>
            <Network size={48} style={{ opacity: 0.2 }} />
            <div style={{ fontSize: 'var(--xp-text-lg)' }}>Select or create a workflow to begin</div>
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            style={{ background: 'var(--xp-bg-void)' }}
          >
            <Background color="var(--xp-border-strong)" gap={24} size={2} />
            <Controls style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)' }} />
            <MiniMap 
              nodeColor={n => n.data.color || 'var(--xp-cyan)'} 
              style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: '8px' }} 
            />
            
            <Panel position="top-left" style={{ margin: '16px', background: 'var(--xp-bg-surface)', padding: '8px 16px', borderRadius: 'var(--xp-radius-full)', border: '1px solid var(--xp-border-default)', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: 'var(--xp-shadow-lg)' }}>
              <input 
                value={workflowName} 
                onChange={e => setWorkflowName(e.target.value)}
                style={{ background: 'transparent', border: 'none', color: 'var(--xp-text-primary)', fontSize: '16px', fontWeight: 600, outline: 'none', width: '200px' }}
              />
              <div style={{ width: '1px', height: '20px', background: 'var(--xp-border-strong)' }} />
              <button onClick={handleSave} disabled={saving} className="xp-btn xp-btn-ghost" style={{ padding: '4px 8px', height: 'auto', color: 'var(--xp-cyan)' }}>
                <Save size={16} style={{ marginRight: 6 }} /> {saving ? 'Saving...' : 'Save'}
              </button>
            </Panel>
          </ReactFlow>
        )}
      </div>

      {/* ─── Right Sidebar: Node Library ───────────────────────── */}
      <div style={{
        width: '260px', flexShrink: 0, borderLeft: '1px solid var(--xp-border-default)',
        background: 'var(--xp-bg-surface)', display: 'flex', flexDirection: 'column'
      }}>
        <div style={{ padding: 'var(--xp-space-4)', borderBottom: '1px solid var(--xp-border-subtle)' }}>
          <h3 style={{ margin: 0, fontSize: 'var(--xp-text-base)', color: 'var(--xp-text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FolderOpen size={16} /> Registry Nodes
          </h3>
        </div>
        
        <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--xp-space-3)' }}>
          <p style={{ fontSize: '11px', color: 'var(--xp-text-muted)', marginBottom: '12px', lineHeight: 1.4 }}>
            These action types are loaded dynamically from the v5 Type Registry. Click to add to canvas.
          </p>
          
          <div style={{ display: 'grid', gap: '8px' }}>
            {registryNodes.map(node => (
              <div 
                key={node.type_id}
                onClick={() => addNodeToCanvas(node)}
                style={{
                  padding: '10px', background: 'var(--xp-bg-base)', border: '1px solid var(--xp-border-subtle)',
                  borderRadius: 'var(--xp-radius-md)', cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: '10px'
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = node.color; e.currentTarget.style.background = 'var(--xp-bg-elevated)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--xp-border-subtle)'; e.currentTarget.style.background = 'var(--xp-bg-base)'; }}
              >
                <div style={{ color: node.color }}>
                  <node.icon size={16} />
                </div>
                <div>
                  <div style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-primary)', fontWeight: 500 }}>{node.label}</div>
                  <div style={{ fontSize: '10px', color: 'var(--xp-text-muted)', fontFamily: 'var(--xp-font-mono)' }}>{node.type_id}</div>
                </div>
              </div>
            ))}
            
            {registryNodes.length === 0 && (
              <div style={{ textAlign: 'center', color: 'var(--xp-text-muted)', fontSize: '12px', marginTop: '20px' }}>
                Loading registry...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
