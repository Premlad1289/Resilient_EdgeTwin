import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Cpu, 
  Radio, 
  Usb, 
  Wifi, 
  Database, 
  Play, 
  Pause, 
  RefreshCw 
} from 'lucide-react';
import type { ESP32ConnectionStatus } from '../services/esp32Connection';

interface HeaderProps {
  isDemoMode: boolean;
  onToggleDemoMode: () => void;
  connectionStatus: ESP32ConnectionStatus;
  onOpenConnectModal: () => void;
  onOpenBenchmarkModal: () => void;
  onResetData: () => void;
  isPaused: boolean;
  onTogglePause: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isDemoMode,
  onToggleDemoMode,
  connectionStatus,
  onOpenConnectModal,
  onOpenBenchmarkModal,
  onResetData,
  isPaused,
  onTogglePause,
}) => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="edgetwin-header">
      <div className="header-left">
        <div className="logo-badge">
          <Activity className="icon-pulse" size={24} />
          <div className="logo-text">
            <div className="project-title">RESILIENT EDGETWIN</div>
            <div className="project-subtitle">
              Self-Healing Virtual Sensor &amp; Explainable TinyML Motor Monitoring
            </div>
          </div>
        </div>
      </div>

      <div className="header-center">
        {isDemoMode ? (
          <div className="demo-mode-indicator animate-pulse">
            <span className="indicator-dot dot-amber"></span>
            <span className="demo-title">DEMO MODE</span>
            <span className="demo-hint">(Controlled Faculty Verification Sequence)</span>
          </div>
        ) : (
          <div className={`live-mode-indicator ${connectionStatus.connected ? 'status-online' : 'status-waiting'}`}>
            <span className={`indicator-dot ${connectionStatus.connected ? 'dot-emerald' : 'dot-rose'}`}></span>
            <span className="live-title">
              {connectionStatus.connected ? 'ESP32 HARDWARE STREAM ONLINE' : 'ESP32 AWAITING CONNECTION'}
            </span>
            {connectionStatus.portInfo && (
              <span className="port-label">[{connectionStatus.portInfo}]</span>
            )}
          </div>
        )}
      </div>

      <div className="header-right">
        {/* Live Clock */}
        <div className="live-clock">
          <span className="clock-label">TIME</span>
          <span className="clock-value">{time.toLocaleTimeString()}</span>
        </div>

        {/* Play/Pause Stream */}
        <button 
          className={`btn-icon ${isPaused ? 'btn-paused' : ''}`}
          onClick={onTogglePause}
          title={isPaused ? "Resume Live Stream" : "Pause Live Stream"}
        >
          {isPaused ? <Play size={16} /> : <Pause size={16} />}
          <span>{isPaused ? 'PAUSED' : 'LIVE'}</span>
        </button>

        {/* Reset Telemetry */}
        <button 
          className="btn-icon" 
          onClick={onResetData}
          title="Reset Dashboard Telemetry"
        >
          <RefreshCw size={15} />
        </button>

        {/* ML Benchmarks */}
        <button 
          className="btn-header btn-benchmark"
          onClick={onOpenBenchmarkModal}
          title="View 99.44% TinyML Decision Tree Model Benchmarks"
        >
          <Database size={15} />
          <span>ML Model</span>
        </button>

        {/* Connect ESP32 Hardware */}
        <button 
          className={`btn-header btn-connect ${connectionStatus.connected ? 'connected' : ''}`}
          onClick={onOpenConnectModal}
          title="Connect ESP32 via USB WebSerial or Wi-Fi"
        >
          {connectionStatus.mode === 'WEBSOCKET' || connectionStatus.mode === 'HTTP_POLL' ? (
            <Wifi size={15} />
          ) : (
            <Usb size={15} />
          )}
          <span>{connectionStatus.connected ? 'ESP32 Online' : 'Connect ESP32'}</span>
        </button>

        {/* Demo vs Live Toggle Switch */}
        <div className="mode-toggle-group">
          <button
            className={`btn-mode ${!isDemoMode ? 'active live' : ''}`}
            onClick={() => isDemoMode && onToggleDemoMode()}
          >
            <Radio size={14} />
            LIVE
          </button>
          <button
            className={`btn-mode ${isDemoMode ? 'active demo' : ''}`}
            onClick={() => !isDemoMode && onToggleDemoMode()}
          >
            <Cpu size={14} />
            DEMO
          </button>
        </div>
      </div>
    </header>
  );
};
