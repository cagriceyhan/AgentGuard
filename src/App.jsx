import React, { useState, useEffect, useRef } from 'react';
import { 
  Terminal, 
  Settings, 
  Activity, 
  Wifi, 
  WifiOff, 
  Database, 
  Lock, 
  Play, 
  X, 
  Check, 
  Edit, 
  Sliders, 
  AlertTriangle,
  Clock,
  ThumbsUp,
  Ban,
  Globe
} from 'lucide-react';

const translations = {
  tr: {
    statusOnline: 'SUNUCU_AKTİF',
    statusOffline: 'SUNUCU_BAĞLANTISI_KESİLDİ',
    limitLabel: 'Oto-Onay Risk Sınırı:',
    timer: 'Oturum Süresi',
    total: 'Yakalanan İstek',
    allowed: 'İzin Verilen',
    blocked: 'Engellenen',
    avgRisk: 'Ort. Risk Oranı',
    testBtn: 'Simülasyon Test Çağrısı Gönder',
    titleStream: 'MCP İstek Havuzu',
    titleInspector: 'İşlem İnceleme & Analiz',
    noLogs: 'Yakalanan istek bulunamadı.',
    noLogsSub: 'AI istemcinizin bir araç (tool) çalıştırdığından emin olun.',
    selectLog: 'Detayları incelemek için listeden bir istek seçin.',
    riskCardTitle: 'Güvenlik Risk Skoru',
    inspectorTitle: 'İstek Detayları',
    toolName: 'Çalıştırılan Araç:',
    contextLabel: 'Talep Bağlamı:',
    argsLabel: 'Araç Parametreleri (Arguments):',
    actionRequired: 'GÜVENLİK KONTROLÜ: Eylem Onayı Gerekli',
    modalSub: 'AI Ajanı şu aracı yürütmek istiyor:',
    modalRiskLabel: 'Risk Raporu:',
    btnBlock: 'İşlemi Engelle',
    btnAllow: 'İzin Ver',
    btnEdit: 'Parametreleri Düzenle',
    btnReset: 'Düzenlemeyi İptal Et',
    btnApproveEdited: 'Düzenlenen Haliyle Çalıştır',
    invalidJson: 'Geçersiz JSON formatı! Lütfen veriyi kontrol edin.',
    status: 'Durum',
    analyzing: 'Analiz ediliyor...'
  },
  en: {
    statusOnline: 'GATEWAY_ONLINE',
    statusOffline: 'GATEWAY_OFFLINE',
    limitLabel: 'Auto-Approve Risk Limit:',
    timer: 'Session Duration',
    total: 'Intercepted Calls',
    allowed: 'Allowed',
    blocked: 'Blocked',
    avgRisk: 'Avg Threat Level',
    testBtn: 'Trigger Test Simulation',
    titleStream: 'MCP Request Stream',
    titleInspector: 'Transaction Inspector & Risk',
    noLogs: 'No transaction logs intercepted yet.',
    noLogsSub: 'Ensure your AI agent is configured to use this proxy.',
    selectLog: 'Select a transaction from the list to review details.',
    riskCardTitle: 'Security Risk Score',
    inspectorTitle: 'Payload Properties',
    toolName: 'Target Tool:',
    contextLabel: 'Agent Context:',
    argsLabel: 'Tool Parameters:',
    actionRequired: 'SECURITY GATEWAY: Transaction Approval Required',
    modalSub: 'AI Agent is attempting to execute:',
    modalRiskLabel: 'Threat Report:',
    btnBlock: 'Deny Execution',
    btnAllow: 'Approve Execution',
    btnEdit: 'Edit Parameters',
    btnReset: 'Cancel Edit',
    btnApproveEdited: 'Approve Modified Payload',
    invalidJson: 'Invalid JSON parameters! Please fix syntax errors.',
    status: 'Status',
    analyzing: 'Analyzing...'
  }
};

