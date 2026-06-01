import React, { useState, useEffect } from 'react';
import { Calendar, Search, RefreshCw, AlertCircle, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';

export default function Logs({ onShowToast }) {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState(null);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/exports/logs');
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      } else {
        onShowToast('error', 'Failed to retrieve scheduler execution logs.');
      }
    } catch (err) {
      console.error(err);
      onShowToast('error', 'Network error connecting to backend.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleExpandLog = (id) => {
    if (expandedLogId === id) {
      setExpandedLogId(null);
    } else {
      setExpandedLogId(id);
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return 'N/A';
    const date = new Date(isoString);
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const filteredLogs = logs.filter(log => {
    const query = search.toLowerCase();
    const statusMatch = log.status.toLowerCase().includes(query);
    const errorMatch = log.errorMessage && log.errorMessage.toLowerCase().includes(query);
    const dateMatch = formatDate(log.timestamp).toLowerCase().includes(query);
    return statusMatch || errorMatch || dateMatch;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'success':
        return (
          <span className="badge badge-success">
            <CheckCircle2 size={12} style={{ marginRight: '4px' }} />
            Success
          </span>
        );
      case 'mocked':
        return (
          <span className="badge badge-warning">
            <AlertTriangle size={12} style={{ marginRight: '4px' }} />
            Mocked
          </span>
        );
      case 'error':
      default:
        return (
          <span className="badge badge-error">
            <AlertCircle size={12} style={{ marginRight: '4px' }} />
            Error
          </span>
        );
    }
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-title">Scheduler Logs</h1>
          <p className="page-subtitle">Historical records of metrics queries, database-less sync runs, and job execution statuses.</p>
        </div>
        <button 
          className="btn btn-secondary" 
          onClick={fetchLogs} 
          disabled={isLoading}
          style={{ padding: '0.5rem 1rem' }}
        >
          <RefreshCw size={16} className={isLoading ? 'spinner' : ''} />
          Refresh Logs
        </button>
      </div>

      <div className="glass-panel" style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            className="form-input" 
            placeholder="Search logs by status, errors, or date..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: '2.5rem' }}
          />
        </div>
      </div>

      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        {isLoading && logs.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
            <div className="spinner"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle></svg></div>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div style={{ textAlignment: 'center', padding: '4rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <Calendar size={48} style={{ opacity: 0.3 }} />
            <span>No execution logs match your search criteria.</span>
          </div>
        ) : (
          <div className="table-container" style={{ margin: 0 }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}></th>
                  <th>Timestamp</th>
                  <th>Status</th>
                  <th>Records</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <React.Fragment key={log.id}>
                    <tr 
                      style={{ cursor: 'pointer' }}
                      onClick={() => toggleExpandLog(log.id)}
                    >
                      <td style={{ textAlign: 'center' }}>
                        {expandedLogId === log.id ? <ChevronUp size={16} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={16} style={{ color: 'var(--text-muted)' }} />}
                      </td>
                      <td style={{ fontWeight: '500' }}>{formatDate(log.timestamp)}</td>
                      <td>{getStatusBadge(log.status)}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{log.recordsCount} rows</td>
                      <td>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.3rem 0.75rem', fontSize: '0.8rem', borderRadius: '6px' }}
                          onClick={(e) => { e.stopPropagation(); toggleExpandLog(log.id); }}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                    {expandedLogId === log.id && (
                      <tr>
                        <td colSpan="5" style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem 2rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div>
                              <strong style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Job Details</strong>
                              <span style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                Run ID: <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{log.id}</code>
                              </span>
                            </div>

                            {log.status === 'error' && (
                              <div>
                                <strong style={{ display: 'block', fontSize: '0.85rem', color: 'var(--error)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Error Logs</strong>
                                <div style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.15)', borderRadius: '6px', padding: '0.75rem 1rem', fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#f87171' }}>
                                  {log.errorMessage || 'Unknown system compilation or fetching error.'}
                                </div>
                              </div>
                            )}

                            {log.status === 'mocked' && log.errorMessage && (
                              <div>
                                <strong style={{ display: 'block', fontSize: '0.85rem', color: 'var(--warning)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>API Fetch Warning</strong>
                                <div style={{ background: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.15)', borderRadius: '6px', padding: '0.75rem 1rem', fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#fbbf24' }}>
                                  {log.errorMessage}
                                </div>
                              </div>
                            )}

                            {log.metricsSummary && (
                              <div>
                                <strong style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.75rem' }}>Exported Summary Metrics</strong>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>CPU Stats</span>
                                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', marginTop: '0.25rem' }}>{log.metricsSummary.cpu?.avg}% <span style={{ fontSize: '0.8rem', fontWeight: 'normal', color: 'var(--text-dark)' }}>avg</span></div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Peak: {log.metricsSummary.cpu?.peak}%</div>
                                  </div>
                                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>RAM Stats</span>
                                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', marginTop: '0.25rem' }}>{log.metricsSummary.ram?.avg} GB <span style={{ fontSize: '0.8rem', fontWeight: 'normal', color: 'var(--text-dark)' }}>avg</span></div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Peak: {log.metricsSummary.ram?.peak} GB</div>
                                  </div>
                                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Disk Stats</span>
                                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', marginTop: '0.25rem' }}>{log.metricsSummary.disk?.avg} KB/s <span style={{ fontSize: '0.8rem', fontWeight: 'normal', color: 'var(--text-dark)' }}>avg</span></div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Peak: {log.metricsSummary.disk?.peak} KB/s</div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
