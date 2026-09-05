import type { TelemetryData, DemoStep, SelfHealingEvent, DemoStepId } from '../types/telemetry';
export type { DemoStepId };

export const DEMO_STEPS: DemoStep[] = [
  {
    id: 1,
    stepNumber: 1,
    badge: 'STAGE 1: BASELINE',
    title: 'Normal Motor Operation',
    subtitle: 'Healthy Motor & All Physical Sensors Online',
    description: 'Motor operating smoothly at rated load. TinyML classifier evaluates RMS vibration within learned normal threshold (<0.0998 g). Virtual sensor on standby.',
    expectedState: {
      prediction: 'NORMAL',
      motorHealth: '96 - 100%',
      sensorHealth: '100%',
      mpuStatus: 'ONLINE',
      virtualSensor: 'STANDBY',
    },
  },
  {
    id: 2,
    stepNumber: 2,
    badge: 'STAGE 2: FAULT INDUCTION',
    title: 'Abnormal Vibration Anomaly',
    subtitle: 'Mechanical Disturbance & Warning Classification',
    description: 'Mechanical vibration or shaft imbalance manually introduced. RMS jumps above 0.20 g and Peak reaches ~0.95 g. TinyML decision tree triggers ABNORMAL status with automated explanation.',
    expectedState: {
      prediction: 'ABNORMAL',
      motorHealth: '35 - 52% (WARNING)',
      sensorHealth: '100%',
      mpuStatus: 'ONLINE',
      virtualSensor: 'STANDBY',
    },
  },
  {
    id: 3,
    stepNumber: 3,
    badge: 'STAGE 3: HARDWARE FAULT',
    title: 'MPU6050 Sensor Disconnection',
    subtitle: 'Physical Sensor Failure Detected on I2C Bus',
    description: 'MPU6050 vibration sensor physically uncoupled. ESP32 detects communication failure on I2C (valid samples drop from 24 to 0, errors reach 100). Sensor failure classified.',
    expectedState: {
      prediction: 'SENSOR_FAILURE',
      motorHealth: 'Decoupled from sensor state',
      sensorHealth: '0% (Vibration Sensor Offline)',
      mpuStatus: 'OFFLINE',
      virtualSensor: 'STANDBY',
    },
  },
  {
    id: 4,
    stepNumber: 4,
    badge: 'STAGE 4: SELF-HEALING',
    title: 'Virtual Sensor Failover Activated',
    subtitle: 'Resilient EdgeTwin Autonomous Continuity',
    description: 'Autonomous failover kicks in within 1 second. System switches to Virtual Sensor mode, continuously estimating motor winding temperature from current, external temp, humidity, and runtime history.',
    expectedState: {
      prediction: 'SENSOR_FAILURE',
      motorHealth: 'Safe (Monitored)',
      sensorHealth: 'Redundant Virtual Active',
      mpuStatus: 'OFFLINE',
      virtualSensor: 'ACTIVE',
    },
  },
  {
    id: 5,
    stepNumber: 5,
    badge: 'STAGE 5: RECOVERY',
    title: 'Sensor Reconnected & Real Mode Resumed',
    subtitle: 'Self-Healing Loop Closes Seamlessly',
    description: 'MPU6050 reconnected. ESP32 verifies 3 consecutive healthy acquisition windows (>80 valid samples, 0 errors). Real vibration sensor resumes active monitoring, virtual sensor returns to standby.',
    expectedState: {
      prediction: 'NORMAL',
      motorHealth: '100% (HEALTHY)',
      sensorHealth: '100% (ALL ONLINE)',
      mpuStatus: 'RECOVERED',
      virtualSensor: 'STANDBY',
    },
  },
];

// Helper to generate a timestamp string hh:mm:ss
export function formatTime(d: Date): string {
  return d.toTimeString().split(' ')[0];
}

