/**
 * XIOPATH — Execute Agent Page
 * ==============================
 * Dispatch workflows with live task tracking, workflow search,
 * and step-by-step execution progress.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  Play, Search, Loader2, X, Activity, CheckCircle, XCircle,
  Clock, Globe, Zap, RotateCcw, StopCircle, ChevronDown,
  ArrowRight, Terminal
} from 'lucide-react';
import api from '../../lib/api';

const STATUS_CONFIG = {
  idle:      { icon: Clock,       color: 'var(--xp-text-muted)', label: 'Ready' },
  queued:    { icon: Clock,       color: 'var(--xp-warning)',     label: 'Queued' },
  running:   { icon: Activity,    color: 'var(--xp-cyan)',        label: 'Running' },
  completed: { icon: CheckCircle, color: 'var(--xp-success)',     label: 'Completed' },
  failed:    { icon: XCircle,     color: 'var(--xp-danger)',      label: 'Failed' },
};

export default function ExecutePage() {
  // ─── Form State ────────────────────────────────
  const [sessionId, setSessionId] = useState(`xp_${Date.now().toString(36)}`);
  const [url, setUrl] = useState('');
  const [intent, setIntent] = useState('');
  const [loading, setLoading] = useState(false);

  // ─── Search State ──────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef(null);

  // ─── Execution State ──────────────────────────
  const [execStatus, setExecStatus] = useState('idle');
  const [execLog, setExecLog] = useState([]);
  const [statusData, setStatusData] = useState(null);
  const pollRef = useRef(null);

  // Close search on outside click
  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Cleanup polling
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // ─── Workflow Search ───────────────────────────
  const handleSearch = async (q) => {
    setSearchQuery(q);
    if (q.length < 2) { setSearchResults([]); return; }
    setIsSearching(true);
    try {
      const res = await api.get(`/memory/search?query=${encodeURIComponent(q)}`);
      setSearchResults(res.data.data || []);
      setShowResults(true);
    } catch (err) {
      console.error('Search failed:', err);
    }
    setIsSearching(false);
  };

  const selectResult = (item) => {
    setUrl(item.domain?.startsWith('http') ? item.domain : `https://${item.domain}`);
    setIntent(item.intent);
    setSearchQuery('');
    setSearchResults([]);
    setShowResults(false);
  };

  // ─── Launch Agent ──────────────────────────────
  const handleLaunch = async (e) => {
    e.preventDefault();
    if (!url || !intent) return;

    setLoading(true);
    setExecStatus('queued');
    setExecLog([
      { time: new Date(), msg: `Dispatching Auto-Pilot for intent: ${intent}`, type: 'info' },
    ]);

    try {
      // Dispatch via extension bridge
      window.dispatchEvent(new CustomEvent('ANTIGRAVITY_START_AUTOPILOT', {
        detail: { intent, url, session_id: sessionId }
      }));

      setExecLog((prev) => [
        ...prev,
        { time: new Date(), msg: '✅ Auto-Pilot extension signal sent', type: 'success' },
      ]);
      setExecStatus('running');

      // Start polling for status
      pollRef.current = setInterval(async () => {
        try {
          const res = await api.get(`/agent/status/${sessionId}`);
          setStatusData(res.data);
          if (res.data.status === 'completed') {
            setExecStatus('completed');
            setExecLog((prev) => [...prev, { time: new Date(), msg: '✅ Workflow completed successfully', type: 'success' }]);
            clearInterval(pollRef.current);
          } else if (res.data.status === 'failed') {
            setExecStatus('failed');
            setExecLog((prev) => [...prev, { time: new Date(), msg: `❌ Workflow failed: ${res.data.error || 'Unknown'}`, type: 'error' }]);
            clearInterval(pollRef.current);
          }
        } catch {
          // Status endpoint may not exist yet — that's fine
        }
      }, 3000);

    } catch (err) {
      setExecStatus('failed');
      setExecLog((prev) => [...prev, { time: new Date(), msg: `❌ Launch failed: ${err.message}`, type: 'error' }]);
    }
    setLoading(false);
  };

  const handleReset = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    setExecStatus('idle');
    setExecLog([]);
    setStatusData(null);
    setSessionId(`xp_${Date.now().toString(36)}`);
    setUrl('');
    setIntent('');
  };

  const currentStatus = STATUS_CONFIG[execStatus];
  const StatusIcon = currentStatus.icon;

  return (
    <div className="xp-animate-fade-in">
      {/* ─── Page Header ──────────────────────────── */}
      <div className="xp-page-header">
        <div>
          <h1 className="xp-page-title">Execute Agent</h1>
          <p className="xp-page-subtitle">Launch autonomous browser workflows</p>
        </div>
        {execStatus !== 'idle' && (
          <button className="xp-btn xp-btn-secondary" onClick={handleReset}>
            <RotateCcw size={14} /> New Session
          </button>
        )}
      </div>

      <div className="xp-grid xp-grid-2">
        {/* ─── Left: Launch Form ──────────────────── */}
        <div>
          {/* Workflow Search */}
          <div className="xp-card" style={{ marginBottom: 'var(--xp-space-5)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-2)', marginBottom: 'var(--xp-space-4)' }}>
              <Search size={18} style={{ color: 'var(--xp-cyan)' }} />
              <h3 style={{ fontSize: 'var(--xp-text-md)', margin: 0 }}>Discover Workflows</h3>
            </div>
            <div ref={searchRef} style={{ position: 'relative' }}>
              <input
                className="xp-input"
                type="text"
                placeholder="Search by intent, domain, or keyword..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => searchResults.length > 0 && setShowResults(true)}
              />
              {isSearching && (
                <Loader2 size={16} className="xp-animate-spin"
                  style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--xp-text-muted)' }}
                />
              )}
              {showResults && searchResults.length > 0 && (
                <div style={{
                  position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
                  background: 'var(--xp-bg-elevated)', border: '1px solid var(--xp-border-default)',
                  borderRadius: 'var(--xp-radius-lg)', zIndex: 'var(--xp-z-dropdown)',
                  maxHeight: '240px', overflowY: 'auto', boxShadow: 'var(--xp-shadow-lg)',
                }} className="xp-animate-slide-up">
                  {searchResults.map((item, i) => (
                    <button key={i} onClick={() => selectResult(item)} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      width: '100%', padding: 'var(--xp-space-3) var(--xp-space-4)',
                      background: 'transparent', border: 'none', borderBottom: '1px solid var(--xp-border-subtle)',
                      color: 'var(--xp-text-primary)', fontSize: 'var(--xp-text-sm)', fontFamily: 'var(--xp-font-body)',
                      cursor: 'pointer', textAlign: 'left', transition: 'background 100ms',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <div>
                        <div style={{ fontWeight: 'var(--xp-weight-medium)' }}>{item.intent}</div>
                        <div style={{ fontSize: 'var(--xp-text-xs)', color: 'var(--xp-text-muted)' }}>
                          {item.domain}
                        </div>
                      </div>
                      <span className={`xp-badge ${item.tier?.includes('primary') ? 'xp-badge-success' : 'xp-badge-neutral'}`}>
                        {item.tier}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Launch Form */}
          <div className="xp-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-2)', marginBottom: 'var(--xp-space-4)' }}>
              <Play size={18} style={{ color: 'var(--xp-cyan)' }} />
              <h3 style={{ fontSize: 'var(--xp-text-md)', margin: 0 }}>Launch Configuration</h3>
            </div>

            <form onSubmit={handleLaunch}>
              <div className="xp-field" style={{ marginBottom: 'var(--xp-space-4)' }}>
                <label className="xp-label">Session ID</label>
                <input className="xp-input" value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)} required
                  style={{ fontFamily: 'var(--xp-font-mono)', fontSize: 'var(--xp-text-xs)' }}
                />
              </div>
              <div className="xp-field" style={{ marginBottom: 'var(--xp-space-4)' }}>
                <label className="xp-label">
                  <Globe size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                  Target URL
                </label>
                <input className="xp-input" value={url}
                  onChange={(e) => setUrl(e.target.value)} required
                  placeholder="https://example.com"
                />
              </div>
              <div className="xp-field" style={{ marginBottom: 'var(--xp-space-5)' }}>
                <label className="xp-label">
                  <Zap size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                  Start Intent
                </label>
                <input className="xp-input" value={intent}
                  onChange={(e) => setIntent(e.target.value)} required
                  placeholder="e.g. login_action"
                />
              </div>

              <button type="submit" className="xp-btn xp-btn-primary xp-btn-lg"
                disabled={loading || execStatus === 'running'}
                style={{ width: '100%' }}
              >
                {loading ? <Loader2 size={18} className="xp-animate-spin" /> : <Play size={16} />}
                {execStatus === 'running' ? 'Agent Running...' : 'Launch Auto-Pilot'}
              </button>
            </form>
          </div>
        </div>

        {/* ─── Right: Execution Console ───────────── */}
        <div>
          {/* Status Card */}
          <div className="xp-card" style={{
            marginBottom: 'var(--xp-space-5)',
            borderColor: execStatus === 'failed' ? 'rgba(239,68,68,0.3)' :
                         execStatus === 'completed' ? 'rgba(6,214,160,0.3)' :
                         execStatus === 'running' ? 'rgba(6,214,160,0.2)' : undefined,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--xp-space-4)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-3)' }}>
                <StatusIcon size={20} style={{ color: currentStatus.color }} />
                <h3 style={{ fontSize: 'var(--xp-text-md)', margin: 0 }}>Execution Status</h3>
              </div>
              <span className={`xp-badge ${
                execStatus === 'completed' ? 'xp-badge-success' :
                execStatus === 'failed' ? 'xp-badge-danger' :
                execStatus === 'running' ? 'xp-badge-cyan' :
                'xp-badge-neutral'
              }`} style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {currentStatus.label}
              </span>
            </div>

            {statusData && (
              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--xp-space-3)',
                padding: 'var(--xp-space-3)', background: 'var(--xp-bg-base)',
                borderRadius: 'var(--xp-radius-md)', fontSize: 'var(--xp-text-sm)',
              }}>
                <div><span style={{ color: 'var(--xp-text-muted)' }}>Session:</span> <span className="xp-mono">{sessionId}</span></div>
                <div><span style={{ color: 'var(--xp-text-muted)' }}>URL:</span> {statusData.url || url}</div>
                <div><span style={{ color: 'var(--xp-text-muted)' }}>Intent:</span> {statusData.intent || intent}</div>
                {statusData.error && (
                  <div style={{ gridColumn: '1 / -1', color: 'var(--xp-danger)' }}>
                    <strong>Error:</strong> {statusData.error}
                  </div>
                )}
              </div>
            )}

            {execStatus === 'idle' && (
              <div className="xp-empty" style={{ padding: 'var(--xp-space-8) 0' }}>
                <Terminal size={32} className="xp-empty-icon" />
                <div className="xp-empty-title">No active execution</div>
                <div className="xp-empty-desc">Configure and launch a workflow to see live progress here.</div>
              </div>
            )}
          </div>

          {/* Execution Log */}
          {execLog.length > 0 && (
            <div className="xp-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--xp-space-2)', marginBottom: 'var(--xp-space-3)' }}>
                <Terminal size={16} style={{ color: 'var(--xp-text-muted)' }} />
                <h4 style={{ fontSize: 'var(--xp-text-sm)', margin: 0, color: 'var(--xp-text-secondary)' }}>Execution Log</h4>
              </div>
              <div style={{
                background: 'var(--xp-bg-void)', borderRadius: 'var(--xp-radius-md)',
                padding: 'var(--xp-space-3)', maxHeight: '300px', overflowY: 'auto',
                fontFamily: 'var(--xp-font-mono)', fontSize: 'var(--xp-text-xs)',
              }}>
                {execLog.map((entry, i) => (
                  <div key={i} style={{
                    padding: '4px 0',
                    color: entry.type === 'error' ? 'var(--xp-danger)' :
                           entry.type === 'success' ? 'var(--xp-success)' : 'var(--xp-text-secondary)',
                    borderBottom: '1px solid var(--xp-border-subtle)',
                  }}>
                    <span style={{ color: 'var(--xp-text-muted)', marginRight: '8px' }}>
                      {entry.time.toLocaleTimeString()}
                    </span>
                    {entry.msg}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