export default function App() {
  const [lang, setLang] = useState('tr'); // Default language is Turkish
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState([]);
  const [activeLogId, setActiveLogId] = useState(null);
  const [activeAlert, setActiveAlert] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [editedParams, setEditedParams] = useState('');
  const [autoApproveThreshold, setAutoApproveThreshold] = useState(20);
  const [sessionTime, setSessionTime] = useState(0);
  
  const wsRef = useRef(null);
  const t = translations[lang];

  // Translates heuristic security explanations in real-time
  const translateExplanation = (text) => {
    if (lang === 'tr' || !text) return text;
    
    const mappings = {
      'Bu işlem standart bir araç kullanımı gibi görünüyor. Risk düşük seviyendir.': 
        'This action appears to be a standard tool usage. Risk level is low.',
      'Dosya değiştirme veya oluşturma isteği. Kodun veya yapılandırmanın değiştirilmesi risk oluşturabilir.': 
        'File modification or creation request. Modifying code or configs may introduce security risks.',
      'Doğrudan kabuk (shell) veya sistem komutu çalıştırma isteği. Ajanın kontrolsüz komut çalıştırması tehlikelidir.': 
        'Direct shell or system command execution request. Uncontrolled command execution by agents is dangerous.'
    };

    for (const [key, val] of Object.entries(mappings)) {
      if (text.includes(key)) return val;
    }

    if (text.includes('Kritik sistem komutu')) {
      return 'Critical system command or tool execution detected. Danger of unauthorized damage.';
    }
    if (text.includes('Hassas kimlik doğrulama')) {
      return 'Access to sensitive authentication files or credentials detected. High risk of data leakage.';
    }
    
    return text;
  };

  // Stats computation
  const stats = {
    total: logs.length,
    allowed: logs.filter(l => l.status === 'allowed').length,
    blocked: logs.filter(l => l.status === 'blocked').length,
    pending: logs.filter(l => l.status === 'pending').length,
    avgRisk: logs.length ? Math.round(logs.reduce((acc, log) => acc + (log.riskScore || 0), 0) / logs.length) : 0
  };

  // Session timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSessionTime(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format session time
  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  // WebSocket Connection
  useEffect(() => {
    connectWebSocket();
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const connectWebSocket = () => {
    const ws = new WebSocket('ws://localhost:8765');
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
    };

    ws.onclose = () => {
      setConnected(false);
      setTimeout(connectWebSocket, 3000);
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);

      if (message.type === 'init') {
        setLogs(message.logs || []);
        if (message.logs && message.logs.length > 0) {
          setActiveLogId(message.logs[message.logs.length - 1].id);
        }
      } else if (message.type === 'tool_call') {
        const newLog = {
          id: message.id,
          tool: message.tool,
          arguments: message.arguments,
          status: 'pending',
          timestamp: new Date().toLocaleTimeString(),
          riskScore: message.riskScore || 0,
          riskLevel: message.riskLevel || 'low',
          riskAnalysis: message.riskAnalysis || 'Analyzing...',
          promptContext: message.promptContext || ''
        };

        setLogs(prev => [...prev, newLog]);
        setActiveLogId(newLog.id);

        if (newLog.riskScore >= autoApproveThreshold) {
          setActiveAlert(newLog);
          setEditedParams(JSON.stringify(newLog.arguments, null, 2));
          setEditMode(false);
        } else {
          handleDecision(newLog.id, 'allowed', newLog.arguments);
        }
      } else if (message.type === 'status_update') {
        setLogs(prev => prev.map(log => 
          log.id === message.id ? { ...log, status: message.status, arguments: message.arguments || log.arguments } : log
        ));
      }
    };
  };

  const handleDecision = (id, decision, params = null) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'decision',
        id,
        decision,
        arguments: params
      }));
    }

    setLogs(prev => prev.map(log => 
      log.id === id ? { ...log, status: decision, arguments: params || log.arguments } : log
    ));

    if (activeAlert && activeAlert.id === id) {
      setActiveAlert(null);
    }
  };

  const triggerTestCall = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'trigger_test' }));
    }
  };

  const activeLog = logs.find(l => l.id === activeLogId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      
      {/* Header */}
      <header className="header">
        <div className="logo-container">
          <Terminal className="logo-icon" size={20} />
          <span className="logo-text">AgentGuard</span>
          <span className="logo-badge">mcp shield v1.0</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          
          {/* Language Toggle */}
          <button 
            onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
            className="btn btn-secondary"
            style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', borderRadius: '6px' }}
          >
            <Globe size={13} />
            <span style={{ fontWeight: 'bold' }}>{lang === 'tr' ? 'ENGLISH' : 'TÜRKÇE'}</span>
          </button>

          {/* Auto Approve Slider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'rgba(255, 255, 255, 0.02)', padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
            <Sliders size={14} color="var(--text-secondary)" />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{t.limitLabel}</span>
            <input 
              type="range" 
              min="0" 
              max="100" 
              value={autoApproveThreshold} 
              onChange={(e) => setAutoApproveThreshold(parseInt(e.target.value))}
              style={{ accentColor: 'var(--color-cyan)', width: '80px', cursor: 'pointer' }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 'bold', minWidth: '30px' }}>{autoApproveThreshold}%</span>
          </div>

          <div className="status-pill">
            <div className={`status-dot ${connected ? 'active' : 'inactive'}`}></div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{connected ? t.statusOnline : t.statusOffline}</span>
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="glass-panel stat-card">
            <span className="stat-label">{t.timer}</span>
            <span className="stat-value" style={{ fontSize: '1.2rem', marginTop: '0.2rem' }}>{formatTime(sessionTime)}</span>
          </div>

          <div className="glass-panel stat-card">
            <span className="stat-label">{t.total}</span>
            <span className="stat-value">{stats.total}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <div className="glass-panel stat-card">
              <span className="stat-label">{t.allowed}</span>
              <span className="stat-value" style={{ fontSize: '1.25rem', color: 'var(--color-emerald)' }}>{stats.allowed}</span>
            </div>
            <div className="glass-panel stat-card">
              <span className="stat-label">{t.blocked}</span>
              <span className="stat-value" style={{ fontSize: '1.25rem', color: 'var(--color-crimson)' }}>{stats.blocked}</span>
            </div>
          </div>

          <div className="glass-panel stat-card">
            <span className="stat-label">{t.avgRisk}</span>
            <span className="stat-value" style={{ color: stats.avgRisk > 60 ? 'var(--color-crimson)' : stats.avgRisk > 30 ? 'var(--color-amber)' : 'var(--color-emerald)' }}>{stats.avgRisk}%</span>
          </div>

          <div className="glass-panel" style={{ padding: '0.85rem', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem', background: 'rgba(255,255,255,0.01)' }}>
            <span className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem' }}>
              <Settings size={12} /> Debugging
            </span>
            <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.75rem', padding: '6px 12px' }} onClick={triggerTestCall}>
              <Play size={10} /> {t.testBtn}
            </button>
          </div>
        </aside>

        {/* Dashboard Main Content */}
        <main className="main-content">
          <div className="detail-grid">
            {/* Left: Interceptions List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: 0 }}>
              <h2 className="section-title">
                <Activity size={15} color="var(--text-secondary)" /> {t.titleStream}
              </h2>

              <div className="log-stream">
                {logs.length === 0 ? (
                  <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    <p style={{ fontWeight: '600' }}>{t.noLogs}</p>
                    <p style={{ fontSize: '0.75rem', marginTop: '0.25rem', color: 'var(--text-muted)' }}>{t.noLogsSub}</p>
                  </div>
                ) : (
                  [...logs].reverse().map(log => (
                    <div 
                      key={log.id} 
                      className={`glass-panel log-item ${activeLogId === log.id ? 'active' : ''}`}
                      onClick={() => setActiveLogId(log.id)}
                    >
                      <div className="log-header">
                        <span className="tool-name">{log.tool}</span>
                        <span className={`badge ${log.status}`}>
                          {log.status === 'pending' ? (lang === 'tr' ? 'bekliyor' : 'pending') : log.status === 'allowed' ? (lang === 'tr' ? 'izin verildi' : 'approved') : (lang === 'tr' ? 'engellendi' : 'denied')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        <span style={{ fontFamily: 'var(--font-mono)' }}>ID: {log.id.slice(0, 8)}</span>
                        <span>{log.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right: Selected Log Console & Risk Analysis */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: 0 }}>
              <h2 className="section-title">
                <Terminal size={15} color="var(--text-secondary)" /> {t.titleInspector}
              </h2>

              {activeLog ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flexGrow: 1, minHeight: 0 }}>
                  
                  {/* AI Risk Card */}
                  <div className="glass-panel risk-card">
                    <div className="risk-level">
                      <span className="risk-label-big" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <AlertTriangle size={14} color={activeLog.riskLevel === 'high' ? 'var(--color-crimson)' : activeLog.riskLevel === 'medium' ? 'var(--color-amber)' : 'var(--color-emerald)'} />
                        {t.riskCardTitle}
                      </span>
                      <span className={`risk-score ${activeLog.riskLevel}`}>
                        {activeLog.riskScore}%
                      </span>
                    </div>

                    <div className="risk-bar-container">
                      <div 
                        className={`risk-bar ${activeLog.riskLevel}`} 
                        style={{ width: `${activeLog.riskScore}%` }}
                      ></div>
                    </div>

                    <p className={`risk-analysis-text ${activeLog.riskLevel}`}>
                      {translateExplanation(activeLog.riskAnalysis)}
                    </p>
                  </div>

                  {/* Raw Console */}
                  <div className="glass-panel console-container" style={{ flexGrow: 1, minHeight: 0 }}>
                    <div className="console-header">
                      <span className="console-title">{t.inspectorTitle}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {t.status}: {activeLog.status}
                      </span>
                    </div>
                    <div className="console-body">
                      <div>// Timestamp: {activeLog.timestamp}</div>
                      <div style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>// {t.toolName}</div>
                      <div style={{ color: 'var(--color-cyan)', fontWeight: 'bold' }}>{activeLog.tool}</div>
                      
                      {activeLog.promptContext && (
                        <>
                          <div style={{ color: 'var(--text-secondary)', marginTop: '0.75rem' }}>// {t.contextLabel}</div>
                          <div style={{ color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.02)', padding: '6px', borderRadius: '4px', fontStyle: 'italic', fontSize: '0.75rem', marginTop: '0.25rem', border: '1px solid var(--border-color)' }}>
                            "{activeLog.promptContext}"
                          </div>
                        </>
                      )}

                      <div style={{ color: 'var(--text-secondary)', marginTop: '0.75rem' }}>// {t.argsLabel}</div>
                      <pre className="param-block" style={{ overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                        {JSON.stringify(activeLog.arguments, null, 2)}
                      </pre>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="glass-panel" style={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', padding: '2rem', fontSize: '0.8rem' }}>
                  {t.selectLog}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Manual Interception Alert Modal */}
      {activeAlert && (
        <div className="overlay">
          <div className="glass-panel modal">
            <div className="modal-header">
              <div className="modal-title">
                <AlertTriangle size={18} color={activeAlert.riskLevel === 'high' ? 'var(--color-crimson)' : activeAlert.riskLevel === 'medium' ? 'var(--color-amber)' : 'var(--color-cyan)'} />
                {t.actionRequired}
              </div>
              <span className="logo-badge" style={{ borderColor: 'var(--border-color)' }}>
                risk: {activeAlert.riskScore}%
              </span>
            </div>

            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span className="stat-label" style={{ fontSize: '0.7rem' }}>{t.modalSub}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1.05rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                  {activeAlert.tool}
                </span>
              </div>

              {/* Risk details */}
              <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.01)', padding: '10px', borderRadius: '6px', borderLeft: '2px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                  <strong>{t.modalRiskLabel}</strong> {translateExplanation(activeAlert.riskAnalysis)}
                </div>
              </div>

              {/* Editable params */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="stat-label" style={{ fontSize: '0.7rem' }}>{t.argsLabel}</span>
                  <button 
                    onClick={() => {
                      setEditMode(!editMode);
                      if (!editMode) {
                        setEditedParams(JSON.stringify(activeAlert.arguments, null, 2));
                      }
                    }}
                    className="btn btn-secondary"
                    style={{ padding: '3px 6px', fontSize: '0.7rem', borderRadius: '4px' }}
                  >
                    {editMode ? t.btnReset : t.btnEdit}
                  </button>
                </div>

                {editMode ? (
                  <textarea 
                    className="edit-textarea"
                    value={editedParams}
                    onChange={(e) => setEditedParams(e.target.value)}
                  />
                ) : (
                  <pre style={{ 
                    background: '#0e111a', 
                    padding: '10px', 
                    borderRadius: '4px', 
                    maxHeight: '120px', 
                    overflowY: 'auto',
                    border: '1px solid var(--border-color)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.75rem',
                    color: '#a3b3cc',
                    whiteSpace: 'pre-wrap'
                  }}>
                    {JSON.stringify(activeAlert.arguments, null, 2)}
                  </pre>
                )}
              </div>
            </div>

            <div className="modal-actions">
              <button 
                className="btn btn-block" 
                onClick={() => handleDecision(activeAlert.id, 'blocked')}
              >
                <Ban size={13} /> {t.btnBlock}
              </button>
              
              <button 
                className="btn btn-allow" 
                onClick={() => {
                  try {
                    const parsed = editMode ? JSON.parse(editedParams) : activeAlert.arguments;
                    handleDecision(activeAlert.id, 'allowed', parsed);
                  } catch (e) {
                    alert(t.invalidJson);
                  }
                }}
              >
                <ThumbsUp size={13} /> {editMode ? t.btnApproveEdited : t.btnAllow}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
