export type EdgeTwinPrediction = 'NORMAL' | 'ABNORMAL' | 'SENSOR_FAILURE';
export type SensorStatus = 'ONLINE' | 'DEGRADED' | 'OFFLINE' | 'RECOVERED';
export type VirtualSensorState = 'STANDBY' | 'ACTIVE';

export interface TelemetryData {
  timestamp: number;
  timeStr: string;
  motorCurrent: number; // mA
  temperature: number; // °C external
  humidity: number; // %
  vibrationRms: number; // g
  vibrationPeak: number; // g
  mpuErrors: number;
  validMpuSamples: number;
  motorHealth: number; // 0 - 100%
  systemHealth: number; // 0 - 100%
  sensorHealth: number; // 0 - 100%
  prediction: EdgeTwinPrediction;
  explanation: string;
  mpuStatus: SensorStatus;
  ina219Status: 'ONLINE' | 'OFFLINE';
  dht11Status: 'ONLINE' | 'OFFLINE';
  virtualSensorStatus: VirtualSensorState;
  estimatedWindingTemperature: number; // °C
  virtualSensorConfidence: number; // %
  condition: string;
  isVirtual: boolean;
}

export interface SelfHealingEvent {
  id: string;
  timeStr: string;
  type: 'INFO' | 'WARNING' | 'FAILURE' | 'FAILOVER' | 'RECOVERY';
  title: string;
  description: string;
  details?: string;
}

export type DemoStepId = 1 | 2 | 3 | 4 | 5;

export interface DemoStep {
  id: DemoStepId;
  stepNumber: number;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  expectedState: {
    prediction: EdgeTwinPrediction;
    motorHealth: string;
    sensorHealth: string;
    mpuStatus: SensorStatus;
    virtualSensor: VirtualSensorState;
  };
}
