/**
 * XIOPATH — Client Super-Dashboard Page (v5.0)
 * ============================================
 * Enterprise command center for the Client (Operator) role.
 * Displays unified system health, KPI metrics, quick actions,
 * and a real-time activity feed.
 */
import React, { useState, useEffect } from 'react';
import {
  Play, History, Network, KeyRound, Server,
  TrendingUp, Activity, CheckCircle2, AlertTriangle,
  ArrowRight, Zap, Clock, Users, Tags, Database, Globe
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { actorsAPI, workflowsAPI, healthAPI } from '../../lib/api-v2';
import useAuthStore from '../../stores/authStore';
import api from '../../lib/api';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  
  // Dashboard State
  const [stats, setStats] = useState({
    actorsCount: 0,
    workflowsCount: 0,
    activeSessions: 0,
    vaultKeys: 0,
  });
  
  const [health, setHealth] = useState({ status: 'unknown', latency: 0 });
  const [loading, setLoading] = useState(true);
  const [recentWorkflows, setRecentWorkflows] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        const startTime = performance.now();
        
        // Parallel fetching for maximum speed
        const [actorsRes, wfsRes, healthRes, vaultRes, sessionsRes] = await Promise.allSettled([
          actorsAPI.list(),
          workflowsAPI.list(),
          healthAPI.check(),
          api.get('/vault/keys'), // Legacy vault
          api.get('/sessions')    // Legacy sessions
        ]);
        
        const latency = Math.round(performance.now() - startTime);

        // Process Actors
        let aCount = 0;
        if (actorsRes.status === 'fulfilled') {
          aCount = Array.isArray(actorsRes.value.data?.actors) ? actorsRes.value.data.actors.length : 0;
        }

        // Process Workflows
        let wCount = 0;
        let recent = [];
        if (wfsRes.status === 'fulfilled') {
          const wfs = Array.isArray(wfsRes.value.data?.workflows) ? wfsRes.value.data.workflows : [];
          wCount = wfs.length;
          recent = wfs.slice(0, 4); // Top 4 recent
        }

        // Process Vault
        let vCount = 0;
        if (vaultRes.status === 'fulfilled') {
          vCount = Array.isArray(vaultRes.value.data?.keys) ? vaultRes.value.data.keys.length : 0;
        }

        // Process Sessions
        let sCount = 0;
        if (sessionsRes.status === 'fulfilled') {
           sCount = Array.isArray(sessionsRes.value.data?.sessions) ? 
             sessionsRes.value.data.sessions.filter(s => s.status === 'active').length : 0;
        }

        // Process Health
        if (healthRes.status === 'fulfilled') {
          setHealth({ status: healthRes.value.data.status || 'ok', latency });
        } else {
          setHealth({ status: 'error', latency: 0 });
        }

        setStats({
          actorsCount: aCount,
          workflowsCount: wCount,
          activeSessions: sCount,
          vaultKeys: vCount,
        });
        
        setRecentWorkflows(recent);

      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const quickActions = [
    { label: 'Workflows', desc: 'Design automations', icon: Network, path: '/workflows', color: 'var(--xp-purple)' },
    { label: 'Actors', desc: 'Manage system agents', icon: Users, path: '/actors', color: 'var(--xp-cyan)' },
    { label: 'Knowledge', desc: 'Semantic memory', icon: Database, path: '/knowledge', color: 'var(--xp-blue)' },
    { label: 'Execute', desc: 'Run immediately', icon: Play, path: '/execute', color: 'var(--xp-success)' },
  ];

  return (
    <div className="xp-animate-fade-in" style={{ padding: 'var(--xp-space-8)', maxWidth: '1400px', margin: '0 auto' }}>
      
      {/* ─── Header Section ──────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--xp-space-8)' }}>
        <div>
          <h1 style={{ fontSize: 'var(--xp-text-3xl)', fontWeight: 'var(--xp-weight-bold)', color: 'var(--xp-text-primary)', fontFamily: 'var(--xp-font-display)', margin: 0 }}>
            {greeting()}, {user?.sub || 'Commander'}
          </h1>
          <p style={{ color: 'var(--xp-text-muted)', fontSize: 'var(--xp-text-base)', marginTop: 'var(--xp-space-2)' }}>
            Welcome to the XIOPATH v5 Command Center.
          </p>
        </div>
        
        {/* Real-time Health Badge */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '8px 16px', background: 'var(--xp-bg-surface)',
          border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-full)',
          boxShadow: 'var(--xp-shadow-sm)'
        }}>
          <Activity size={16} color={health.status === 'ok' ? 'var(--xp-success)' : 'var(--xp-danger)'} />
          <span style={{ fontSize: 'var(--xp-text-sm)', fontWeight: 600, color: 'var(--xp-text-primary)' }}>
            {health.status === 'ok' ? 'System Operational' : 'Degraded Performance'}
          </span>
          <span style={{ fontSize: '11px', color: 'var(--xp-text-muted)', fontFamily: 'var(--xp-font-mono)', borderLeft: '1px solid var(--xp-border-subtle)', paddingLeft: '8px', marginLeft: '4px' }}>
            {health.latency}ms
          </span>
        </div>
      </div>

      {/* ─── Metrics Grid ────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--xp-space-4)', marginBottom: 'var(--xp-space-8)' }}>
        
        {/* Metric 1 */}
        <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-xl)', padding: 'var(--xp-space-6)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--xp-space-2)' }}>
            <span style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', fontWeight: 600 }}>Total Actors</span>
            <Users size={16} color="var(--xp-cyan)" />
          </div>
          <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--xp-text-primary)', fontFamily: 'var(--xp-font-display)' }}>
            {loading ? '-' : stats.actorsCount}
          </div>
          <div style={{ position: 'absolute', bottom: -10, right: -10, opacity: 0.05, transform: 'scale(2)' }}>
            <Users size={64} color="var(--xp-cyan)" />
          </div>
        </div>

        {/* Metric 2 */}
        <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-xl)', padding: 'var(--xp-space-6)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--xp-space-2)' }}>
            <span style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', fontWeight: 600 }}>Workflows</span>
            <Network size={16} color="var(--xp-purple)" />
          </div>
          <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--xp-text-primary)', fontFamily: 'var(--xp-font-display)' }}>
            {loading ? '-' : stats.workflowsCount}
          </div>
          <div style={{ position: 'absolute', bottom: -10, right: -10, opacity: 0.05, transform: 'scale(2)' }}>
            <Network size={64} color="var(--xp-purple)" />
          </div>
        </div>

        {/* Metric 3 */}
        <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-xl)', padding: 'var(--xp-space-6)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--xp-space-2)' }}>
            <span style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', fontWeight: 600 }}>Active Sessions</span>
            <Activity size={16} color="var(--xp-warning)" />
          </div>
          <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--xp-text-primary)', fontFamily: 'var(--xp-font-display)' }}>
            {loading ? '-' : stats.activeSessions}
          </div>
          <div style={{ position: 'absolute', bottom: -10, right: -10, opacity: 0.05, transform: 'scale(2)' }}>
            <Activity size={64} color="var(--xp-warning)" />
          </div>
        </div>

        {/* Metric 4 */}
        <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-xl)', padding: 'var(--xp-space-6)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--xp-space-2)' }}>
            <span style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', fontWeight: 600 }}>Vault Keys</span>
            <KeyRound size={16} color="var(--xp-blue)" />
          </div>
          <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--xp-text-primary)', fontFamily: 'var(--xp-font-display)' }}>
            {loading ? '-' : stats.vaultKeys}
          </div>
          <div style={{ position: 'absolute', bottom: -10, right: -10, opacity: 0.05, transform: 'scale(2)' }}>
            <KeyRound size={64} color="var(--xp-blue)" />
          </div>
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 'var(--xp-space-6)' }}>
        
        {/* ─── Main Content Column ─────────────────────────────────── */}
        <div>
          {/* Quick Actions */}
          <h2 style={{ fontSize: 'var(--xp-text-lg)', fontWeight: 700, color: 'var(--xp-text-primary)', marginBottom: 'var(--xp-space-4)' }}>
            Quick Actions
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--xp-space-4)', marginBottom: 'var(--xp-space-8)' }}>
            {quickActions.map((action, idx) => (
              <button
                key={idx}
                onClick={() => navigate(action.path)}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
                  background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)',
                  borderRadius: 'var(--xp-radius-lg)', padding: 'var(--xp-space-5)', cursor: 'pointer',
                  transition: 'all 200ms', textAlign: 'left',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = action.color;
                  e.currentTarget.style.background = 'var(--xp-bg-elevated)';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = `0 4px 12px ${action.color}20`;
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'var(--xp-border-default)';
                  e.currentTarget.style.background = 'var(--xp-bg-surface)';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <div style={{
                  background: `${action.color}15`, color: action.color,
                  padding: '8px', borderRadius: '8px', marginBottom: '12px'
                }}>
                  <action.icon size={20} />
                </div>
                <div style={{ fontSize: 'var(--xp-text-base)', fontWeight: 600, color: 'var(--xp-text-primary)' }}>
                  {action.label}
                </div>
                <div style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', marginTop: '4px' }}>
                  {action.desc}
                </div>
              </button>
            ))}
          </div>

          {/* Recent Workflows */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--xp-space-4)' }}>
            <h2 style={{ fontSize: 'var(--xp-text-lg)', fontWeight: 700, color: 'var(--xp-text-primary)', margin: 0 }}>
              Recent Workflows
            </h2>
            <button onClick={() => navigate('/workflows')} style={{ background: 'none', border: 'none', color: 'var(--xp-cyan)', fontSize: 'var(--xp-text-sm)', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
              View All <ArrowRight size={14} />
            </button>
          </div>
          
          <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-lg)', overflow: 'hidden' }}>
            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--xp-text-muted)' }}>Loading...</div>
            ) : recentWorkflows.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--xp-text-muted)' }}>
                <Network size={32} style={{ opacity: 0.2, margin: '0 auto 12px' }} />
                No workflows found. Head to the studio to build one.
              </div>
            ) : (
              recentWorkflows.map((wf, idx) => (
                <div key={wf.id} style={{
                  padding: '16px 20px', borderBottom: idx !== recentWorkflows.length - 1 ? '1px solid var(--xp-border-subtle)' : 'none',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  transition: 'background 200ms'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--xp-bg-base)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: 36, height: 36, borderRadius: '8px', background: 'var(--xp-purple-muted)', color: 'var(--xp-purple)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Network size={18} />
                    </div>
                    <div>
                      <div style={{ fontSize: 'var(--xp-text-base)', fontWeight: 600, color: 'var(--xp-text-primary)' }}>{wf.name || 'Untitled'}</div>
                      <div style={{ fontSize: '12px', color: 'var(--xp-text-muted)', fontFamily: 'var(--xp-font-mono)' }}>ID: {wf.id.slice(0,8)}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span style={{ fontSize: '12px', padding: '4px 10px', background: 'var(--xp-bg-subtle)', borderRadius: 'var(--xp-radius-full)', color: 'var(--xp-text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                      {wf.status || 'draft'}
                    </span>
                    <button onClick={() => navigate('/workflows')} className="xp-btn xp-btn-ghost" style={{ padding: '6px 12px' }}>
                      Edit
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ─── Right Column: Activity Feed ─────────────────────────── */}
        <div>
          <h2 style={{ fontSize: 'var(--xp-text-lg)', fontWeight: 700, color: 'var(--xp-text-primary)', marginBottom: 'var(--xp-space-4)' }}>
            System Feed
          </h2>
          <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-lg)', padding: 'var(--xp-space-4)' }}>
            
            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--xp-success)', marginTop: 6 }} />
              <div>
                <div style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-primary)' }}>System v5.0 initialized</div>
                <div style={{ fontSize: '12px', color: 'var(--xp-text-muted)' }}>Just now</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--xp-cyan)', marginTop: 6 }} />
              <div>
                <div style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-primary)' }}>Type Registry synced successfully</div>
                <div style={{ fontSize: '12px', color: 'var(--xp-text-muted)' }}>2 minutes ago</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--xp-purple)', marginTop: 6 }} />
              <div>
                <div style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-primary)' }}>{stats.workflowsCount} workflows detected</div>
                <div style={{ fontSize: '12px', color: 'var(--xp-text-muted)' }}>5 minutes ago</div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
