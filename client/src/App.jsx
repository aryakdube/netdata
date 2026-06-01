import React, { useState } from 'react';
import { LayoutDashboard, Settings as SettingsIcon, ClipboardList, Activity, AlertCircle, CheckCircle, Info } from 'lucide-react';
import Dashboard from './components/Dashboard';
import Logs from './components/Logs';
import Settings from './components/Settings';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toasts, setToasts] = useState([]);

  // Toast notifier helper
  const showToast = (type, message) => {
    const id = Date.now().toString();
    const newToast = { id, type, message };
    
    setToasts((prev) => [...prev, newToast]);

    // Auto dismiss after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const getToastIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle size={18} style={{ color: 'var(--success)' }} />;
      case 'error':
        return <AlertCircle size={18} style={{ color: 'var(--error)' }} />;
      case 'info':
      default:
        return <Info size={18} style={{ color: 'var(--primary)' }} />;
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div>
          <div className="logo-section">
            <Activity className="logo-icon" size={28} />
            <span className="logo-text">Netdata Exporter</span>
          </div>

          <nav>
            <ul className="nav-menu">
              <li 
                className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                <LayoutDashboard size={18} />
                Dashboard
              </li>
              <li 
                className={`nav-item ${activeTab === 'logs' ? 'active' : ''}`}
                onClick={() => setActiveTab('logs')}
              >
                <ClipboardList size={18} />
                Scheduler Logs
              </li>
              <li 
                className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <SettingsIcon size={18} />
                Settings
              </li>
            </ul>
          </nav>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--text-dark)', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
          <div>Database Mode: <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>Offline FS</span></div>
          <div style={{ marginTop: '0.25rem' }}>Scheduler: <span style={{ color: 'var(--success)' }}>Active</span></div>
        </div>
      </aside>

      {/* Main Dashboard Panel */}
      <main className="main-content">
        {activeTab === 'dashboard' && <Dashboard onShowToast={showToast} />}
        {activeTab === 'logs' && <Logs onShowToast={showToast} />}
        {activeTab === 'settings' && <Settings onShowToast={showToast} />}
      </main>

      {/* Dynamic Toast Notifications */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {getToastIcon(toast.type)}
            <span style={{ fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: '500' }}>
              {toast.message}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
