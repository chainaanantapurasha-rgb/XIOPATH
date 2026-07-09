/**
 * XIOPATH — Agents & Environments Page (Phase F.4)
 * ===================================================
 * Manage agents and installed workflow environments.
 * Two-tab layout: Agents grid + Environments list.
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  Bot, Package, Cpu, Play, Trash2, Settings2, RefreshCw,
  ChevronRight, Shield, Zap, Clock, Globe, Box, Eye,
  AlertTriangle, CheckCircle, Archive,
} from 'lucide-react';
import useAgentStore from '../../stores/agentStore';

const AGENT_TYPE_ICONS = {
  'compute.work_runtime': Cpu,
  'compute.sub_runtime': Zap,
  'io.browser_driver': Globe,
  'io.network_proxy': Shield,
  'meta.supervisor': Eye,
  'meta.orchestrator': Settings2,
};

const STATE_COLORS = {
  active: 'var(--xp-success)',
  idle: 'var(--xp-text-muted)',
  running: 'var(--xp-cyan)',
  error: 'var(--xp-error)',
  archived: 'var(--xp-text-disabled)',
};

function AgentCard({ agent }) {
  const agentType = agent.agent_type || agent.type || 'compute.work_runtime';
  const Icon = AGENT_TYPE_ICONS[agentType] || Bot;
  const state = agent.state || agent.status || 'idle';
  const stateColor = STATE_COLORS[state] || STATE_COLORS.idle;

  return (
    <div className="ag-card">
      <div className="ag-card-header">
        <div className="ag-card-icon">
          <Icon size={20} />
        </div>
        <span className="ag-state-badge" style={{ color: stateColor, borderColor: stateColor }}>
          {state}
        </span>
      </div>
      <h3 className="ag-card-name">{agent.name || agent.id?.slice(0, 12)}</h3>
      <p className="ag-card-type">{agentType}</p>
      <div className="ag-card-meta">
        {agent.created_at && (
          <span className="ag-meta-item">
            <Clock size={11} /> {new Date(agent.created_at).toLocaleDateString()}
          </span>
        )}
        {agent.version && (
          <span className="ag-meta-item">
            <Box size={11} /> v{agent.version}
          </span>
        )}
      </div>
    </div>
  );
}

function EnvironmentRow({ env, onDelete }) {
  const state = env.state || 'active';
  const stateColor = STATE_COLORS[state] || STATE_COLORS.active;
  const envType = env.environment_type || 'workflow_bundle';

  return (
    <div className="env-row">
      <div className="env-row-icon">
        <Package size={18} />
      </div>
      <div className="env-row-info">
        <div className="env-row-name">{env.id?.slice(0, 16)}...</div>
        <div className="env-row-meta">
          <span>{envType}</span>
          <span>•</span>
          <span style={{ color: stateColor }}>{state}</span>
          {env.visibility && (
            <>
              <span>•</span>
              <span>{env.visibility}</span>
            </>
          )}
        </div>
      </div>
      <div className="env-row-actions">
        <button className="env-action-btn" title="Archive" onClick={() => onDelete(env.id)}>
          <Archive size={14} />
        </button>
      </div>
    </div>
  );
}

export default function AgentsPage() {
  const {
    agents, environments, loading, error,
    fetchAgents, fetchEnvironments, deleteEnvironment, clearError,
  } = useAgentStore();

  const [tab, setTab] = useState('agents');

  useEffect(() => {
    fetchAgents();
    fetchEnvironments();
  }, [fetchAgents, fetchEnvironments]);

  const handleRefresh = useCallback(() => {
    if (tab === 'agents') fetchAgents();
    else fetchEnvironments();
  }, [tab, fetchAgents, fetchEnvironments]);

  return (
    <div className="ag-page xp-animate-fade-in">
      {/* Header */}
      <div className="ag-header">
        <div>
          <h1 className="ag-title">
            <Bot size={28} /> Agents & Environments
          </h1>
          <p className="ag-subtitle">Manage your agents and installed workflow environments</p>
        </div>
        <button className="mp-category-btn" onClick={handleRefresh}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="ag-tabs">
        <button
          className={`ag-tab ${tab === 'agents' ? 'active' : ''}`}
          onClick={() => setTab('agents')}
        >
          <Bot size={15} /> Agents
          <span className="ag-tab-count">{agents.length}</span>
        </button>
        <button
          className={`ag-tab ${tab === 'environments' ? 'active' : ''}`}
          onClick={() => setTab('environments')}
        >
          <Package size={15} /> Environments
          <span className="ag-tab-count">{environments.length}</span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="xp-alert xp-alert-error" style={{ margin: '0 0 16px' }}>
          <AlertTriangle size={14} /> {error}
          <button onClick={clearError} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>×</button>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="mp-loading">
          <div className="xp-animate-spin" style={{
            width: 28, height: 28, border: '2px solid var(--xp-border-subtle)',
            borderTop: '2px solid var(--xp-cyan)', borderRadius: '50%',
          }} />
          <span>Loading...</span>
        </div>
      ) : tab === 'agents' ? (
        /* Agents Grid */
        agents.length === 0 ? (
          <div className="mp-empty">
            <Bot size={48} strokeWidth={1} />
            <h3>No agents registered</h3>
            <p>Agents will appear here once the ontology is seeded and agents are created.</p>
          </div>
        ) : (
          <div className="ag-grid">
            {agents.map((agent) => (
              <AgentCard key={agent.id} agent={agent} />
            ))}
          </div>
        )
      ) : (
        /* Environments List */
        environments.length === 0 ? (
          <div className="mp-empty">
            <Package size={48} strokeWidth={1} />
            <h3>No environments installed</h3>
            <p>Browse the Marketplace to install workflow environments.</p>
          </div>
        ) : (
          <div className="ag-env-list">
            {environments.map((env) => (
              <EnvironmentRow key={env.id} env={env} onDelete={deleteEnvironment} />
            ))}
          </div>
        )
      )}
    </div>
  );
}
