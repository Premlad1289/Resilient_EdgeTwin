import { 
  Play, 
  Square, 
  ChevronRight, 
  ChevronLeft 
} from 'lucide-react';
import { DEMO_STEPS } from '../data/demoSequence';
import type { DemoStepId } from '../types/telemetry';

interface DemoControlsProps {
  currentStepId: DemoStepId;
  onSelectStep: (stepId: DemoStepId) => void;
  isAutoPlaying: boolean;
  onToggleAutoPlay: () => void;
}

export const DemoControls: React.FC<DemoControlsProps> = ({
  currentStepId,
  onSelectStep,
  isAutoPlaying,
  onToggleAutoPlay,
}) => {
  const currentStep = DEMO_STEPS.find(s => s.id === currentStepId) || DEMO_STEPS[0];

  const handleNext = () => {
    const nextId = (currentStepId >= 5 ? 1 : currentStepId + 1) as DemoStepId;
    onSelectStep(nextId);
  };

  const handlePrev = () => {
    const prevId = (currentStepId <= 1 ? 5 : currentStepId - 1) as DemoStepId;
    onSelectStep(prevId);
  };

  return (
    <div className="demo-controls-bar">
      <div className="demo-bar-top">
        <div className="demo-banner">
          <span className="demo-tag-pulse">DEMO MODE ACTIVE</span>
          <span className="demo-banner-title">
            FACULTY DEMONSTRATION VERIFICATION SEQUENCE
          </span>
          <span className="demo-banner-note">
            (Step-by-step verified physical test states from <code>ML Results/Pasted text(3).txt</code>)
          </span>
        </div>

        <div className="demo-playback-controls">
          <button 
            className="btn-demo-nav" 
            onClick={handlePrev}
            title="Previous Stage"
          >
            <ChevronLeft size={16} />
            <span>Prev</span>
          </button>

          <button 
            className={`btn-demo-autoplay ${isAutoPlaying ? 'playing' : ''}`}
            onClick={onToggleAutoPlay}
            title={isAutoPlaying ? "Pause Auto-Cycle" : "Start Auto-Cycle (7s per stage)"}
          >
            {isAutoPlaying ? <Square size={14} /> : <Play size={14} />}
            <span>{isAutoPlaying ? 'Stop Auto-Cycle' : 'Auto-Cycle Demo'}</span>
          </button>

          <button 
            className="btn-demo-nav" 
            onClick={handleNext}
            title="Next Stage"
          >
            <span>Next</span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Step Selector Buttons */}
      <div className="demo-steps-row">
        {DEMO_STEPS.map((step) => {
          const isActive = step.id === currentStepId;
          return (
            <button
              key={step.id}
              className={`demo-step-button ${isActive ? 'active' : ''}`}
              onClick={() => onSelectStep(step.id)}
            >
              <div className="step-btn-top">
                <span className="step-number-badge">STAGE {step.stepNumber}</span>
                <span className="step-badge-tag">{step.badge}</span>
              </div>
              <div className="step-title-label">{step.title}</div>
              <div className="step-expected-state">
                <span>{step.expectedState.prediction}</span> • <span>{step.expectedState.mpuStatus}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Stage Description Card */}
      <div className="active-step-summary-card">
        <div className="step-summary-header">
          <span className="summary-step-id">STAGE {currentStep.stepNumber}: {currentStep.title}</span>
          <span className="summary-step-subtitle">{currentStep.subtitle}</span>
        </div>
        <p className="summary-step-desc">{currentStep.description}</p>
      </div>
    </div>
  );
};
