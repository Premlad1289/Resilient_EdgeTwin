import React from 'react';
import { X, Database, CheckCircle2, ShieldAlert, Cpu, BarChart2, Zap } from 'lucide-react';

interface ModelBenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ModelBenchmarkModal: React.FC<ModelBenchmarkModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content benchmark-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Database className="text-cyan" size={20} />
            <div>
              <h2 className="modal-title">TINYML MODEL BENCHMARK &amp; ARCHITECTURE</h2>
              <p className="modal-subtitle">Comparative Evaluation on EdgeTwin Proof-of-Concept Dataset</p>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Critical Disclaimer Alert */}
          <div className="alert-box alert-info">
            <ShieldAlert size={18} className="text-cyan" />
            <div className="alert-content">
              <span className="alert-heading">TRANSPARENCY NOTE:</span>
              <span className="alert-text">
                The accuracy figures below represent <strong>test accuracy on the synthetic proof-of-concept dataset</strong>.
                They demonstrate algorithmic discrimination capability for demonstration purposes, not certified industrial deployment.
              </span>
            </div>
          </div>

          {/* Model Comparison Table */}
          <div className="benchmark-section">
            <h3 className="section-subheading">Model Comparison (from <code>edgetwin_model_comparison.csv</code>)</h3>
            <div className="table-responsive">
              <table className="benchmark-table">
                <thead>
                  <tr>
                    <th>Model Architecture</th>
                    <th>Test Accuracy</th>
                    <th>Inference on ESP32</th>
                    <th>RAM Footprint</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-selected">
                    <td>
                      <div className="model-name-cell">
                        <strong>Decision Tree (Depth 5)</strong>
                        <span className="badge-deployed">DEPLOYED ON ESP32</span>
                      </div>
                    </td>
                    <td>
                      <span className="accuracy-pill pill-best">99.44%*</span>
                    </td>
                    <td>&lt; 0.8 ms (Branching logic)</td>
                    <td>0 KB heap / ROM only</td>
                    <td><CheckCircle2 size={16} className="text-emerald" /> Selected</td>
                  </tr>
                  <tr>
                    <td>Logistic Regression</td>
                    <td>
                      <span className="accuracy-pill">98.33%*</span>
                    </td>
                    <td>~ 1.2 ms (Matrix float math)</td>
                    <td>0.4 KB</td>
                    <td>Evaluated</td>
                  </tr>
                  <tr>
                    <td>Random Forest (Ensemble)</td>
                    <td>
                      <span className="accuracy-pill">97.78%*</span>
                    </td>
                    <td>~ 14.5 ms (Multi-tree ensemble)</td>
                    <td>4.2 KB</td>
                    <td>Exceeds Microcontroller budget</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <span className="table-footnote">
              * Test accuracy achieved on the synthetic proof-of-concept dataset.
            </span>
          </div>

          {/* Why Decision Tree? */}
          <div className="rationale-grid">
            <div className="rationale-card">
              <Cpu size={16} className="text-cyan" />
              <h4>Zero-Overhead Microcontroller Execution</h4>
              <p>
                Decision trees compile into plain C/C++ <code>if/else</code> statements on the ESP32 CPU. 
                No TensorFlow Lite runtime or heavy linear algebra libraries required.
              </p>
            </div>

            <div className="rationale-card">
              <BarChart2 size={16} className="text-purple" />
              <h4>Full Explainability &amp; Faculty Auditing</h4>
              <p>
                Every diagnostic classification can be directly traced back to human-readable physical metrics 
                (RMS &le; 0.0998 g, Peak &le; 0.2743 g, MPU errors &gt; 20).
              </p>
            </div>

            <div className="rationale-card">
              <Zap size={16} className="text-amber" />
              <h4>Deterministic Latency</h4>
              <p>
                Execution takes fewer than 40 microcontroller clock cycles, allowing deterministic loop cycles 
                while performing concurrent I2C acquisition.
              </p>
            </div>
          </div>

          {/* Training Features */}
          <div className="features-list-box">
            <h4>Training Feature Vectors (8 Accessible Signals):</h4>
            <div className="features-tags">
              <span className="feature-tag">0: current_mA</span>
              <span className="feature-tag">1: temperature_C</span>
              <span className="feature-tag">2: humidity_percent</span>
              <span className="feature-tag">3: accel_magnitude_g</span>
              <span className="feature-tag">4: vibration_rms_g</span>
              <span className="feature-tag">5: vibration_peak_g</span>
              <span className="feature-tag">6: vibration_std_g</span>
              <span className="feature-tag">7: mpu_errors</span>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
