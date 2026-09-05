import { 
  ShieldCheck, 
  Radio, 
  Sparkles, 
  History, 
  Flame, 
  ArrowRight,
  HardDrive
} from 'lucide-react';
import type { TelemetryData, SelfHealingEvent } from '../types/telemetry';

interface SelfHealingPanelProps {
  telemetry: TelemetryData;
  events: SelfHealingEvent[];
}

export const SelfHealingPanel: React.FC<SelfHealingPanelProps> = ({ telemetry, events }) => {
  const {
    mpuStatus,
    virtualSensorStatus,
    ina219Status,
    dht11Status,
    estimatedWindingTemperature,
    virtualSensorConfidence,
    condition
  } = telemetry;

  const isHealingActive = virtualSensorStatus === 'ACTIVE';

  return (
    <div className={`self-healing-panel ${isHealingActive ? 'healing-active-theme' : 'healing-standby-theme'}`}>
      <div className="panel-header">
        <div className="panel-title-group">
          <ShieldCheck className="panel-icon text-cyan" size={20} />
          <div>
            <h2 className="panel-title">SELF-HEALING &amp; VIRTUAL SENSOR TWIN</h2>
            <p className="panel-subtitle">Autonomous Sensor Fault Tolerance &amp; Thermal Soft-Sensing</p>
          </div>
        </div>

        {/* Primary Status Banner */}
        <div className="healing-main-badge">
          {isHealingActive ? (
            <div className="badge-active-healing">
              <span className="dot-pulse-amber"></span>
              <span className="badge-text">VIRTUAL SENSOR ACTIVE (FAILOVER)</span>
            </div>
          ) : (
            <div className="badge-standby-healing">
              <span className="dot-emerald"></span>
              <span className="badge-text">REAL SENSOR ACTIVE • VIRTUAL STANDBY</span>
            </div>
          )}
        </div>
      </div>

      <div className="healing-grid-layout">
        {/* Column 1: Mode Comparison & Handover Architecture */}
        <div className="handover-status-card">
          <div className="handover-states-row">
            {/* Real Sensor Node */}
            <div className={`mode-node ${mpuStatus === 'OFFLINE' ? 'node-offline' : 'node-online'}`}>
              <div className="node-head">
                <Radio size={16} />
                <span className="node-title">PHYSICAL VIBRATION</span>
              </div>
              <div className="node-state-label">
                {mpuStatus === 'OFFLINE' ? 'OFFLINE (FAULT)' : (mpuStatus === 'RECOVERED' ? 'RECOVERED' : 'ACTIVE')}
              </div>
              <p className="node-desc">
                {mpuStatus === 'OFFLINE' 
                  ? 'MPU6050 I2C failure (100 errors)' 
                  : 'MPU6050 3-axis accelerometer'}
              </p>
            </div>

            {/* Handover Direction Arrow */}
            <div className="handover-arrow-column">
              <ArrowRight className={`arrow-icon ${isHealingActive ? 'arrow-active' : ''}`} size={24} />
              <span className="arrow-subtext">
                {isHealingActive ? 'FAILOVER' : 'STANDBY'}
              </span>
            </div>

            {/* Virtual Sensor Node */}
            <div className={`mode-node ${isHealingActive ? 'node-active-cyan' : 'node-standby'}`}>
              <div className="node-head">
                <Sparkles size={16} />
                <span className="node-title">VIRTUAL SENSOR</span>
              </div>
              <div className="node-state-label">
                {virtualSensorStatus}
              </div>
              <p className="node-desc">
                {isHealingActive 
                  ? 'Continuous winding temperature inference' 
                  : 'Background cross-checking'}
              </p>
            </div>
          </div>

          {/* 4-Step Self-Healing Pipeline Indicator */}
          <div className="healing-steps-timeline">
            <span className="steps-title">AUTONOMOUS FAILOVER PIPELINE:</span>
            <div className="steps-row">
              <div className={`step-item ${isHealingActive ? 'step-done' : 'step-ready'}`}>
                <span className="step-num">1</span>
                <span className="step-txt">Sensor Disconnect</span>
              </div>
              <div className={`step-item ${isHealingActive ? 'step-done' : 'step-ready'}`}>
                <span className="step-num">2</span>
                <span className="step-txt">Fault Confirmation</span>
              </div>
              <div className={`step-item ${isHealingActive ? 'step-done' : 'step-ready'}`}>
                <span className="step-num">3</span>
                <span className="step-txt">Virtual Activation</span>
              </div>
              <div className={`step-item ${isHealingActive ? 'step-done' : 'step-ready'}`}>
                <span className="step-num">4</span>
                <span className="step-txt">Continued Monitoring</span>
              </div>
            </div>
          </div>

          {/* Virtual Winding Thermal Model Output */}
          <div className="virtual-model-snapshot">
            <div className="snapshot-header">
              <Flame size={15} className="text-amber" />
              <span className="snapshot-title">INACCESSIBLE MOTOR WINDING ESTIMATE</span>
            </div>
            <div className="snapshot-body">
              <div className="snapshot-val-row">
                <div className="wind-temp-box">
                  <span className="wind-label">ESTIMATED TEMPERATURE</span>
                  <span className="wind-val">{estimatedWindingTemperature.toFixed(2)} °C</span>
                </div>
                <div className="wind-conf-box">
                  <span className="wind-label">HEURISTIC CONFIDENCE</span>
                  <span className="wind-val">{virtualSensorConfidence}%</span>
                </div>
                <div className="wind-condition-box">
                  <span className="wind-label">OPERATING CONDITION</span>
                  <span className="wind-val text-emerald">{condition}</span>
                </div>
              </div>
              <div className="snapshot-formula-info">
                <code>y = 0.127 + 0.0018·I + 0.000012·I² + 0.996·T_ext + 0.0147·H + 0.0123·t</code>
                <span className="disclaimer-chip">* Proof-of-concept polynomial model</span>
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Sensor Redundancy Matrix & Event History */}
        <div className="sensor-matrix-and-events">
          {/* Hardware Redundancy Table */}
          <div className="redundancy-card">
            <div className="card-mini-title">
              <HardDrive size={14} className="text-cyan" />
              <span>SENSOR REDUNDANCY MATRIX</span>
            </div>
            <div className="sensor-matrix-table">
              <div className="matrix-row">
                <span className="matrix-col-sensor">INA219 (Motor Current)</span>
                <span className="matrix-col-bus">I2C (0x40)</span>
                <span className={`matrix-col-status ${ina219Status === 'ONLINE' ? 'text-healthy' : 'text-danger'}`}>
                  ● {ina219Status}
                </span>
              </div>
              <div className="matrix-row">
                <span className="matrix-col-sensor">DHT11 (Temp &amp; Humidity)</span>
                <span className="matrix-col-bus">GPIO13</span>
                <span className={`matrix-col-status ${dht11Status === 'ONLINE' ? 'text-healthy' : 'text-danger'}`}>
                  ● {dht11Status}
                </span>
              </div>
              <div className="matrix-row">
                <span className="matrix-col-sensor">MPU6050 (Vibration)</span>
                <span className="matrix-col-bus">I2C (0x68)</span>
                <span className={`matrix-col-status ${mpuStatus === 'OFFLINE' ? 'text-danger' : 'text-healthy'}`}>
                  ● {mpuStatus}
                </span>
              </div>
              <div className="matrix-row highlight-virtual-row">
                <span className="matrix-col-sensor">Virtual Sensor (Winding Temp)</span>
                <span className="matrix-col-bus">ESP32 TinyML</span>
                <span className={`matrix-col-status ${isHealingActive ? 'text-cyan font-bold' : 'text-muted'}`}>
                  ● {virtualSensorStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Self-Healing Event Timeline */}
          <div className="events-timeline-card">
            <div className="card-mini-title">
              <History size={14} className="text-cyan" />
              <span>SELF-HEALING EVENT LOG</span>
            </div>
            <div className="timeline-events-list">
              {events.slice(0, 5).map((ev) => (
                <div key={ev.id} className={`timeline-entry type-${ev.type.toLowerCase()}`}>
                  <div className="entry-time">{ev.timeStr}</div>
                  <div className="entry-content">
                    <div className="entry-title">{ev.title}</div>
                    <div className="entry-desc">{ev.description}</div>
                    {ev.details && <div className="entry-details">{ev.details}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
