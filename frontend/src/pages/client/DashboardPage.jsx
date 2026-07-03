/**
 * XIOPATH — Client Dashboard Page
 * ==================================
 * Landing page for the Client (Operator) role.
 * Displays KPIs, quick actions, and recent activity.
 */
import React, { useState, useEffect } from 'react';
import {
  Play, History, Network, KeyRound, Calendar,
  TrendingUp, Activity, CheckCircle, AlertTriangle,
  ArrowRight, Zap, Clock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import useAuthStore from '../../stores/authStore';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    sessions: 0,
    workflows: 0,
    successRate: 0,
    vaultKeys: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Fetch available data
        const [vaultRes] = await Promise.allSettled([
          api.get('/vault/keys'),
        ]);
        setStats((prev) => ({
          ...prev,
          vaultKeys: vaultRes.status === 'fulfilled' ? (vaultRes.value.data.keys?.length || 0) : 0,
        }));
      } catch {
        // Stats are best-effort
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const quickActions = [
    { label: 'Execute Agent', desc: 'Run a workflow now', icon: Play, path: '/execute', color: 'var(--xp-cyan)' },
    { label: 'Workflows', desc: 'Browse & manage', icon: Network, path: '/workflows', color: 'var(--xp-purple)' },
    { label: 'Vault', desc: 'Manage credentials', icon: KeyRound, path: '/vault', color: 'var(--xp-blue)' },
    { label: 'Sessions', desc: 'View history', icon: History, path: '/sessions', color: 'var(--xp-warning)' },
  ];

  return (
    <div className="xp-animate-fade-in">
      {/* ─── Page Header ──────────────────────────── */}
      <div className="xp-page-header">
        <div>
          <h1 className="xp-page-title">
            {greeting()}, <span className="xp-gradient-text">{user?.username}</span>
          </h1>
          <p className="xp-page-subtitle">
            Here's what's happening with your XIOPATH workspace
          </p>
        </div>
      </div>

      {/* ─── KPI Cards ────────────────────────────── */}
      <div className="xp-grid xp-grid-4" style={{ marginBottom: 'var(--xp-space-6)' }}>
        {[
          { label: 'Active Sessions', value: stats.sessions, icon: Activity, color: 'var(--xp-cyan)', change: null },
          { label: 'Workflows', value: stats.workflows, icon: Network, color: 'var(--xp-purple)', change: null },
          { label: 'Success Rate', value: `${stats.successRate}%`, icon: CheckCircle, color: 'var(--xp-success)', change: null },
          { label: 'Vault Keys', value: stats.vaultKeys, icon: KeyRound, color: 'var(--xp-blue)', change: null },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="xp-card" style={{ position: 'relative', overflow: 'hidden' }}>
              {/* Subtle glow */}
              <div style={{
                position: 'absolute',
                top: '-20px',
                right: '-20px',
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                background: `radial-gradient(circle, ${kpi.color}15, transparent 70%)`,
                pointerEvents: 'none',
              }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div className="xp-stat">
                  <span className="xp-stat-label">{kpi.label}</span>
                  <span className="xp-stat-value" style={{ color: loading ? 'var(--xp-text-muted)' : undefined }}>
                    {loading ? '—' : kpi.value}
                  </span>
                </div>
                <div style={{
                  padding: 'var(--xp-space-2)',
                  borderRadius: 'var(--xp-radius-md)',
                  background: `${kpi.color}15`,
                }}>
                  <Icon size={20} style={{ color: kpi.color }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ─── Quick Actions ────────────────────────── */}
      <div style={{ marginBottom: 'var(--xp-space-6)' }}>
        <h3 style={{ marginBottom: 'var(--xp-space-4)', fontSize: 'var(--xp-text-md)' }}>
          Quick Actions
        </h3>
        <div className="xp-grid xp-grid-4 xp-stagger">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <div
                key={action.label}
                className="xp-card-interactive"
                onClick={() => navigate(action.path)}
                style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-4)' }}
              >
                <div style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--xp-radius-lg)',
                  background: `${action.color}12`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <Icon size={20} style={{ color: action.color }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 'var(--xp-weight-medium)', fontSize: 'var(--xp-text-sm)' }}>
                    {action.label}
                  </div>
                  <div style={{ fontSize: 'var(--xp-text-xs)', color: 'var(--xp-text-muted)' }}>
                    {action.desc}
                  </div>
                </div>
                <ArrowRight size={14} style={{ color: 'var(--xp-text-muted)' }} />
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Getting Started ──────────────────────── */}
      <div className="xp-card" style={{
        background: 'var(--xp-gradient-subtle)',
        border: '1px solid var(--xp-border-default)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-3)', marginBottom: 'var(--xp-space-4)' }}>
          <Zap size={20} style={{ color: 'var(--xp-cyan)' }} />
          <h4 style={{ fontSize: 'var(--xp-text-md)' }}>Getting Started</h4>
        </div>
        <div className="xp-grid xp-grid-3">
          {[
            { step: '1', title: 'Install Extension', desc: 'Add the XIOPATH Explorer extension to Chrome' },
            { step: '2', title: 'Record a Workflow', desc: 'Click "Start Recording" and interact with a website' },
            { step: '3', title: 'Deploy & Automate', desc: 'Run your workflow autonomously with a single click' },
          ].map((item) => (
            <div key={item.step} style={{ display: 'flex', gap: 'var(--xp-space-3)' }}>
              <div style={{
                width: 28,
                height: 28,
                borderRadius: 'var(--xp-radius-full)',
                background: 'var(--xp-gradient-brand)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 'var(--xp-text-xs)',
                fontWeight: 'var(--xp-weight-bold)',
                color: 'var(--xp-text-inverse)',
                flexShrink: 0,
              }}>
                {item.step}
              </div>
              <div>
                <div style={{ fontWeight: 'var(--xp-weight-medium)', fontSize: 'var(--xp-text-sm)', marginBottom: '2px' }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 'var(--xp-text-xs)', color: 'var(--xp-text-muted)', lineHeight: 'var(--xp-leading-relaxed)' }}>
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
