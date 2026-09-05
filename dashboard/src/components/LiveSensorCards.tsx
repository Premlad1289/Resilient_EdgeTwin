import React from 'react';
import { 
  Zap, 
  Thermometer, 
  Droplets, 
  Activity, 
  BarChart3, 
  AlertOctagon, 
  Flame, 
  Sparkles
} from 'lucide-react';
import type { TelemetryData } from '../types/telemetry';

interface LiveSensorCardsProps {
  telemetry: TelemetryData;
}

export const LiveSensorCards: React.FC<LiveSensorCardsProps> = ({ telemetry }) => {
  const {
    motorCurrent,
    temperature,
    humidity,
    vibrationRms,
    vibrationPeak,
    mpuErrors,
    estimatedWindingTemperature,
    virtualSensorStatus,
    mpuStatus,
  } = telemetry;

  return (
    <div className="live-sensor-cards-grid">
      {/* 1. Motor Current */}
      <div className="sensor-card">
        <div className="sensor-card-top">
          <span className="sensor-name">MOTOR CURRENT</span>
          <Zap size={16} className="sensor-icon text-cyan" />
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val">{motorCurrent.toFixed(1)}</span>
          <span className="sensor-unit">mA</span>
        </div>
        <div className="sensor-footer">
          <span className={`sensor-tag ${motorCurrent > 750 ? 'tag-warning' : 'tag-normal'}`}>
            {motorCurrent > 750 ? 'HIGH LOAD' : motorCurrent > 50 ? 'RUNNING' : 'IDLE / LOW'}
          </span>
          <span className="sensor-subtext">INA219 • GPIO21/22</span>
        </div>
      </div>

      {/* 2. External Temperature */}
      <div className="sensor-card">
        <div className="sensor-card-top">
          <span className="sensor-name">EXTERNAL TEMP</span>
          <Thermometer size={16} className="sensor-icon text-blue" />
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val">{temperature.toFixed(1)}</span>
          <span className="sensor-unit">°C</span>
        </div>
        <div className="sensor-footer">
          <span className="sensor-tag tag-normal">AMBIENT</span>
          <span className="sensor-subtext">DHT11 • GPIO13</span>
        </div>
      </div>

      {/* 3. Humidity */}
      <div className="sensor-card">
        <div className="sensor-card-top">
          <span className="sensor-name">HUMIDITY</span>
          <Droplets size={16} className="sensor-icon text-blue" />
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val">{humidity.toFixed(1)}</span>
          <span className="sensor-unit">%</span>
        </div>
        <div className="sensor-footer">
          <span className="sensor-tag tag-normal">NOMINAL</span>
          <span className="sensor-subtext">DHT11 • GPIO13</span>
        </div>
      </div>

      {/* 4. Vibration RMS */}
      <div className={`sensor-card ${vibrationRms > 0.15 ? 'card-alert' : ''}`}>
        <div className="sensor-card-top">
          <span className="sensor-name">VIBRATION RMS</span>
          <Activity size={16} className="sensor-icon text-emerald" />
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val">{vibrationRms.toFixed(4)}</span>
          <span className="sensor-unit">g</span>
        </div>
        <div className="sensor-footer">
          <span className={`sensor-tag ${mpuStatus === 'OFFLINE' ? 'tag-offline' : (vibrationRms > 0.10 ? 'tag-warning' : 'tag-normal')}`}>
            {mpuStatus === 'OFFLINE' ? 'OFFLINE' : (vibrationRms > 0.10 ? 'ELEVATED' : 'NOMINAL')}
          </span>
          <span className="sensor-subtext">MPU6050 (0x68)</span>
        </div>
      </div>

      {/* 5. Vibration Peak */}
      <div className={`sensor-card ${vibrationPeak > 0.50 ? 'card-alert' : ''}`}>
        <div className="sensor-card-top">
          <span className="sensor-name">VIBRATION PEAK</span>
          <BarChart3 size={16} className="sensor-icon text-purple" />
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val">{vibrationPeak.toFixed(4)}</span>
          <span className="sensor-unit">g</span>
        </div>
        <div className="sensor-footer">
          <span className={`sensor-tag ${mpuStatus === 'OFFLINE' ? 'tag-offline' : (vibrationPeak > 0.50 ? 'tag-warning' : 'tag-normal')}`}>
            {mpuStatus === 'OFFLINE' ? 'OFFLINE' : (vibrationPeak > 0.50 ? 'HIGH PEAK' : 'STABLE')}
          </span>
          <span className="sensor-subtext">Peak |g - 1.0|</span>
        </div>
      </div>

      {/* 6. MPU Error Count */}
      <div className={`sensor-card ${mpuErrors > 10 ? 'card-alert-danger' : ''}`}>
        <div className="sensor-card-top">
          <span className="sensor-name">MPU ERROR COUNT</span>
          <AlertOctagon size={16} className="sensor-icon text-amber" />
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val">{mpuErrors}</span>
          <span className="sensor-unit">/ 100</span>
        </div>
        <div className="sensor-footer">
          <span className={`sensor-tag ${mpuErrors >= 75 ? 'tag-danger' : (mpuErrors > 0 ? 'tag-warning' : 'tag-normal')}`}>
            {mpuErrors >= 75 ? 'I2C FAULT' : (mpuErrors > 0 ? 'PACKET LOSS' : 'PERFECT')}
          </span>
          <span className="sensor-subtext">I2C NACK Window</span>
        </div>
      </div>

      {/* 7. Estimated Winding Temperature - Highlighted Virtual Sensor Card */}
      <div className={`sensor-card card-virtual-sensor ${virtualSensorStatus === 'ACTIVE' ? 'card-virtual-active' : ''}`}>
        <div className="sensor-card-top">
          <div className="virtual-badge-label">
            <Flame size={15} className="text-orange" />
            <span className="sensor-name highlight-virtual">ESTIMATED WINDING TEMP</span>
          </div>
          <span className="pill-estimated">
            <Sparkles size={11} /> ESTIMATED
          </span>
        </div>
        <div className="sensor-value-group">
          <span className="sensor-val text-amber">{estimatedWindingTemperature.toFixed(1)}</span>
          <span className="sensor-unit">°C</span>
        </div>
        <div className="sensor-footer flex-column">
          <div className="sensor-status-row">
            <span className={`sensor-tag ${virtualSensorStatus === 'ACTIVE' ? 'tag-active-cyan' : 'tag-standby'}`}>
              VIRTUAL SENSOR: {virtualSensorStatus}
            </span>
            <span className="sensor-tag tag-confidence">
              Conf: {telemetry.virtualSensorConfidence}%
            </span>
          </div>
          <div className="sensor-disclaimer">
            * Virtual sensor estimate — proof-of-concept model
          </div>
        </div>
      </div>
    </div>
  );
};