// Build initial telemetry point based on step
export function generateStepTelemetry(stepId: number, baseDate: Date = new Date(), offsetSec: number = 0): TelemetryData {
  const d = new Date(baseDate.getTime() + offsetSec * 1000);
  const timeStr = formatTime(d);
  const timestamp = d.getTime();

  // Jitter generator for natural variations
  const jitter = (val: number, spread: number) => Number((val + (Math.random() - 0.5) * spread).toFixed(2));

  switch (stepId) {
    case 1: {
      // Normal healthy motor - from verified Pasted text(3).txt lines 1-154
      const current = jitter(527.1, 40);
      const temp = jitter(25.1, 0.4);
      const hum = jitter(74.8, 0.6);
      const rms = Number((0.0248 + Math.random() * 0.015).toFixed(4));
      const peak = Number((0.0791 + Math.random() * 0.04).toFixed(4));
      const estWinding = Number((26.3 + (current > 500 ? 4.5 : 1.2) + Math.random() * 0.5).toFixed(2));
      return {
        timestamp,
        timeStr,
        motorCurrent: current,
        temperature: temp,
        humidity: hum,
        vibrationRms: rms,
        vibrationPeak: peak,
        mpuErrors: 0,
        validMpuSamples: 100,
        motorHealth: 100,
        systemHealth: 100,
        sensorHealth: 100,
        prediction: 'NORMAL',
        explanation: 'Vibration pattern is within learned normal range.',
        mpuStatus: 'ONLINE',
        ina219Status: 'ONLINE',
        dht11Status: 'ONLINE',
        virtualSensorStatus: 'STANDBY',
        estimatedWindingTemperature: estWinding,
        virtualSensorConfidence: 92,
        condition: 'HEALTHY',
        isVirtual: false,
      };
    }
    case 2: {
      // Abnormal vibration - from verified Pasted text(3).txt lines 159-290
      const current = jitter(419.1, 60);
      const temp = jitter(25.1, 0.3);
      const hum = jitter(74.8, 0.5);
      const rms = Number((0.228 + Math.random() * 0.035).toFixed(4));
      const peak = Number((0.9456 + Math.random() * 0.05).toFixed(4));
      const errors = Math.floor(Math.random() * 12) + 4;
      const estWinding = Number((29.3 + Math.random() * 0.8).toFixed(2));
      return {
        timestamp,
        timeStr,
        motorCurrent: current,
        temperature: temp,
        humidity: hum,
        vibrationRms: rms,
        vibrationPeak: peak,
        mpuErrors: errors,
        validMpuSamples: 100 - errors,
        motorHealth: 35,
        systemHealth: 70,
        sensorHealth: 90,
        prediction: 'ABNORMAL',
        explanation: rms > 0.20 ? 'High vibration RMS detected.' : 'High vibration peak detected.',
        mpuStatus: 'ONLINE',
        ina219Status: 'ONLINE',
        dht11Status: 'ONLINE',
        virtualSensorStatus: 'STANDBY',
        estimatedWindingTemperature: estWinding,
        virtualSensorConfidence: 92,
        condition: 'WARNING - high vibration',
        isVirtual: false,
      };
    }
    case 3: {
      // Disconnection / failure detected - from verified Pasted text(3).txt line 577
      const current = jitter(480.0, 30);
      const temp = jitter(25.0, 0.2);
      const hum = jitter(75.0, 0.4);
      return {
        timestamp,
        timeStr,
        motorCurrent: current,
        temperature: temp,
        humidity: hum,
        vibrationRms: 0.0000,
        vibrationPeak: 0.0000,
        mpuErrors: 100,
        validMpuSamples: 0,
        motorHealth: 90, // Motor is healthy; only sensor is broken!
        systemHealth: 65, // System degraded
        sensorHealth: 0, // MPU failed
        prediction: 'SENSOR_FAILURE',
        explanation: 'MPU6050 sensor disconnected or communication timed out on I2C bus.',
        mpuStatus: 'OFFLINE',
        ina219Status: 'ONLINE',
        dht11Status: 'ONLINE',
        virtualSensorStatus: 'STANDBY',
        estimatedWindingTemperature: 28.5,
        virtualSensorConfidence: 85,
        condition: 'SENSOR DEGRADED - MPU OFFLINE',
        isVirtual: false,
      };
    }
    case 4: {
      // Self healing ACTIVE - from verified Pasted text(3).txt lines 700-865
      const current = jitter(510.5, 40);
      const temp = jitter(25.1, 0.3);
      const hum = jitter(74.8, 0.5);
      const estWinding = Number((30.8 + Math.random() * 0.9).toFixed(2));
      return {
        timestamp,
        timeStr,
        motorCurrent: current,
        temperature: temp,
        humidity: hum,
        vibrationRms: 0.0000, // No real vibration data available
        vibrationPeak: 0.0000,
        mpuErrors: 100,
        validMpuSamples: 0,
        motorHealth: 90,
        systemHealth: 90,
        sensorHealth: 50, // Real sensor offline, but virtual sensor compensating
        prediction: 'SENSOR_FAILURE',
        explanation: 'MPU data unavailable. Motor monitoring continues using current + external temperature + humidity + operating history.',
        mpuStatus: 'OFFLINE',
        ina219Status: 'ONLINE',
        dht11Status: 'ONLINE',
        virtualSensorStatus: 'ACTIVE',
        estimatedWindingTemperature: estWinding,
        virtualSensorConfidence: 92,
        condition: 'SAFE - continued operation',
        isVirtual: true,
      };
    }
    case 5: {
      // Recovery phase
      const current = jitter(520.0, 30);
      const temp = jitter(25.1, 0.2);
      const hum = jitter(74.7, 0.4);
      const rms = Number((0.0210 + Math.random() * 0.01).toFixed(4));
      const peak = Number((0.0650 + Math.random() * 0.02).toFixed(4));
      const estWinding = Number((27.4 + Math.random() * 0.4).toFixed(2));
      return {
        timestamp,
        timeStr,
        motorCurrent: current,
        temperature: temp,
        humidity: hum,
        vibrationRms: rms,
        vibrationPeak: peak,
        mpuErrors: 0,
        validMpuSamples: 100,
        motorHealth: 100,
        systemHealth: 100,
        sensorHealth: 100,
        prediction: 'NORMAL',
        explanation: 'Vibration pattern is within learned normal range.',
        mpuStatus: 'RECOVERED',
        ina219Status: 'ONLINE',
        dht11Status: 'ONLINE',
        virtualSensorStatus: 'STANDBY',
        estimatedWindingTemperature: estWinding,
        virtualSensorConfidence: 92,
        condition: 'HEALTHY - sensor recovered',
        isVirtual: false,
      };
    }
    default:
      return generateStepTelemetry(1, baseDate, offsetSec);
  }
}

// Generate realistic initial timeline history so the charts have rich data at startup
export function generateInitialHistory(points: number = 30): TelemetryData[] {
  const history: TelemetryData[] = [];
  const now = new Date();
  for (let i = points - 1; i >= 0; i--) {
    // 30 points ago, mostly normal
    const offsetSec = -i * 2;
    history.push(generateStepTelemetry(1, now, offsetSec));
  }
  return history;
}

// Initial demonstration timeline events
export const INITIAL_EVENTS: SelfHealingEvent[] = [
  {
    id: 'ev-1',
    timeStr: '01:15:10',
    type: 'INFO',
    title: 'System Initialized',
    description: 'INA219, DHT11, and MPU6050 hardware sensors online. Decision Tree TinyML active.',
    details: 'I2C bus clock 100 kHz. All hardware responding at 0x68 and 0x40.',
  },
  {
    id: 'ev-2',
    timeStr: '01:15:12',
    type: 'INFO',
    title: 'Baseline Normal Operation',
    description: 'Motor running at steady current (~520 mA). RMS vibration 0.0248 g within learned bounds.',
    details: 'Virtual sensor initialized in STANDBY cross-check mode.',
  },
];
