import type { TelemetryData } from '../types/telemetry';

export type ConnectionMode = 'DISCONNECTED' | 'WEB_SERIAL' | 'WEBSOCKET' | 'HTTP_POLL';

export interface ESP32ConnectionStatus {
  mode: ConnectionMode;
  connected: boolean;
  portInfo?: string;
  error?: string;
  bytesReceived: number;
  lastMessageTime?: number;
}

export class ESP32ConnectionService {
  private port: any = null;
  private reader: any = null;
  private ws: WebSocket | null = null;
  private pollTimer: any = null;
  private lineBuffer: string = '';
  private currentBlockLines: string[] = [];
  private onTelemetryCallback: ((data: TelemetryData) => void) | null = null;
  private onStatusChangeCallback: ((status: ESP32ConnectionStatus) => void) | null = null;
  private status: ESP32ConnectionStatus = {
    mode: 'DISCONNECTED',
    connected: false,
    bytesReceived: 0,
  };

  public setOnTelemetry(cb: (data: TelemetryData) => void) {
    this.onTelemetryCallback = cb;
  }

  public setOnStatusChange(cb: (status: ESP32ConnectionStatus) => void) {
    this.onStatusChangeCallback = cb;
    cb(this.status);
  }

  private updateStatus(patch: Partial<ESP32ConnectionStatus>) {
    this.status = { ...this.status, ...patch };
    if (this.onStatusChangeCallback) {
      this.onStatusChangeCallback(this.status);
    }
  }

  // Connect via Web Serial API (USB)
  public async connectSerial(): Promise<boolean> {
    if (!('serial' in navigator)) {
      this.updateStatus({
        error: 'Web Serial API is not supported in this browser. Please use Chrome or Edge.',
      });
      return false;
    }

    try {
      this.disconnect();
      // @ts-ignore
      this.port = await navigator.serial.requestPort();
      await this.port.open({ baudRate: 115200 });

      this.updateStatus({
        mode: 'WEB_SERIAL',
        connected: true,
        portInfo: 'USB Serial @ 115200 Baud',
        error: undefined,
      });

      this.readSerialStream();
      return true;
    } catch (err: any) {
      this.updateStatus({
        connected: false,
        error: err.message || 'Failed to open serial port',
      });
      return false;
    }
  }

