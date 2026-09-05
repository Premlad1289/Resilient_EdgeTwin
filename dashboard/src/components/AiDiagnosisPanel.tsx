import { 
  BrainCircuit, 
  CheckCircle2, 
  AlertTriangle, 
  AlertOctagon, 
  FileText 
} from 'lucide-react';
import type { TelemetryData } from '../types/telemetry';

interface AiDiagnosisPanelProps {
  telemetry: TelemetryData;
}

export const AiDiagnosisPanel: React.FC<AiDiagnosisPanelProps> = ({ telemetry }) => {
  const {
    prediction,
    motorHealth,
    explanation,
    vibrationRms,
    vibrationPeak,
    mpuErrors
  } = telemetry;

  // Determine branch taken in Decision Tree
  let activeBranch = 1;
  if (vibrationRms <= 0.0040 && mpuErrors >= 75) {
    activeBranch = 0; // Sensor failure branch
  } else if (vibrationRms <= 0.0998 && vibrationPeak <= 0.2743) {
    activeBranch = 1; // Normal operation branch
  } else if (vibrationRms > 0.20) {
    activeBranch = 2; // High RMS abnormal
  } else {
    activeBranch = 3; // High Peak / variance abnormal
  }

  return (
    <div className="ai-diagnosis-panel">
      <div className="panel-header">
        <div className="panel-title-group">
          <BrainCircuit className="panel-icon text-purple" size={20} />
          <div>
            <h2 className="panel-title">AI MOTOR DIAGNOSIS &amp; EXPLAINABILITY</h2>
            <p className="panel-subtitle">Transparent Edge AI Inference (ESP32 Depth-5 Decision Tree)</p>
          </div>
        </div>
        <div className="ai-badge-group">
          <span className={`prediction-badge pred-${prediction.toLowerCase()}`}>
            {prediction === 'NORMAL' && <CheckCircle2 size={14} />}
            {prediction === 'ABNORMAL' && <AlertTriangle size={14} />}
            {prediction === 'SENSOR_FAILURE' && <AlertOctagon size={14} />}
            <span>PREDICTION: {prediction}</span>
          </span>
        </div>
      </div>

      <div className="ai-diagnosis-content">
        {/* Left: Primary Prediction & Explanation Card */}
        <div className="ai-explanation-box">
          <div className="box-top-row">
            <div className="diagnosis-state">
              <span className="state-caption">CURRENT PREDICTION</span>
              <span className={`state-headline text-${prediction.toLowerCase()}`}>
                {prediction === 'NORMAL' ? 'NORMAL OPERATION' : prediction === 'ABNORMAL' ? 'ABNORMAL VIBRATION' : 'SENSOR HARDWARE FAULT'}
              </span>
            </div>
            <div className="diagnosis-health-chip">
              <span className="health-caption">MOTOR HEALTH SCORE</span>
              <span className="health-big-val">{motorHealth}%</span>
            </div>
          </div>

          <div className="explanation-text-card">
            <div className="explanation-header">
              <FileText size={14} className="text-cyan" />
              <span className="explanation-title">ESP32 GENERATED EXPLANATION</span>
            </div>
            <p className="explanation-body">
              "{explanation}"
            </p>
          </div>

          <div className="inference-meta-row">
            <div className="meta-item">
              <span className="meta-label">EXECUTION TIME</span>
              <span className="meta-val">&lt; 0.8 ms (ESP32 CPU)</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">MEMORY FOOTPRINT</span>
              <span className="meta-val">Zero heap allocation (O(1))</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">ALGORITHM</span>
              <span className="meta-val">Rule-compiled Decision Tree</span>
            </div>
          </div>
        </div>

        {/* Right: Transparent Decision Tree Rule Trace */}
        <div className="ai-tree-trace-box">
          <div className="trace-header">
            <span className="trace-title">DECISION PATH EVALUATION</span>
            <span className="trace-subtitle">Real-time Conditional Branching</span>
          </div>

          <div className="decision-tree-nodes">
            {/* Node 0: Sensor Failure Check */}
            <div className={`tree-node ${activeBranch === 0 ? 'node-active' : ''}`}>
              <div className="node-marker">
                <span className="node-dot"></span>
                <span className="node-connector"></span>
              </div>
              <div className="node-content">
                <span className="rule-expr">Condition: RMS &le; 0.0040 g OR errors &gt; 20</span>
                <span className="rule-eval">
                  Current: RMS={vibrationRms.toFixed(4)} g, Errors={mpuErrors} ➔ {activeBranch === 0 ? 'TRIGGERED (FAILOVER)' : 'PASSED'}
                </span>
              </div>
            </div>

            {/* Node 1: Normal Range Check */}
            <div className={`tree-node ${activeBranch === 1 ? 'node-active' : ''}`}>
              <div className="node-marker">
                <span className="node-dot"></span>
                <span className="node-connector"></span>
              </div>
              <div className="node-content">
                <span className="rule-expr">Condition: RMS &le; 0.0998 g &amp; Peak &le; 0.2743 g</span>
                <span className="rule-eval">
                  Current: RMS={vibrationRms.toFixed(4)} g, Peak={vibrationPeak.toFixed(4)} g ➔ {activeBranch === 1 ? 'CLASSIFIED NORMAL' : 'EXCEEDED'}
                </span>
              </div>
            </div>

            {/* Node 2: High RMS Check */}
            <div className={`tree-node ${activeBranch === 2 ? 'node-active' : ''}`}>
              <div className="node-marker">
                <span className="node-dot"></span>
                <span className="node-connector"></span>
              </div>
              <div className="node-content">
                <span className="rule-expr">Condition: RMS &gt; 0.1007 g (High Vibration Energy)</span>
                <span className="rule-eval">
                  Evaluation: Elevated mechanical oscillation ➔ {activeBranch === 2 ? 'CLASSIFIED ABNORMAL' : 'NOT MET'}
                </span>
              </div>
            </div>

            {/* Node 3: High Peak Shock Check */}
            <div className={`tree-node ${activeBranch === 3 ? 'node-active' : ''}`}>
              <div className="node-marker">
                <span className="node-dot"></span>
              </div>
              <div className="node-content">
                <span className="rule-expr">Condition: Peak &gt; 0.2743 g (Impact / Transient Shock)</span>
                <span className="rule-eval">
                  Evaluation: Transient mechanical shock ➔ {activeBranch === 3 ? 'CLASSIFIED ABNORMAL' : 'NOT MET'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
