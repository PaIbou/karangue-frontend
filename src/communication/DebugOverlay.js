// communication/DebugOverlay.js
// Composant de débogage visuel pour mobile
// À SUPPRIMER APRÈS CORRECTION

import React, { useState, useEffect, useRef, useCallback } from 'react';

const DebugOverlay = ({ 
  enabled = false, 
  logs = [], 
  onClear,
  position = 'bottom-left'
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const logsEndRef = useRef(null);
  const containerRef = useRef(null);

  if (!enabled) return null;

  const positionStyles = {
    'top-left': { top: '10px', left: '10px' },
    'top-right': { top: '10px', right: '10px' },
    'bottom-left': { bottom: '10px', left: '10px' },
    'bottom-right': { bottom: '10px', right: '10px' }
  };

  const scrollToBottom = () => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [logs]);

  if (isMinimized) {
    return (
      <div
        style={{
          position: 'fixed',
          ...positionStyles[position],
          background: 'rgba(0,0,0,0.9)',
          borderRadius: '30px',
          padding: '8px 16px',
          zIndex: 9999,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          border: '1px solid #3B82F6',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
        }}
        onClick={() => setIsMinimized(false)}
      >
        <span style={{ fontSize: '20px' }}>🐛</span>
        <span style={{ color: '#3B82F6', fontWeight: 'bold', fontSize: '12px' }}>
          Debug ({logs.length})
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        ...positionStyles[position],
        background: 'rgba(0,0,0,0.95)',
        borderRadius: '12px',
        width: 'calc(100% - 20px)',
        maxWidth: '400px',
        maxHeight: '350px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        border: '2px solid #3B82F6',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        backdropFilter: 'blur(10px)'
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '8px 12px',
          background: '#1F2937',
          borderRadius: '10px 10px 0 0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #3B82F6',
          cursor: 'pointer'
        }}
        onClick={() => setIsMinimized(true)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '16px' }}>🐛</span>
          <span style={{ color: '#3B82F6', fontWeight: 'bold', fontSize: '12px' }}>
            DEBUG MODE
          </span>
          <span style={{ color: '#6B7280', fontSize: '10px' }}>
            {logs.length} logs
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClear?.();
            }}
            style={{
              background: '#EF4444',
              border: 'none',
              color: 'white',
              borderRadius: '4px',
              padding: '2px 8px',
              fontSize: '10px',
              cursor: 'pointer'
            }}
          >
            Clear
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMinimized(true);
            }}
            style={{
              background: '#374151',
              border: 'none',
              color: 'white',
              borderRadius: '4px',
              padding: '2px 8px',
              fontSize: '10px',
              cursor: 'pointer'
            }}
          >
            −
          </button>
        </div>
      </div>

      {/* Logs Container */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '8px',
          fontSize: '10px',
          fontFamily: 'monospace',
          maxHeight: '280px'
        }}
      >
        {logs.length === 0 ? (
          <div style={{ color: '#6B7280', textAlign: 'center', padding: '20px' }}>
            No logs yet... Tap 3 times on top-left corner to enable debug
          </div>
        ) : (
          logs.map((log, index) => (
            <div
              key={log.id || index}
              style={{
                padding: '4px 8px',
                marginBottom: '4px',
                background: log.type === 'error' ? 'rgba(239,68,68,0.2)' :
                          log.type === 'warning' ? 'rgba(245,158,11,0.2)' :
                          log.type === 'success' ? 'rgba(16,185,129,0.2)' :
                          'rgba(59,130,246,0.1)',
                borderRadius: '4px',
                borderLeft: `3px solid ${
                  log.type === 'error' ? '#EF4444' :
                  log.type === 'warning' ? '#F59E0B' :
                  log.type === 'success' ? '#10B981' :
                  '#3B82F6'
                }`,
                wordBreak: 'break-word'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span style={{ color: '#9CA3AF', fontSize: '9px' }}>
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
                <span style={{
                  color: log.type === 'error' ? '#EF4444' :
                         log.type === 'warning' ? '#F59E0B' :
                         log.type === 'success' ? '#10B981' :
                         '#3B82F6',
                  fontSize: '9px',
                  fontWeight: 'bold'
                }}>
                  {log.type?.toUpperCase() || 'INFO'}
                </span>
              </div>
              <div style={{ color: '#E5E7EB', fontSize: '10px' }}>
                {log.message}
              </div>
              {log.data && (
                <details style={{ marginTop: '4px' }}>
                  <summary style={{ color: '#6B7280', fontSize: '9px', cursor: 'pointer' }}>
                    📊 Données
                  </summary>
                  <pre style={{
                    marginTop: '4px',
                    padding: '4px',
                    background: 'rgba(0,0,0,0.5)',
                    borderRadius: '4px',
                    fontSize: '8px',
                    overflow: 'auto',
                    color: '#9CA3AF',
                    maxHeight: '100px'
                  }}>
                    {typeof log.data === 'object' ? JSON.stringify(log.data, null, 2) : String(log.data)}
                  </pre>
                </details>
              )}
            </div>
          ))
        )}
        <div ref={logsEndRef} />
      </div>

      {/* Footer avec infos système */}
      <div
        style={{
          padding: '6px 8px',
          background: '#111827',
          borderRadius: '0 0 10px 10px',
          borderTop: '1px solid #374151',
          fontSize: '9px',
          color: '#6B7280',
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        <span>📱 {window.innerWidth}x{window.innerHeight}</span>
        <span>🖥️ {window.devicePixelRatio || 1}x</span>
        <span>🔍 {typeof window.visualViewport?.width !== 'undefined' ? `${Math.round(window.visualViewport.width)}x${Math.round(window.visualViewport.height)}` : 'N/A'}</span>
      </div>
    </div>
  );
};

// Hook personnalisé pour les logs
export const useDebugLogs = (enabled = false) => {
  const [logs, setLogs] = useState([]);

  const addLog = useCallback((message, type = 'info', data = null) => {
    if (!enabled) return;
    
    const newLog = {
      id: Date.now() + Math.random() + Math.random(),
      message: typeof message === 'string' ? message : String(message),
      type,
      data: data ? (typeof data === 'object' ? { ...data } : data) : null,
      timestamp: Date.now()
    };
    
    setLogs(prev => {
      // Garder seulement les 100 derniers logs
      const newLogs = [...prev, newLog];
      if (newLogs.length > 100) {
        return newLogs.slice(-100);
      }
      return newLogs;
    });
    
    // Aussi logger dans la console pour référence
    const consoleMethod = type === 'error' ? console.error :
                          type === 'warning' ? console.warn :
                          type === 'success' ? console.log :
                          console.log;
    consoleMethod(`[DEBUG] ${message}`, data || '');
  }, [enabled]);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return { logs, addLog, clearLogs };
};

export default DebugOverlay;