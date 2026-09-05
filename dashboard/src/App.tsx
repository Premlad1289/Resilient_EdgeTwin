import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { TopStatusCards } from './components/TopStatusCards';
import { LiveSensorCards } from './components/LiveSensorCards';
import { DigitalTwinView } from './components/DigitalTwinView';
import { AiDiagnosisPanel } from './components/AiDiagnosisPanel';
import { SelfHealingPanel } from './components/SelfHealingPanel';
import { LiveCharts } from './components/LiveCharts';
import { DemoControls } from './components/DemoControls';
import { ModelBenchmarkModal } from './components/ModelBenchmarkModal';
import { ConnectionModal } from './components/ConnectionModal';
import './App.css';

import type { 
  TelemetryData, 
  SelfHealingEvent, 
  DemoStepId 
} from './types/telemetry';
import { 
  generateStepTelemetry, 
  generateInitialHistory, 
  INITIAL_EVENTS, 
  DEMO_STEPS,
  formatTime 
} from './data/demoSequence';
import { esp32Service } from './services/esp32Connection';
import type { ESP32ConnectionStatus } from './services/esp32Connection';

export const App: React.FC = () => {
  // State
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [demoStepId, setDemoStepId] = useState<DemoStepId>(1);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Modals
  const [isConnectModalOpen, setIsConnectModalOpen] = useState<boolean>(false);
  const [isBenchmarkModalOpen, setIsBenchmarkModalOpen] = useState<boolean>(false);

  // Connection
  const [connStatus, setConnStatus] = useState<ESP32ConnectionStatus>({
    mode: 'DISCONNECTED',
    connected: false,
    bytesReceived: 0,
  });

  // Telemetry & History
  const [history, setHistory] = useState<TelemetryData[]>(() => generateInitialHistory(30));
  const [telemetry, setTelemetry] = useState<TelemetryData>(() => history[history.length - 1] || generateStepTelemetry(1));
  const [events, setEvents] = useState<SelfHealingEvent[]>(INITIAL_EVENTS);

  const prevMpuStatusRef = useRef<string>(telemetry.mpuStatus);

  // Subscribe to ESP32 service status
  useEffect(() => {
    esp32Service.setOnStatusChange((status) => {
      setConnStatus(status);
      if (status.connected) {
        setIsDemoMode(false);
      }
    });

    esp32Service.setOnTelemetry((liveData) => {
      if (isPaused) return;

      setTelemetry(liveData);
      setHistory(prev => [...prev.slice(-120), liveData]);

      // Check for state transitions to log real hardware events
      const prevStatus = prevMpuStatusRef.current;
      const curStatus = liveData.mpuStatus;
      prevMpuStatusRef.current = curStatus;

      if (prevStatus !== 'OFFLINE' && curStatus === 'OFFLINE') {
        const ev: SelfHealingEvent = {
          id: `ev-${Date.now()}`,
          timeStr: liveData.timeStr,
          type: 'FAILOVER',
          title: 'MPU6050 Disconnected ➔ Virtual Sensor Active',
          description: 'Hardware communication timeout on I2C (0x68). Edge AI initiated autonomous soft-sensing.',
          details: `Valid samples: ${liveData.validMpuSamples}, Errors: ${liveData.mpuErrors}. Estimated winding: ${liveData.estimatedWindingTemperature}°C.`,
        };
        setEvents(e => [ev, ...e]);
      } else if (prevStatus === 'OFFLINE' && (curStatus === 'ONLINE' || curStatus === 'RECOVERED')) {
        const ev: SelfHealingEvent = {
          id: `ev-${Date.now()}`,
          timeStr: liveData.timeStr,
          type: 'RECOVERY',
          title: 'MPU6050 Restored ➔ Real Sensor Resumed',
          description: 'Hardware communication re-established. Real vibration measurement resumed.',
          details: 'Virtual sensor gracefully transitioned back to STANDBY / CROSS-CHECK.',
        };
        setEvents(e => [ev, ...e]);
      }
    });

    return () => {
      esp32Service.disconnect();
    };
  }, [isPaused]);

  // Demo Mode Real-time Stream Generator (updates every 1.5s with micro-fluctuations)
  useEffect(() => {
    if (!isDemoMode || isPaused) return;

    const interval = setInterval(() => {
      const newPoint = generateStepTelemetry(demoStepId, new Date(), 0);
      setTelemetry(newPoint);
      setHistory(prev => [...prev.slice(-120), newPoint]);
    }, 1500);

    return () => clearInterval(interval);
  }, [isDemoMode, demoStepId, isPaused]);

  // Auto-Cycle Demo Timer
  useEffect(() => {
    if (!isAutoPlaying || !isDemoMode) return;

    const cycleTimer = setInterval(() => {
      setDemoStepId(prevId => {
        const nextId = (prevId >= 5 ? 1 : prevId + 1) as DemoStepId;
        handleSelectDemoStep(nextId);
        return nextId;
      });
    }, 8000);

    return () => clearInterval(cycleTimer);
  }, [isAutoPlaying, isDemoMode]);

  // Step Change Handler with Event Timeline Logging
  const handleSelectDemoStep = useCallback((stepId: DemoStepId) => {
    setDemoStepId(stepId);
    const stepData = DEMO_STEPS.find(s => s.id === stepId);
    const nowStr = formatTime(new Date());

    let evType: SelfHealingEvent['type'] = 'INFO';
    let title = `Stage ${stepId}: ${stepData?.title}`;
    let desc = stepData?.description || '';

    if (stepId === 2) {
      evType = 'WARNING';
      title = 'Abnormal Vibration Anomaly Detected';
      desc = 'Vibration RMS exceeded 0.20 g. TinyML classified ABNORMAL condition.';
    } else if (stepId === 3) {
      evType = 'FAILURE';
      title = 'MPU6050 Disconnected / Sensor Failure';
      desc = 'Valid MPU samples dropped to 0, 100 errors. I2C line broken.';
    } else if (stepId === 4) {
      evType = 'FAILOVER';
      title = 'Self-Healing Activated: Virtual Sensor Online';
      desc = 'Autonomous handover complete. Motor winding temperature estimated from current + thermal model.';
    } else if (stepId === 5) {
      evType = 'RECOVERY';
      title = 'MPU6050 Restored — Real Sensor Resumed';
      desc = 'Sensor communication healthy for 3 consecutive windows. Virtual sensor returned to standby.';
    }

    const newEvent: SelfHealingEvent = {
      id: `ev-${Date.now()}`,
      timeStr: nowStr,
      type: evType,
      title,
      description: desc,
    };

    setEvents(prev => [newEvent, ...prev]);

    // Immediately trigger a point for responsiveness
    const newPoint = generateStepTelemetry(stepId, new Date(), 0);
    setTelemetry(newPoint);
    setHistory(prev => [...prev.slice(-120), newPoint]);
  }, []);

  // Mode toggle
  const handleToggleDemoMode = () => {
    const nextMode = !isDemoMode;
    setIsDemoMode(nextMode);
    if (!nextMode && !connStatus.connected) {
      setIsConnectModalOpen(true);
    }
  };

  const handleResetData = () => {
    setHistory(generateInitialHistory(30));
    setEvents(INITIAL_EVENTS);
    setDemoStepId(1);
    setTelemetry(generateStepTelemetry(1));
  };

  return (
    <div className="edgetwin-app">
      {/* 1. Header Bar */}
      <Header
        isDemoMode={isDemoMode}
        onToggleDemoMode={handleToggleDemoMode}
        connectionStatus={connStatus}
        onOpenConnectModal={() => setIsConnectModalOpen(true)}
        onOpenBenchmarkModal={() => setIsBenchmarkModalOpen(true)}
        onResetData={handleResetData}
        isPaused={isPaused}
        onTogglePause={() => setIsPaused(!isPaused)}
      />

      <main className="edgetwin-main-content">
        {/* Demo Mode Presentation Bar (visible when DEMO is active) */}
        {isDemoMode && (
          <DemoControls
            currentStepId={demoStepId}
            onSelectStep={handleSelectDemoStep}
            isAutoPlaying={isAutoPlaying}
            onToggleAutoPlay={() => setIsAutoPlaying(!isAutoPlaying)}
          />
        )}

        {/* 2. Top Status Cards (Motor Health, System Health, Sensor Health, AI Status) */}
        <TopStatusCards telemetry={telemetry} />

        {/* 3. Live Metric Cards (Current, Ext Temp, Humidity, RMS, Peak, Errors, Est Winding) */}
        <LiveSensorCards telemetry={telemetry} />

        {/* 4. Digital Twin Interactive Schematic */}
        <DigitalTwinView telemetry={telemetry} />

        {/* 5. AI Diagnosis & Explainability (Depth-5 Decision Tree Rule Path) */}
        <AiDiagnosisPanel telemetry={telemetry} />

        {/* 6. Self-Healing Status & Sensor Redundancy Matrix & Event Log */}
        <SelfHealingPanel telemetry={telemetry} events={events} />

        {/* 7. Live Synchronized Interactive Charts */}
        <LiveCharts history={history} isPaused={isPaused} />
      </main>

      {/* Footer */}
      <footer className="edgetwin-footer">
        <div className="footer-left">
          <span>RESILIENT EDGETWIN • Engineering Faculty Demonstration Prototype</span>
          <span className="footer-divider">|</span>
          <span>Proof-of-Concept Motor Health Monitoring</span>
        </div>
        <div className="footer-right">
          <span>ESP32 (GPIO21/22 I2C • GPIO13 DHT) • INA219 • DHT11 • MPU6050</span>
        </div>
      </footer>

      {/* Modals */}
      <ModelBenchmarkModal
        isOpen={isBenchmarkModalOpen}
        onClose={() => setIsBenchmarkModalOpen(false)}
      />

      <ConnectionModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        status={connStatus}
        onConnectedToLive={() => {
          setIsDemoMode(false);
          setIsConnectModalOpen(false);
        }}
      />
    </div>
  );
};

export default App;
