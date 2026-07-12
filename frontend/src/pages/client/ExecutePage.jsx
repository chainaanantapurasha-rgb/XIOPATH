/**
 * XIOPATH — Execute Page (v5.0)
 * ==============================
 * High-tech execution console.
 * Dispatch workflows via the v5 execution engine and stream
 * real-time logs via WebSockets.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  Play, StopCircle, Terminal, Activity, CheckCircle, XCircle,
  Clock, Zap, Loader2, Network, Cpu, Database
} from 'lucide-react';
import { workflowsAPI } from '../../lib/api-v2';
import useAuthStore from '../../stores/authStore';

export default function ExecutePage() {
  const { token, user } = useAuthStore();
  
  // ─── Data State ────────────────────────────────
  const [workflows, setWorkflows] = useState([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState('');
  const [inputData, setInputData] = useState('{\n  "target": "example.com"\n}');
  
  // ─── Execution State ──────────────────────────
  const [execStatus, setExecStatus] = useState('idle'); // idle, running, completed, failed
  const [activeExecId, setActiveExecId] = useState(null);
  const [logs, setLogs] = useState([
    { time: new Date(), msg: 'SYSTEM V5.0 READY', type: 'system' },
    { time: new Date(), msg: 'Awaiting execution dispatch...', type: 'info' }
  ]);
  
  const terminalEndRef = useRef(null);
  const wsRef = useRef(null);

  // Auto-scroll terminal
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Fetch workflows on mount
  useEffect(() => {
    workflowsAPI.list().then(res => {
      const wfs = res.data?.workflows || [];
      setWorkflows(wfs);
      if (wfs.length > 0) setSelectedWorkflow(wfs[0].id);
    }).catch(err => {
      appendLog(`Failed to load workflows: ${err.message}`, 'error');
    });
  }, []);

  // Connect WebSocket
  useEffect(() => {
    if (!token) return;
    
    // In dev, usually ws://localhost:8000
    // We infer the WS URL from the current window location, replacing http with ws
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host === 'localhost:5173' ? 'localhost:8000' : window.location.host;
    const wsUrl = `${protocol}//${host}/api/v1/ws/dashboard?token=${token}`;
    
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      
      ws.onopen = () => {
        appendLog('WebSocket telemetry channel established.', 'system');
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          // Only log if it belongs to our active execution or is a broadcast system msg
          if (data.type === 'execution_log' && data.execution_id === activeExecId) {
             appendLog(data.message, data.level || 'info');
             if (data.status) setExecStatus(data.status); // running, completed, failed
          } else if (data.type === 'system') {
             appendLog(`[SYSTEM] ${data.message}`, 'system');
          }
        } catch (e) {
          console.error("WS Parse error", e);
        }
      };
      
      ws.onerror = () => {
        appendLog('WebSocket telemetry connection error.', 'error');
      };
      
      ws.onclose = () => {
        appendLog('WebSocket telemetry channel closed.', 'system');
      };
    } catch (e) {
      appendLog(`WS Setup Error: ${e.message}`, 'error');
    }
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [token, activeExecId]);

  const appendLog = (msg, type = 'info') => {
    setLogs(prev => [...prev, { time: new Date(), msg, type }]);
  };

  const handleExecute = async () => {
    if (!selectedWorkflow) return;
    
    let parsedInput = {};
    try {
      parsedInput = JSON.parse(inputData);
    } catch (e) {
      appendLog('Invalid JSON input data.', 'error');
      return;
    }

    setExecStatus('running');
    setLogs([
      { time: new Date(), msg: 'Initializing execution sequence...', type: 'system' }
    ]);
    setActiveExecId(null);

    try {
      appendLog(`Dispatching workflow [${selectedWorkflow}] to core engine...`, 'info');
      const res = await workflowsAPI.execute(selectedWorkflow, {
        input_data: parsedInput,
        environment: 'production'
      });
      
      const execId = res.data.execution_id;
      setActiveExecId(execId);
      appendLog(`Execution ID generated: ${execId}`, 'success');
      appendLog('Awaiting worker allocation...', 'info');
      
      // Fallback polling just in case WS is silent
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await workflowsAPI.getExecution(execId);
          const currentStatus = statusRes.data.status;
          setExecStatus(currentStatus);
          
          if (currentStatus === 'completed' || currentStatus === 'failed') {
            clearInterval(pollInterval);
            appendLog(`Execution finished with status: ${currentStatus.toUpperCase()}`, currentStatus === 'completed' ? 'success' : 'error');
          }
        } catch (e) {
          // ignore poll errors
        }
      }, 3000);
      
      // Clear interval on unmount
      return () => clearInterval(pollInterval);
      
    } catch (err) {
      appendLog(`Dispatch failed: ${err.message}`, 'error');
      setExecStatus('failed');
    }
  };

  const handleStop = async () => {
    if (!activeExecId) return;
    appendLog(`Sending cancellation signal to execution [${activeExecId}]...`, 'warning');
    try {
      await workflowsAPI.cancelExecution(activeExecId);
      setExecStatus('failed');
      appendLog('Execution cancelled by operator.', 'error');
    } catch (err) {
      appendLog(`Failed to cancel: ${err.message}`, 'error');
    }
  };

  return (
    <div className="xp-animate-fade-in" style={{ padding: 'var(--xp-space-8)', maxWidth: '1400px', margin: '0 auto', display: 'flex', gap: 'var(--xp-space-6)', height: 'calc(100vh - 100px)' }}>
      
      {/* ─── Left Panel: Controls ─────────────────────────────────── */}
      <div style={{ width: '380px', display: 'flex', flexDirection: 'column', gap: 'var(--xp-space-6)', flexShrink: 0 }}>
        
        <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-lg)', padding: 'var(--xp-space-5)' }}>
          <h2 style={{ fontSize: 'var(--xp-text-lg)', fontWeight: 700, color: 'var(--xp-text-primary)', marginBottom: 'var(--xp-space-4)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Cpu size={20} color="var(--xp-cyan)" /> Dispatch Engine
          </h2>
          
          <div style={{ marginBottom: 'var(--xp-space-4)' }}>
            <label style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Target Workflow</label>
            <select 
              className="xp-input" 
              value={selectedWorkflow} 
              onChange={e => setSelectedWorkflow(e.target.value)}
              disabled={execStatus === 'running'}
            >
              {workflows.length === 0 ? (
                <option value="">No workflows available</option>
              ) : (
                workflows.map(wf => (
                  <option key={wf.id} value={wf.id}>{wf.name} ({wf.id.slice(0,6)})</option>
                ))
              )}
            </select>
          </div>

          <div style={{ marginBottom: 'var(--xp-space-6)' }}>
            <label style={{ fontSize: 'var(--xp-text-sm)', color: 'var(--xp-text-muted)', display: 'block', marginBottom: '8px', fontWeight: 600 }}>Input Payload (JSON)</label>
            <textarea 
              className="xp-input" 
              style={{ height: '140px', fontFamily: 'var(--xp-font-mono)', fontSize: '12px', resize: 'none' }}
              value={inputData}
              onChange={e => setInputData(e.target.value)}
              disabled={execStatus === 'running'}
            />
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              className="xp-btn xp-btn-primary" 
              style={{ flex: 1, display: 'flex', justifyContent: 'center', gap: '8px' }}
              onClick={handleExecute}
              disabled={execStatus === 'running' || !selectedWorkflow}
            >
              {execStatus === 'running' ? <Loader2 size={16} className="xp-animate-spin" /> : <Play size={16} />}
              {execStatus === 'running' ? 'Executing...' : 'Launch Sequence'}
            </button>
            
            <button 
              className="xp-btn" 
              style={{ 
                background: execStatus === 'running' ? '#ef444420' : 'var(--xp-bg-subtle)', 
                color: execStatus === 'running' ? '#ef4444' : 'var(--xp-text-muted)',
                borderColor: execStatus === 'running' ? '#ef444440' : 'transparent',
                width: '48px', padding: 0, display: 'flex', justifyContent: 'center' 
              }}
              onClick={handleStop}
              disabled={execStatus !== 'running'}
              title="Force Stop"
            >
              <StopCircle size={20} />
            </button>
          </div>
        </div>

        {/* Status Card */}
        <div style={{ background: 'var(--xp-bg-surface)', border: '1px solid var(--xp-border-default)', borderRadius: 'var(--xp-radius-lg)', padding: 'var(--xp-space-5)' }}>
           <h3 style={{ fontSize: 'var(--xp-text-sm)', fontWeight: 600, color: 'var(--xp-text-muted)', textTransform: 'uppercase', marginBottom: '16px' }}>
             Telemetry Status
           </h3>
           
           <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
             <div style={{
               width: 48, height: 48, borderRadius: '12px',
               background: execStatus === 'running' ? '#06b6d415' : execStatus === 'completed' ? '#10b98115' : execStatus === 'failed' ? '#ef444415' : 'var(--xp-bg-subtle)',
               color: execStatus === 'running' ? '#06b6d4' : execStatus === 'completed' ? '#10b981' : execStatus === 'failed' ? '#ef4444' : 'var(--xp-text-muted)',
               display: 'flex', alignItems: 'center', justifyContent: 'center',
               border: `1px solid ${execStatus === 'running' ? '#06b6d440' : execStatus === 'completed' ? '#10b98140' : execStatus === 'failed' ? '#ef444440' : 'var(--xp-border-subtle)'}`
             }}>
               {execStatus === 'running' ? <Activity size={24} className={execStatus === 'running' ? "xp-animate-pulse" : ""} /> : 
                execStatus === 'completed' ? <CheckCircle size={24} /> : 
                execStatus === 'failed' ? <XCircle size={24} /> : 
                <Clock size={24} />}
             </div>
             <div>
               <div style={{ fontSize: 'var(--xp-text-lg)', fontWeight: 700, color: 'var(--xp-text-primary)', textTransform: 'capitalize' }}>
                 {execStatus}
               </div>
               <div style={{ fontSize: '12px', color: 'var(--xp-text-muted)', fontFamily: 'var(--xp-font-mono)' }}>
                 {activeExecId ? activeExecId.slice(0, 12) : 'No active execution'}
               </div>
             </div>
           </div>
        </div>
        
      </div>

      {/* ─── Right Panel: Terminal ─────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0a0a0a', border: '1px solid var(--xp-border-strong)', borderRadius: 'var(--xp-radius-lg)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
        
        {/* Terminal Header */}
        <div style={{ background: '#111', padding: '12px 16px', borderBottom: '1px solid #222', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Terminal size={16} color="#666" />
          <span style={{ fontSize: '13px', color: '#888', fontWeight: 600, fontFamily: 'var(--xp-font-mono)' }}>
            tty1 — xio-core-orchestrator
          </span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444' }}></div>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b' }}></div>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981' }}></div>
          </div>
        </div>

        {/* Terminal Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px', fontFamily: 'var(--xp-font-mono)', fontSize: '13px', lineHeight: 1.6 }}>
          {logs.map((log, i) => {
            let color = '#ccc'; // info
            if (log.type === 'system') color = '#06b6d4'; // cyan
            if (log.type === 'success') color = '#10b981'; // green
            if (log.type === 'error') color = '#ef4444'; // red
            if (log.type === 'warning') color = '#f59e0b'; // orange

            const timeStr = log.time.toISOString().split('T')[1].slice(0, 12);
            
            return (
              <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '6px', opacity: 0.9 }}>
                <span style={{ color: '#555', flexShrink: 0 }}>[{timeStr}]</span>
                <span style={{ color, wordBreak: 'break-all' }}>{log.msg}</span>
              </div>
            );
          })}
          <div ref={terminalEndRef} />
        </div>
        
      </div>
    </div>
  );
}