  private async readSerialStream() {
    const textDecoder = new TextDecoderStream();
    // @ts-ignore
    const readableStreamClosed = this.port.readable.pipeTo(textDecoder.writable);
    this.reader = textDecoder.readable.getReader();

    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          this.updateStatus({
            bytesReceived: this.status.bytesReceived + value.length,
            lastMessageTime: Date.now(),
          });
          this.handleIncomingRawText(value);
        }
      }
    } catch (error) {
      console.error('Serial read error:', error);
    } finally {
      this.reader.releaseLock();
    }
  }

  // Connect via WebSocket
  public connectWebSocket(url: string = 'ws://192.168.4.1/ws'): boolean {
    this.disconnect();
    try {
      this.ws = new WebSocket(url);
      this.updateStatus({
        mode: 'WEBSOCKET',
        connected: false,
        portInfo: url,
        error: undefined,
      });

      this.ws.onopen = () => {
        this.updateStatus({ connected: true });
      };

      this.ws.onmessage = (event) => {
        this.updateStatus({
          bytesReceived: this.status.bytesReceived + (event.data?.length || 0),
          lastMessageTime: Date.now(),
        });
        this.parseJsonOrText(event.data);
      };

      this.ws.onerror = () => {
        this.updateStatus({ error: 'WebSocket error' });
      };

      this.ws.onclose = () => {
        this.updateStatus({ connected: false });
      };

      return true;
    } catch (e: any) {
      this.updateStatus({ error: e.message });
      return false;
    }
  }

  // Connect via HTTP Polling
  public connectHttpPoll(url: string = 'http://192.168.4.1/api/data', intervalMs: number = 1500) {
    this.disconnect();
    this.updateStatus({
      mode: 'HTTP_POLL',
      connected: true,
      portInfo: `Polling ${url} (${intervalMs}ms)`,
      error: undefined,
    });

    const poll = async () => {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          this.updateStatus({
            connected: true,
            bytesReceived: this.status.bytesReceived + 200,
            lastMessageTime: Date.now(),
          });
          this.processParsedJson(json);
        }
      } catch (err: any) {
        this.updateStatus({ error: `Poll failed: ${err.message}` });
      }
    };

    poll();
    this.pollTimer = setInterval(poll, intervalMs);
  }

  public disconnect() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.reader) {
      this.reader.cancel().catch(() => {});
      this.reader = null;
    }
    if (this.port) {
      this.port.close().catch(() => {});
      this.port = null;
    }
    this.updateStatus({
      mode: 'DISCONNECTED',
      connected: false,
      portInfo: undefined,
    });
  }

  // Handle incoming chunk of raw text from serial
  private handleIncomingRawText(chunk: string) {
    this.lineBuffer += chunk;
    const lines = this.lineBuffer.split(/\r?\n/);
    // Keep unfinished line in buffer
    this.lineBuffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Check if this is a standalone JSON line
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        this.parseJsonOrText(trimmed);
        continue;
      }

      // Handle raw Serial format from EdgeTwin_SelfHealing_VirtualSensor.ino
      if (trimmed.includes('================================================')) {
        if (this.currentBlockLines.length > 0) {
          this.parseSerialLogBlock(this.currentBlockLines);
          this.currentBlockLines = [];
        }
      } else {
        this.currentBlockLines.push(trimmed);
      }
    }
  }

  private parseJsonOrText(text: string) {
    try {
      const parsed = JSON.parse(text);
      this.processParsedJson(parsed);
    } catch {
      // not direct json
    }
  }

  // Parses raw Serial block generated by EdgeTwin_SelfHealing_VirtualSensor.ino
  private parseSerialLogBlock(lines: string[]) {
    let current = 0;
    let extTemp = 25.0;
    let humidity = 60.0;
    let rms = 0.0;
    let peak = 0.0;
    let errors = 0;
    let valid = 100;
    let windingTemp = 26.0;
    let confidence = 90;
    let prediction: 'NORMAL' | 'ABNORMAL' | 'SENSOR_FAILURE' = 'NORMAL';
    let motorHealth = 100;
    let systemHealth = 100;
    let explanation = 'Vibration pattern is within learned normal range.';
    let isFailureBlock = false;
    let isVirtualActive = false;

    let readingExplanation = false;
    const explanationLines: string[] = [];

    for (const line of lines) {
      if (line.includes('MPU6050 SENSOR FAILURE') || line.includes('SENSOR FAILURE')) {
        isFailureBlock = true;
        prediction = 'SENSOR_FAILURE';
      }

      if (readingExplanation) {
        if (line.startsWith('Virtual sensor status:') || line.startsWith('Condition:') || line.startsWith('==')) {
          readingExplanation = false;
        } else {
          explanationLines.push(line.trim());
          continue;
        }
      }

      if (line.startsWith('Explanation:')) {
        readingExplanation = true;
        continue;
      }

      const match = (regex: RegExp) => {
        const m = line.match(regex);
        return m ? m[1] : null;
      };

      const curVal = match(/Motor current\s*:\s*([-\d.]+)\s*mA/i);
      if (curVal) current = parseFloat(curVal);

      const tempVal = match(/External temperature\s*:\s*([-\d.]+)\s*C/i);
      if (tempVal) extTemp = parseFloat(tempVal);

      const humVal = match(/Humidity\s*:\s*([-\d.]+)\s*%/i);
      if (humVal) humidity = parseFloat(humVal);

      const rmsVal = match(/Vibration RMS\s*:\s*([-\d.]+)\s*g/i);
      if (rmsVal) rms = parseFloat(rmsVal);

      const peakVal = match(/Vibration Peak\s*:\s*([-\d.]+)\s*g/i);
      if (peakVal) peak = parseFloat(peakVal);

      const errVal = match(/MPU errors\s*:\s*(\d+)/i);
      if (errVal) errors = parseInt(errVal, 10);

      const valVal = match(/Valid MPU samples\s*:\s*(\d+)/i);
      if (valVal) valid = parseInt(valVal, 10);

      const windVal = match(/(?:Virtual winding temp|Estimated winding temperature)\s*:\s*([-\d.]+)\s*C/i);
      if (windVal) windingTemp = parseFloat(windVal);

      const confVal = match(/(?:Virtual confidence|Virtual sensor confidence)\s*:\s*(\d+)\s*%/i);
      if (confVal) confidence = parseInt(confVal, 10);

      const predVal = match(/AI PREDICTION\s*:\s*([A-Z_]+)/i);
      if (predVal) {
        if (predVal.includes('NORMAL')) prediction = 'NORMAL';
        else if (predVal.includes('ABNORMAL')) prediction = 'ABNORMAL';
        else if (predVal.includes('SENSOR')) prediction = 'SENSOR_FAILURE';
      }

      const mHealthVal = match(/Health score\s*:\s*(\d+)\s*%/i);
      if (mHealthVal) motorHealth = parseInt(mHealthVal, 10);

      const sHealthVal = match(/System health\s*:\s*(\d+)\s*%/i);
      if (sHealthVal) systemHealth = parseInt(sHealthVal, 10);

      if (line.includes('VIRTUAL SENSOR') && line.includes('ACTIVE')) {
        isVirtualActive = true;
      }
    }

    if (explanationLines.length > 0) {
      explanation = explanationLines.join(' ');
    }

    const now = new Date();
    const telemetry: TelemetryData = {
      timestamp: now.getTime(),
      timeStr: now.toTimeString().split(' ')[0],
      motorCurrent: current,
      temperature: extTemp,
      humidity: humidity,
      vibrationRms: rms,
      vibrationPeak: peak,
      mpuErrors: errors,
      validMpuSamples: valid,
      motorHealth: isFailureBlock ? 90 : motorHealth,
      systemHealth: isFailureBlock ? systemHealth : motorHealth,
      sensorHealth: isFailureBlock ? 0 : 100,
      prediction,
      explanation,
      mpuStatus: isFailureBlock ? 'OFFLINE' : (errors > 5 ? 'DEGRADED' : 'ONLINE'),
      ina219Status: 'ONLINE',
      dht11Status: 'ONLINE',
      virtualSensorStatus: isVirtualActive ? 'ACTIVE' : 'STANDBY',
      estimatedWindingTemperature: windingTemp,
      virtualSensorConfidence: confidence,
      condition: isFailureBlock ? 'SAFE - continued operation' : (prediction === 'ABNORMAL' ? 'WARNING' : 'HEALTHY'),
      isVirtual: isVirtualActive,
    };

    if (this.onTelemetryCallback) {
      this.onTelemetryCallback(telemetry);
    }
  }

  // Handle structured JSON
  private processParsedJson(json: any) {
    const now = new Date();
    const telemetry: TelemetryData = {
      timestamp: json.timestamp || now.getTime(),
      timeStr: now.toTimeString().split(' ')[0],
      motorCurrent: Number(json.motorCurrent ?? json.current_mA ?? 0),
      temperature: Number(json.temperature ?? json.temperature_C ?? 25.0),
      humidity: Number(json.humidity ?? json.humidity_percent ?? 60.0),
      vibrationRms: Number(json.vibrationRms ?? json.vibration_rms_g ?? 0),
      vibrationPeak: Number(json.vibrationPeak ?? json.vibration_peak_g ?? 0),
      mpuErrors: Number(json.mpuErrors ?? json.mpu_errors ?? 0),
      validMpuSamples: Number(json.validMpuSamples ?? (json.mpuErrors === 0 ? 100 : 0)),
      motorHealth: Number(json.motorHealth ?? 100),
      systemHealth: Number(json.systemHealth ?? 100),
      sensorHealth: json.mpuStatus === 'OFFLINE' ? 0 : (json.sensorHealth ?? 100),
      prediction: (json.prediction as any) || (json.mpuStatus === 'OFFLINE' ? 'SENSOR_FAILURE' : 'NORMAL'),
      explanation: json.explanation || 'Operating normally.',
      mpuStatus: json.mpuStatus || (json.prediction === 'SENSOR_FAILURE' ? 'OFFLINE' : 'ONLINE'),
      ina219Status: json.ina219Status || 'ONLINE',
      dht11Status: json.dht11Status || 'ONLINE',
      virtualSensorStatus: json.virtualSensorStatus || (json.mpuStatus === 'OFFLINE' ? 'ACTIVE' : 'STANDBY'),
      estimatedWindingTemperature: Number(json.estimatedWindingTemperature ?? 30.0),
      virtualSensorConfidence: Number(json.virtualSensorConfidence ?? 92),
      condition: json.condition || (json.mpuStatus === 'OFFLINE' ? 'SAFE - continued operation' : 'HEALTHY'),
      isVirtual: json.virtualSensorStatus === 'ACTIVE',
    };

    if (this.onTelemetryCallback) {
      this.onTelemetryCallback(telemetry);
    }
  }
}

export const esp32Service = new ESP32ConnectionService();
