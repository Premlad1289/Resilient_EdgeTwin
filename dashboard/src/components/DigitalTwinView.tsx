import { 
  Layers 
} from 'lucide-react';
import type { TelemetryData } from '../types/telemetry';

interface DigitalTwinViewProps {
  telemetry: TelemetryData;
}

export const DigitalTwinView: React.FC<DigitalTwinViewProps> = ({ telemetry }) => {
  const {
    motorCurrent,
    temperature,
    vibrationRms,
    mpuStatus,
    virtualSensorStatus,
    estimatedWindingTemperature,
    prediction,
    motorHealth
  } = telemetry;

  // Determine Digital Twin Operational State
  let twinState: 'NORMAL' | 'WARNING' | 'SENSOR DEGRADED' | 'SELF-HEALING' = 'NORMAL';
  let twinStateClass = 'twin-normal';

  if (virtualSensorStatus === 'ACTIVE' && mpuStatus === 'OFFLINE') {
    twinState = 'SELF-HEALING';
    twinStateClass = 'twin-healing';
  } else if (mpuStatus === 'OFFLINE') {
    twinState = 'SENSOR DEGRADED';
    twinStateClass = 'twin-degraded';
  } else if (prediction === 'ABNORMAL' || motorHealth < 70) {
    twinState = 'WARNING';
    twinStateClass = 'twin-warning';
  }

  // Calculate winding thermal gradient color (25°C to 45°C)
  const tempRatio = Math.min(Math.max((estimatedWindingTemperature - 25) / 20, 0), 1);
  // Interpolate between cyan (#06b6d4) -> emerald (#10b981) -> amber (#f59e0b) -> red (#ef4444)
  let windingColor = '#10b981';
  if (tempRatio > 0.6) {
    windingColor = '#ef4444';
  } else if (tempRatio > 0.3) {
    windingColor = '#f59e0b';
  } else if (tempRatio > 0.1) {
    windingColor = '#06b6d4';
  }

  // Rotation speed animation duration based on current
  const isRotating = motorCurrent > 30;
  const animDuration = isRotating ? Math.max(0.4, 2.5 - (motorCurrent / 500)) : 0;

  return (
    <div className={`digital-twin-panel ${twinStateClass}`}>
      <div className="panel-header">
        <div className="panel-title-group">
          <Layers className="panel-icon text-cyan" size={20} />
          <div>
            <h2 className="panel-title">DIGITAL TWIN ARCHITECTURE</h2>
            <p className="panel-subtitle">Physical Motor ➔ Sensor Bus ➔ ESP32 Edge AI ➔ Software Twin</p>
          </div>
        </div>
        <div className="twin-state-badge">
          <span className="state-label">TWIN STATE:</span>
          <span className={`state-pill ${twinStateClass}`}>{twinState}</span>
        </div>
      </div>

      <div className="digital-twin-canvas-wrap">
        <svg 
          className="twin-schematic-svg" 
          viewBox="0 0 950 340" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Background Grid Accent */}
          <defs>
            <pattern id="twinGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#16233a" strokeWidth="0.75" />
            </pattern>
            <linearGradient id="motorHullGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="windingHeat" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={windingColor} stopOpacity="0.8" />
              <stop offset="100%" stopColor={windingColor} stopOpacity="0.3" />
            </linearGradient>
            <filter id="glowEffect" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          <rect width="950" height="340" fill="url(#twinGrid)" rx="10" />

          {/* ======================================================== */}
          {/* ZONE 1: PHYSICAL DC MOTOR (3V TOY / DRIVE UNIT) */}
          {/* ======================================================== */}
          <g transform="translate(40, 45)">
            {/* Outer Stator Casing */}
            <rect x="0" y="20" width="180" height="190" rx="14" fill="url(#motorHullGrad)" stroke="#334155" strokeWidth="2" />
            
            {/* Stator Label Header */}
            <rect x="0" y="20" width="180" height="28" rx="14" fill="#0b111e" />
            <text x="90" y="38" fill="#94a3b8" fontSize="11" fontWeight="600" textAnchor="middle" letterSpacing="1">
              3V DC MOTOR (PHYSICAL)
            </text>

            {/* Shaft Extension */}
            <rect x="180" y="100" width="30" height="30" fill="#475569" stroke="#64748b" strokeWidth="1.5" />
            
            {/* Magnetic Stator Poles (North / South) */}
            <path d="M 25 65 A 65 65 0 0 1 25 165 L 15 165 L 15 65 Z" fill="#0369a1" stroke="#38bdf8" strokeWidth="1" />
            <text x="20" y="120" fill="#e0f2fe" fontSize="12" fontWeight="bold">N</text>

            <path d="M 155 65 A 65 65 0 0 0 155 165 L 165 165 L 165 65 Z" fill="#991b1b" stroke="#f87171" strokeWidth="1" />
            <text x="160" y="120" fill="#fee2e2" fontSize="12" fontWeight="bold">S</text>

            {/* Rotating Rotor Armature */}
            <g transform="translate(90, 115)">
              <circle r="48" fill="#111827" stroke="#374151" strokeWidth="2" />

              {/* Armature Winding Coils with Thermal Gradient Heatmap */}
              <circle r="40" fill="none" stroke="url(#windingHeat)" strokeWidth="8" strokeDasharray="14 6" />

              {/* Animated Rotating Core cross-section */}
              <g className={isRotating ? 'twin-rotor-rotating' : ''} style={{ animationDuration: `${animDuration}s` }}>
                <line x1="-36" y1="0" x2="36" y2="0" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
                <line x1="0" y1="-36" x2="0" y2="36" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
                <circle cx="-25" cy="0" r="7" fill={windingColor} />
                <circle cx="25" cy="0" r="7" fill={windingColor} />
                <circle cx="0" cy="-25" r="7" fill={windingColor} />
                <circle cx="0" cy="25" r="7" fill={windingColor} />
                <circle cx="0" cy="0" r="9" fill="#e2e8f0" stroke="#0284c7" strokeWidth="2" />
              </g>

              {/* Vibration indicator ripple around motor when vibrating */}
              {vibrationRms > 0.10 && (
                <circle r="56" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 5" className="vibration-wave-anim" />
              )}
            </g>

            {/* Thermal Hotspot Tag */}
            <rect x="25" y="180" width="130" height="20" rx="4" fill="#0f172a" stroke={windingColor} strokeWidth="1" />
            <text x="90" y="194" fill={windingColor} fontSize="10" fontWeight="bold" textAnchor="middle">
              WINDING: ~{estimatedWindingTemperature.toFixed(1)}°C (EST.)
            </text>

            {/* Battery / INA219 power connection note */}
            <text x="90" y="228" fill="#64748b" fontSize="9" textAnchor="middle">
              2-Cell Pack • VIN+ / VIN-
            </text>
          </g>

          {/* ======================================================== */}
          {/* ZONE 2: ACCESSIBLE HARDWARE SENSORS & CONDUITS */}
          {/* ======================================================== */}
          {/* 1. INA219 Current Tap */}
          <g transform="translate(255, 65)">
            <rect x="0" y="0" width="80" height="42" rx="6" fill="#1e293b" stroke="#06b6d4" strokeWidth="1.5" />
            <text x="40" y="18" fill="#38bdf8" fontSize="10" fontWeight="bold" textAnchor="middle">INA219</text>
            <text x="40" y="32" fill="#94a3b8" fontSize="9" textAnchor="middle">{motorCurrent.toFixed(0)} mA</text>
          </g>
          {/* Current Conduit Line */}
          <path d="M 220 115 L 255 86" stroke="#06b6d4" strokeWidth="2" strokeDasharray="3 3" />
          <path d="M 335 86 L 430 140" stroke="#06b6d4" strokeWidth="2" />

          {/* 2. DHT11 Temp/Humidity Sensor */}
          <g transform="translate(255, 135)">
            <rect x="0" y="0" width="80" height="42" rx="6" fill="#1e293b" stroke="#3b82f6" strokeWidth="1.5" />
            <text x="40" y="18" fill="#60a5fa" fontSize="10" fontWeight="bold" textAnchor="middle">DHT11</text>
            <text x="40" y="32" fill="#94a3b8" fontSize="9" textAnchor="middle">{temperature.toFixed(1)}°C</text>
          </g>
          {/* DHT11 Conduit Line */}
          <path d="M 335 156 L 430 156" stroke="#3b82f6" strokeWidth="2" />

          {/* 3. MPU6050 Vibration Sensor */}
          <g transform="translate(255, 205)">
            <rect 
              x="0" 
              y="0" 
              width="80" 
              height="42" 
              rx="6" 
              fill="#1e293b" 
              stroke={mpuStatus === 'OFFLINE' ? '#ef4444' : '#10b981'} 
              strokeWidth={mpuStatus === 'OFFLINE' ? '2' : '1.5'} 
            />
            <text 
              x="40" 
              y="18" 
              fill={mpuStatus === 'OFFLINE' ? '#f87171' : '#34d399'} 
              fontSize="10" 
              fontWeight="bold" 
              textAnchor="middle"
            >
              MPU6050
            </text>
            <text 
              x="40" 
              y="32" 
              fill={mpuStatus === 'OFFLINE' ? '#ef4444' : '#94a3b8'} 
              fontSize="9" 
              fontWeight={mpuStatus === 'OFFLINE' ? 'bold' : 'normal'}
              textAnchor="middle"
            >
              {mpuStatus === 'OFFLINE' ? 'FAIL / 0x68' : `${vibrationRms.toFixed(3)} g`}
            </text>
          </g>
          {/* MPU Vibration Conduit Line */}
          {mpuStatus === 'OFFLINE' ? (
            /* Severed / Disconnected Wire */
            <g>
              <path d="M 335 226 L 375 226" stroke="#ef4444" strokeWidth="2" strokeDasharray="3 3" />
              <line x1="380" y1="220" x2="390" y2="232" stroke="#ef4444" strokeWidth="3" />
              <line x1="390" y1="220" x2="380" y2="232" stroke="#ef4444" strokeWidth="3" />
              <path d="M 395 226 L 430 172" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 4" opacity="0.4" />
            </g>
          ) : (
            <path d="M 335 226 L 430 172" stroke="#10b981" strokeWidth="2" />
          )}

          {/* ======================================================== */}
          {/* ZONE 3: ESP32 EDGE AI MICROCONTROLLER */}
          {/* ======================================================== */}
          <g transform="translate(430, 75)">
            <rect x="0" y="0" width="160" height="175" rx="10" fill="#090f1d" stroke="#38bdf8" strokeWidth="2" />
            
            {/* Header chip */}
            <rect x="0" y="0" width="160" height="28" rx="10" fill="#0f1e36" />
            <text x="80" y="19" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="middle">
              ESP32 EDGE AI
            </text>

            {/* TinyML Decision Tree Box */}
            <rect x="12" y="38" width="136" height="52" rx="6" fill="#131e33" stroke="#2563eb" strokeWidth="1" />
            <text x="80" y="55" fill="#93c5fd" fontSize="10" fontWeight="bold" textAnchor="middle">TinyML Decision Tree</text>
            <text x="80" y="70" fill={prediction === 'NORMAL' ? '#34d399' : (prediction === 'ABNORMAL' ? '#f59e0b' : '#f87171')} fontSize="11" fontWeight="bold" textAnchor="middle">
              {prediction}
            </text>
            <text x="80" y="82" fill="#64748b" fontSize="8" textAnchor="middle">Rules: RMS, Peak, StdDev, Errors</text>

            {/* Virtual Sensor Estimation Engine Box */}
            <rect 
              x="12" 
              y="100" 
              width="136" 
              height="62" 
              rx="6" 
              fill={virtualSensorStatus === 'ACTIVE' ? '#1c1917' : '#0f172a'} 
              stroke={virtualSensorStatus === 'ACTIVE' ? '#f59e0b' : '#334155'} 
              strokeWidth={virtualSensorStatus === 'ACTIVE' ? '1.5' : '1'} 
            />
            <text x="80" y="117" fill="#fbbf24" fontSize="10" fontWeight="bold" textAnchor="middle">
              Virtual Thermal Sensor
            </text>
            <text x="80" y="132" fill={virtualSensorStatus === 'ACTIVE' ? '#38bdf8' : '#64748b'} fontSize="10" fontWeight="bold" textAnchor="middle">
              STATUS: {virtualSensorStatus}
            </text>
            <text x="80" y="146" fill="#94a3b8" fontSize="8" textAnchor="middle">
              Formula: f(Current, Temp, Hum, t)
            </text>
          </g>

          {/* ======================================================== */}
          {/* CONDUITS: ESP32 TO DIGITAL TWIN REPLICA */}
          {/* ======================================================== */}
          <path d="M 590 120 L 680 120" stroke="#38bdf8" strokeWidth="2.5" />
          <polygon points="680,116 690,120 680,124" fill="#38bdf8" />

          {virtualSensorStatus === 'ACTIVE' && (
            /* Self-healing bypass link glowing */
            <g>
              <path d="M 590 148 L 640 148 L 680 160" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 2" />
              <polygon points="680,157 690,160 680,163" fill="#f59e0b" />
            </g>
          )}

          {/* ======================================================== */}
          {/* ZONE 4: SOFTWARE DIGITAL TWIN INSTANCE */}
          {/* ======================================================== */}
          <g transform="translate(690, 45)">
            <rect 
              x="0" 
              y="20" 
              width="220" 
              height="235" 
              rx="12" 
              fill="#0d1527" 
              stroke={twinState === 'SELF-HEALING' ? '#f59e0b' : (twinState === 'WARNING' ? '#f97316' : '#06b6d4')} 
              strokeWidth="2" 
            />
            
            {/* Digital Twin Header */}
            <rect x="0" y="20" width="220" height="30" rx="12" fill="#111c33" />
            <text x="110" y="40" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="middle" letterSpacing="1">
              MOTOR DIGITAL TWIN (REPLICA)
            </text>

            {/* Health & State Metrics inside Twin */}
            <g transform="translate(20, 65)">
              <text x="0" y="14" fill="#64748b" fontSize="10">OPERATIONAL STATE</text>
              <text x="180" y="14" fill={twinStateClass === 'twin-normal' ? '#10b981' : (twinStateClass === 'twin-healing' ? '#f59e0b' : '#ef4444')} fontSize="11" fontWeight="bold" textAnchor="end">
                {twinState}
              </text>

              <line x1="0" y1="24" x2="180" y2="24" stroke="#1e293b" />

              <text x="0" y="42" fill="#64748b" fontSize="10">EST. WINDING TEMP</text>
              <text x="180" y="42" fill={windingColor} fontSize="12" fontWeight="bold" textAnchor="end">
                {estimatedWindingTemperature.toFixed(1)} °C
              </text>

              <line x1="0" y1="52" x2="180" y2="52" stroke="#1e293b" />

              <text x="0" y="70" fill="#64748b" fontSize="10">VIRTUAL SENSOR CONF.</text>
              <text x="180" y="70" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="end">
                {telemetry.virtualSensorConfidence} %
              </text>

              <line x1="0" y1="80" x2="180" y2="80" stroke="#1e293b" />

              <text x="0" y="98" fill="#64748b" fontSize="10">REDUNDANCY STATUS</text>
              <text x="180" y="98" fill={virtualSensorStatus === 'ACTIVE' ? '#f59e0b' : '#10b981'} fontSize="10" fontWeight="bold" textAnchor="end">
                {virtualSensorStatus === 'ACTIVE' ? 'SYNTHETIC TWIN' : 'PHYSICAL SYNC'}
              </text>

              <line x1="0" y1="108" x2="180" y2="108" stroke="#1e293b" />

              <text x="0" y="126" fill="#64748b" fontSize="10">FAULT ISOLATION</text>
              <text x="180" y="126" fill={mpuStatus === 'OFFLINE' ? '#ef4444' : '#10b981'} fontSize="10" fontWeight="bold" textAnchor="end">
                {mpuStatus === 'OFFLINE' ? 'SENSOR ISOLATED' : 'ALL NOMINAL'}
              </text>

              {/* Status Note Banner */}
              <rect x="0" y="145" width="180" height="30" rx="6" fill="#0b101c" stroke="#1e293b" />
              <text x="90" y="164" fill="#94a3b8" fontSize="9" textAnchor="middle">
                {virtualSensorStatus === 'ACTIVE' 
                  ? 'Self-healing maintains monitoring' 
                  : 'Full multi-modal physical acquisition'}
              </text>
            </g>
          </g>

          {/* Bottom Bus Flow Labels */}
          <g transform="translate(100, 310)">
            <text x="0" y="0" fill="#64748b" fontSize="10" fontWeight="600">SENSE</text>
            <path d="M 45 -4 L 140 -4" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
            <text x="160" y="0" fill="#64748b" fontSize="10" fontWeight="600">ACQUIRE</text>
            <path d="M 220 -4 L 320 -4" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
            <text x="340" y="0" fill="#64748b" fontSize="10" fontWeight="600">INFER (TINYML)</text>
            <path d="M 435 -4 L 520 -4" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
            <text x="540" y="0" fill="#64748b" fontSize="10" fontWeight="600">HEAL (FAILOVER)</text>
            <path d="M 645 -4 L 720 -4" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
            <text x="740" y="0" fill="#38bdf8" fontSize="10" fontWeight="700">DIGITAL TWIN</text>
          </g>
        </svg>
      </div>
    </div>
  );
};
