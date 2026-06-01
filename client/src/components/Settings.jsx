import React, { useState, useEffect } from 'react';
import { Save, Radio, Cloud, Server, HelpCircle, Activity } from 'lucide-react';

export default function Settings({ onShowToast }) {
  const [type, setType] = useState('agent');
  const [baseUrl, setBaseUrl] = useState('http://localhost:19999');
  const [apiKey, setApiKey] = useState('');
  const [spaceId, setSpaceId] = useState('');
  const [nodeId, setNodeId] = useState('');
  const [scheduleType, setScheduleType] = useState('daily');
  const [customCron, setCustomCron] = useState('0 0 * * *');
  
  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { success: boolean, message: string }

  // Load config on mount
  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const data = await res.json();
        const cfg = data.config;
        setType(cfg.type || 'agent');
        setBaseUrl(cfg.baseUrl || 'http://localhost:19999');
        setApiKey(cfg.apiKey || '');
        setSpaceId(cfg.spaceId || '');
        setNodeId(cfg.nodeId || '');
        
        // Identify schedule presets
        const sched = cfg.schedule || '0 0 * * *';
        if (sched === '0 0 * * *') {
          setScheduleType('daily');
        } else if (sched === '0 * * * *') {
          setScheduleType('hourly');
        } else if (sched === '0 */12 * * *') {
          setScheduleType('halfday');
        } else {
          setScheduleType('custom');
          setCustomCron(sched);
        }
      } else {
        onShowToast('error', 'Failed to load configuration settings.');
      }
    } catch (err) {
      console.error(err);
      onShowToast('error', 'Error connecting to the server backend.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestConnection = async (e) => {
    e.preventDefault();
    setIsTesting(true);
    setTestResult(null);

    const testPayload = {
      type,
      baseUrl: type === 'agent' ? baseUrl : '',
      apiKey,
      spaceId: type === 'cloud' ? spaceId : '',
      nodeId: type === 'cloud' ? nodeId : ''
    };

    try {
      const res = await fetch('/api/config/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(testPayload)
      });
      const data = await res.json();
      setTestResult(data);
      if (data.success) {
        onShowToast('success', 'Netdata connectivity verified successfully!');
      } else {
        onShowToast('error', 'Connection test failed. Verify settings.');
      }
    } catch (err) {
      setTestResult({ success: false, message: 'Could not reach server: ' + err.message });
      onShowToast('error', 'Network error during connection test.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Get final cron expression based on selected type
    let schedule = '0 0 * * *';
    if (scheduleType === 'hourly') schedule = '0 * * * *';
    else if (scheduleType === 'halfday') schedule = '0 */12 * * *';
    else if (scheduleType === 'custom') schedule = customCron;

    const payload = {
      type,
      baseUrl,
      apiKey,
      spaceId,
      nodeId,
      schedule
    };

    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        onShowToast('success', 'Configuration updated successfully! Scheduler re-synchronized.');
      } else {
        const errData = await res.json();
        onShowToast('error', errData.error || 'Failed to save configuration settings.');
      }
    } catch (err) {
      onShowToast('error', 'Network error while saving settings.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading && !type) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div className="spinner"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle></svg></div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '800px' }}>
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Configure Netdata connectivity endpoints, authentication, and the metrics schedule.</p>
      </div>

      <div className="glass-panel" style={{ marginBottom: '2rem' }}>
        <h3 style={{ marginBottom: '1.25rem' }}>Select Netdata Environment</h3>
        <div className="mode-toggle-group">
          <button 
            type="button" 
            className={`mode-btn ${type === 'agent' ? 'active' : ''}`}
            onClick={() => { setType('agent'); setTestResult(null); }}
          >
            <Server size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
            Standalone Agent
          </button>
          <button 
            type="button" 
            className={`mode-btn ${type === 'cloud' ? 'active' : ''}`}
            onClick={() => { setType('cloud'); setTestResult(null); }}
          >
            <Cloud size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
            Netdata Cloud
          </button>
        </div>

        <form onSubmit={handleSaveConfig} className="settings-form">
          {type === 'agent' ? (
            <>
              <div className="form-group">
                <label htmlFor="baseUrl">Netdata Agent Base URL</label>
                <input 
                  id="baseUrl"
                  type="url" 
                  className="form-input" 
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="e.g. http://localhost:19999"
                  required
                />
                <span className="metric-desc">The local network or remote address of your standalone Netdata Agent daemon.</span>
              </div>
              <div className="form-group">
                <label htmlFor="apiKey">API Key / Token (Optional)</label>
                <input 
                  id="apiKey"
                  type="password" 
                  className="form-input" 
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter API key if agent is password protected"
                />
              </div>
            </>
          ) : (
            <>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="spaceId">Space ID</label>
                  <input 
                    id="spaceId"
                    type="text" 
                    className="form-input" 
                    value={spaceId}
                    onChange={(e) => setSpaceId(e.target.value)}
                    placeholder="e.g. a1b2c3d4-..."
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="nodeId">Node ID</label>
                  <input 
                    id="nodeId"
                    type="text" 
                    className="form-input" 
                    value={nodeId}
                    onChange={(e) => setNodeId(e.target.value)}
                    placeholder="e.g. e5f6g7h8-..."
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="apiKey">Cloud API Key / Bearer Token</label>
                <input 
                  id="apiKey"
                  type="password" 
                  className="form-input" 
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Bearer Token from Netdata Cloud integrations"
                  required
                />
              </div>
            </>
          )}

          <div style={{ borderTop: '1px solid var(--border-color)', margin: '1rem 0' }}></div>

          <h3 style={{ marginBottom: '0.5rem' }}>Scheduler Configuration</h3>
          <p className="metric-desc" style={{ marginBottom: '1.25rem' }}>Select the frequency at which metrics should be automatically extracted and exported to CSV.</p>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="scheduleType">Fetch Frequency</label>
              <select 
                id="scheduleType"
                className="form-input" 
                value={scheduleType}
                onChange={(e) => setScheduleType(e.target.value)}
                style={{ appearance: 'auto' }}
              >
                <option value="daily">Daily (At 12:00 AM)</option>
                <option value="hourly">Hourly (At Minute 0)</option>
                <option value="halfday">Every 12 Hours</option>
                <option value="custom">Custom Cron Expression</option>
              </select>
            </div>

            {scheduleType === 'custom' && (
              <div className="form-group">
                <label htmlFor="customCron">Cron Expression</label>
                <input 
                  id="customCron"
                  type="text" 
                  className="form-input" 
                  value={customCron}
                  onChange={(e) => setCustomCron(e.target.value)}
                  placeholder="e.g. 0 0 * * *"
                  required
                />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={handleTestConnection}
              disabled={isTesting}
            >
              {isTesting ? (
                <>
                  <div className="spinner" style={{ marginRight: '6px' }}><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle></svg></div>
                  Testing...
                </>
              ) : 'Test Connection'}
            </button>
            
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={isLoading}
            >
              <Save size={16} />
              Save Settings
            </button>
          </div>
        </form>
      </div>

      {testResult !== null && (
        <div className={`glass-panel badge-${testResult.success ? 'success' : 'error'}`} style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Activity size={20} className={testResult.success ? 'pulse' : ''} />
          <div>
            <strong style={{ display: 'block', fontSize: '0.95rem' }}>
              {testResult.success ? 'Connection Successful' : 'Connection Failed'}
            </strong>
            <span style={{ fontSize: '0.85rem', opacity: 0.9 }}>{testResult.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
