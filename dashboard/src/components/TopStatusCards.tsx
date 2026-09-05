import { 
  Zap, 
  ShieldCheck, 
  HardDrive, 
  BrainCircuit 
} from 'lucide-react';
import type { TelemetryData } from '../types/telemetry';

interface TopStatusCardsProps {
  telemetry: TelemetryData;
}

export const TopStatusCards: React.FC<TopStatusCardsProps> = ({ telemetry }) => {
  const {
    motorHealth,
    systemHealth,
    sensorHealth,
    prediction,
    mpuStatus,
    virtualSensorStatus,
    virtualSensorConfidence
  } = telemetry;

  // Motor Health Status & Color
  let motorStatusLabel = 'HEALTHY';
  let motorStatusClass = 'status-healthy';
  let motorDesc = 'Physical motor nominal. Winding & rotor intact.';
  if (motorHealth < 60) {
    motorStatusLabel = 'WARNING';
    motorStatusClass = 'status-warning';
    motorDesc = 'Excessive mechanical vibration / thermal load.';
  } else if (motorHealth < 80) {
    motorStatusLabel = 'ELEVATED';
    motorStatusClass = 'status-elevated';
    motorDesc = 'Minor mechanical deviation detected.';
  }

  // System Health Status & Color
  let sysStatusLabel = 'OPERATIONAL';
  let sysStatusClass = 'status-healthy';
  let sysDesc = 'All Edge AI monitoring subsystems nominal.';
  if (systemHealth < 75) {
    sysStatusLabel = 'DEGRADED';
    sysStatusClass = 'status-warning';
    sysDesc = 'Hardware sensor fault; self-healing active.';
  } else if (systemHealth < 50) {
    sysStatusLabel = 'CRITICAL';
    sysStatusClass = 'status-danger';
    sysDesc = 'Multiple subsystem exceptions detected.';
  }

  // Sensor Health Status & Color
  let sensorStatusLabel = 'ALL SENSORS ONLINE';
  let sensorStatusClass = 'status-healthy';
  let sensorDesc = 'INA219, DHT11, and MPU6050 active on I2C.';
  if (mpuStatus === 'OFFLINE') {
    sensorStatusLabel = 'MPU OFFLINE';
    sensorStatusClass = 'status-danger';
    sensorDesc = 'Vibration I2C down; Virtual Sensor active.';
  } else if (mpuStatus === 'DEGRADED') {
    sensorStatusLabel = 'I2C ERRORS';
    sensorStatusClass = 'status-warning';
    sensorDesc = 'Intermittent packet loss on accelerometer.';
  } else if (mpuStatus === 'RECOVERED') {
    sensorStatusLabel = 'RECOVERED';
    sensorStatusClass = 'status-healthy';
    sensorDesc = 'MPU6050 reconnected & verified.';
  }

  // AI Diagnosis Class & Color
  let aiStatusClass = 'status-healthy';
  let aiDesc = 'TinyML Tree: learned nominal profile.';
  if (prediction === 'ABNORMAL') {
    aiStatusClass = 'status-warning';
    aiDesc = 'TinyML Tree: abnormal vibration signature.';
  } else if (prediction === 'SENSOR_FAILURE') {
    aiStatusClass = 'status-amber';
    aiDesc = 'TinyML Tree: sensor failure condition.';
  }

  return (
    <div className="top-status-cards-container">
      {/* Card 1: Motor Health */}
      <div className={`status-card ${motorStatusClass}`}>
        <div className="card-header">
          <div className="card-title-group">
            <Zap className="card-icon" size={18} />
            <span className="card-title">MOTOR HEALTH</span>
          </div>
          <span className={`status-pill ${motorStatusClass}`}>{motorStatusLabel}</span>
        </div>
        <div className="card-body">
          <div className="metric-huge">
            {motorHealth}
            <span className="metric-unit">%</span>
          </div>
          <div className="progress-bar-bg">
            <div 
              className={`progress-bar-fill ${motorStatusClass}`}
              style={{ width: `${motorHealth}%` }}
            ></div>
          </div>
          <p className="card-subtitle">{motorDesc}</p>
        </div>
        <div className="card-footer-note">
          <span>Decoupled from sensor link</span>
        </div>
      </div>

      {/* Card 2: System Health */}
      <div className={`status-card ${sysStatusClass}`}>
        <div className="card-header">
          <div className="card-title-group">
            <ShieldCheck className="card-icon" size={18} />
            <span className="card-title">SYSTEM HEALTH</span>
          </div>
          <span className={`status-pill ${sysStatusClass}`}>{sysStatusLabel}</span>
        </div>
        <div className="card-body">
          <div className="metric-huge">
            {systemHealth}
            <span className="metric-unit">%</span>
          </div>
          <div className="progress-bar-bg">
            <div 
              className={`progress-bar-fill ${sysStatusClass}`}
              style={{ width: `${systemHealth}%` }}
            ></div>
          </div>
          <p className="card-subtitle">{sysDesc}</p>
        </div>
        <div className="card-footer-note">
          <span>Overall edge twin continuity</span>
        </div>
      </div>

      {/* Card 3: Sensor Health */}
      <div className={`status-card ${sensorStatusClass}`}>
        <div className="card-header">
          <div className="card-title-group">
            <HardDrive className="card-icon" size={18} />
            <span className="card-title">SENSOR HEALTH</span>
          </div>
          <span className={`status-pill ${sensorStatusClass}`}>{sensorStatusLabel}</span>
        </div>
        <div className="card-body">
          <div className="metric-huge">
            {sensorHealth}
            <span className="metric-unit">%</span>
          </div>
          <div className="progress-bar-bg">
            <div 
              className={`progress-bar-fill ${sensorStatusClass}`}
              style={{ width: `${sensorHealth}%` }}
            ></div>
          </div>
          <p className="card-subtitle">{sensorDesc}</p>
        </div>
        <div className="card-footer-note">
          <span>{virtualSensorStatus === 'ACTIVE' ? 'Virtual Sensor Compensating' : 'INA219 + DHT11 + MPU6050'}</span>
        </div>
      </div>

      {/* Card 4: AI Status */}
      <div className={`status-card ${aiStatusClass}`}>
        <div className="card-header">
          <div className="card-title-group">
            <BrainCircuit className="card-icon" size={18} />
            <span className="card-title">AI STATUS</span>
          </div>
          <span className={`status-pill ${aiStatusClass}`}>{prediction}</span>
        </div>
        <div className="card-body">
          <div className="metric-huge text-ai-prediction">
            {prediction}
          </div>
          <div className="ai-confidence-row">
            <span className="confidence-label">Virtual Confidence:</span>
            <span className="confidence-val">{virtualSensorConfidence}%</span>
          </div>
          <p className="card-subtitle">{aiDesc}</p>
        </div>
        <div className="card-footer-note">
          <span>Compact Depth-5 Decision Tree</span>
        </div>
      </div>
    </div>
  );
};
