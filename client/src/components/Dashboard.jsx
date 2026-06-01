import React, { useState, useEffect } from 'react';
import { 
  Play, Download, Eye, FileText, CheckCircle2, AlertTriangle, 
  XCircle, Clock, Server, HardDrive, Cpu, Database
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';

export default function Dashboard({ onShowToast }) {
  const [exports, setExports] = useState([]);
  const [schedulerInfo, setSchedulerInfo] = useState({ active: false, schedule: '' });
  const [lastLog, setLastLog] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  
  // Visualizer State
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState([]); // Array of parsed CSV rows
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch config/scheduler info
      const cfgRes = await fetch('/api/config');
      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        setSchedulerInfo(cfgData.scheduler);
      }

      // 2. Fetch CSV files list
      const expRes = await fetch('/api/exports');
      if (expRes.ok) {
        const expData = await expRes.json();
        setExports(expData);
        if (expData.length > 0 && !selectedFile) {
          // Default preview the latest export file
          setSelectedFile(expData[0].filename);
          fetchPreview(expData[0].filename);
        }
      }

      // 3. Fetch latest job logs for status card
      const logsRes = await fetch('/api/exports/logs');
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        if (logsData.length > 0) {
          setLastLog(logsData[0]);
        }
      }
    } catch (err) {
      console.error(err);
      onShowToast('error', 'Failed to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPreview = async (filename) => {
    setIsPreviewLoading(true);
    try {
      const res = await fetch(`/api/exports/preview/${filename}`);
      if (res.ok) {
        const data = await res.json();
        setPreviewData(data);
      } else {
        onShowToast('error', `Failed to load preview for ${filename}`);
      }
    } catch (err) {
      console.error(err);
      onShowToast('error', 'Error fetching file preview.');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleTriggerExport = async () => {
    setIsTriggering(true);
    onShowToast('info', 'Triggering manual metrics query from Netdata...');
    try {
      const res = await fetch('/api/exports/trigger', {
        method: 'POST'
      });
      const data = await res.json();
      
      if (res.ok && data.status !== 'error') {
        onShowToast('success', `Metrics exported successfully! Saved to ${data.filename}`);
        // Refresh dashboard contents
        await fetchDashboardData();
        // Set new file as active preview
        if (data.filename) {
          setSelectedFile(data.filename);
          fetchPreview(data.filename);
        }
      } else {
        onShowToast('error', data.errorMessage || 'Export job encountered an error.');
      }
    } catch (err) {
      onShowToast('error', 'Failed to execute manual sync job.');
    } finally {
      setIsTriggering(false);
    }
  };

  const handleDownload = (filename) => {
    window.open(`/api/exports/download/${filename}`, '_blank');
    onShowToast('success', `Downloading ${filename}...`);
  };

  const handleSelectPreview = (filename) => {
    setSelectedFile(filename);
    fetchPreview(filename);
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  // Extract values for display cards
  const getCPUText = () => {
    const cpu = previewData.find(d => d.metric === 'CPU');
    return cpu ? `${cpu.average}% avg / ${cpu.peak}% peak` : 'N/A';
  };

  const getRAMText = () => {
    const ram = previewData.find(d => d.metric === 'RAM');
    return ram ? `${ram.average} GB avg / ${ram.peak} GB peak` : 'N/A';
  };

  const getDiskText = () => {
    const disk = previewData.find(d => d.metric === 'Disk');
    return disk ? `${disk.average} KB/s avg / ${disk.peak} KB/s peak` : 'N/A';
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Real-time system diagnostic metrics, automated exports scheduler status, and file downloader.</p>
        </div>
        <button 
          className="btn btn-primary" 
          onClick={handleTriggerExport} 
          disabled={isTriggering}
        >
          {isTriggering ? (
            <>
              <div className="spinner"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle></svg></div>
              Exporting...
            </>
          ) : (
            <>
              <Play size={16} fill="currentColor" />
              Trigger Export Job
            </>
          )}
        </button>
      </div>

      {/* Metric Cards Row */}
      <div className="dashboard-grid">
        <div className="glass-panel metric-card">
          <div className="metric-info">
            <h4>Export Folder</h4>
            <div className="metric-value" style={{ fontSize: '1.25rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>
              netdata-csv/
            </div>
            <div className="metric-desc">Local database-less folder</div>
          </div>
          <div className="metric-icon-wrapper primary">
            <Database size={24} />
          </div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-info">
            <h4>Exports Count</h4>
            <div className="metric-value">{exports.length} CSVs</div>
            <div className="metric-desc">Saved historical logs</div>
          </div>
          <div className="metric-icon-wrapper purple">
            <FileText size={24} />
          </div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-info">
            <h4>Scheduler Cron</h4>
            <div className="metric-value" style={{ fontSize: '1.35rem', fontFamily: 'var(--font-mono)' }}>
              {schedulerInfo.schedule}
            </div>
            <div className="metric-desc">{schedulerInfo.active ? 'Status: Running (12:00 AM)' : 'Status: Paused'}</div>
          </div>
          <div className="metric-icon-wrapper success">
            <Clock size={24} />
          </div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-info">
            <h4>Last Job Run</h4>
            <div className="metric-value">
              {lastLog ? (
                lastLog.status === 'success' ? (
                  <span style={{ color: 'var(--success)' }}>Success</span>
                ) : lastLog.status === 'mocked' ? (
                  <span style={{ color: 'var(--warning)' }}>Mocked</span>
                ) : (
                  <span style={{ color: 'var(--error)' }}>Failed</span>
                )
              ) : 'No runs'}
            </div>
            <div className="metric-desc">
              {lastLog ? formatDate(lastLog.timestamp) : 'Awaiting scheduled trigger'}
            </div>
          </div>
          <div className={`metric-icon-wrapper ${lastLog?.status === 'error' ? 'warning' : 'success'}`}>
            {lastLog?.status === 'success' && <CheckCircle2 size={24} />}
            {lastLog?.status === 'mocked' && <AlertTriangle size={24} />}
            {(lastLog?.status === 'error' || !lastLog) && <XCircle size={24} />}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem', alignItems: 'start' }}>
        {/* Left Column: Visualizer Chart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div className="glass-panel">
            <div className="chart-header">
              <div>
                <h3 style={{ fontSize: '1.25rem' }}>Metrics Visualizer</h3>
                <span className="metric-desc">Previewing data file: <span style={{ color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>{selectedFile || 'None Selected'}</span></span>
              </div>
            </div>

            {isPreviewLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '300px' }}>
                <div className="spinner"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle></svg></div>
              </div>
            ) : previewData.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', color: 'var(--text-muted)', gap: '1rem' }}>
                <Eye size={48} style={{ opacity: 0.2 }} />
                <span>No metrics loaded. Try triggering an export first!</span>
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
                  <div style={{ background: 'rgba(0, 242, 254, 0.04)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(0, 242, 254, 0.1)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', marginBottom: '0.5rem' }}>
                      <Cpu size={16} />
                      <span style={{ fontSize: '0.85rem', fontWeight: '600', textTransform: 'uppercase' }}>CPU Usage</span>
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 'bold' }}>{getCPUText()}</div>
                  </div>
                  
                  <div style={{ background: 'rgba(138, 43, 226, 0.04)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(138, 43, 226, 0.1)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#c084fc', marginBottom: '0.5rem' }}>
                      <Server size={16} />
                      <span style={{ fontSize: '0.85rem', fontWeight: '600', textTransform: 'uppercase' }}>Memory (RAM)</span>
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 'bold' }}>{getRAMText()}</div>
                  </div>

                  <div style={{ background: 'rgba(16, 185, 129, 0.04)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(16, 185, 129, 0.1)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', marginBottom: '0.5rem' }}>
                      <HardDrive size={16} />
                      <span style={{ fontSize: '0.85rem', fontWeight: '600', textTransform: 'uppercase' }}>Disk Read/Write</span>
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 'bold' }}>{getDiskText()}</div>
                  </div>
                </div>

                <div style={{ width: '100%', height: 320 }}>
                  <ResponsiveContainer>
                    <BarChart
                      data={previewData}
                      margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="metric" stroke="var(--text-muted)" />
                      <YAxis stroke="var(--text-muted)" label={{ value: 'Value (Percent / GB / KB/s)', angle: -90, position: 'insideLeft', offset: -10, fill: 'var(--text-muted)' }} />
                      <Tooltip 
                        contentStyle={{ 
                          background: 'rgba(16, 20, 31, 0.95)', 
                          border: '1px solid var(--border-color)', 
                          borderRadius: '8px', 
                          color: '#fff' 
                        }} 
                      />
                      <Legend wrapperStyle={{ color: 'var(--text-muted)' }} />
                      <Bar dataKey="average" name="Average" fill="rgba(0, 242, 254, 0.75)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="peak" name="Peak" fill="rgba(138, 43, 226, 0.75)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Column: Files List */}
        <div className="glass-panel" style={{ maxHeight: '550px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>Export History</h3>
          <p className="metric-desc" style={{ marginBottom: '1.25rem' }}>Download or view diagnostic CSV metrics saved locally on server.</p>

          <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingRight: '4px' }}>
            {exports.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>
                No exports found. Trigger an export above to generate the first CSV file.
              </div>
            ) : (
              exports.map(file => (
                <div 
                  key={file.filename}
                  style={{
                    background: selectedFile === file.filename ? 'rgba(0, 242, 254, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid',
                    borderColor: selectedFile === file.filename ? 'rgba(0, 242, 254, 0.3)' : 'var(--border-color)',
                    borderRadius: '12px',
                    padding: '0.85rem 1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    transition: 'var(--transition)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FileText size={18} style={{ color: selectedFile === file.filename ? 'var(--primary)' : 'var(--text-muted)' }} />
                      <span 
                        style={{ 
                          fontSize: '0.9rem', 
                          fontWeight: '600', 
                          cursor: 'pointer',
                          color: selectedFile === file.filename ? 'var(--text-main)' : 'var(--text-muted)'
                        }}
                        onClick={() => handleSelectPreview(file.filename)}
                      >
                        {file.filename}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dark)' }}>
                      {formatBytes(file.size)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-dark)' }}>
                      {formatDate(file.createdAt)}
                    </span>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem' }}
                        onClick={() => handleSelectPreview(file.filename)}
                        title="Visualize data"
                      >
                        <Eye size={12} />
                      </button>
                      <button 
                        className="btn btn-primary" 
                        style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', color: '#000' }}
                        onClick={() => handleDownload(file.filename)}
                        title="Download CSV"
                      >
                        <Download size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
