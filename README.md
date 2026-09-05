# RESILIENT EDGETWIN
### A Self-Healing Virtual Sensor and Explainable TinyML System for Motor Health Monitoring

[![Vite Build](https://img.shields.io/badge/Vite-Ready-success.svg)](#)
[![TinyML](https://img.shields.io/badge/TinyML-Decision%20Tree%20(99.44%25*)-blue.svg)](#)
[![Hardware](https://img.shields.io/badge/Hardware-ESP32%20%7C%20INA219%20%7C%20DHT11%20%7C%20MPU6050-orange.svg)](#)

---

## 1. Project Objective

**RESILIENT EDGETWIN** is an engineering faculty-demonstration prototype monitoring a 3 V DC motor using Edge AI and autonomous soft-sensing. The central demonstration story communicates:

$$\text{SENSE} \longrightarrow \text{ANALYZE} \longrightarrow \text{PREDICT} \longrightarrow \text{EXPLAIN} \longrightarrow \text{DETECT SENSOR FAILURE} \longrightarrow \text{SELF-HEAL} \longrightarrow \text{CONTINUE MONITORING}$$

When the primary mechanical vibration sensor (MPU6050) fails or disconnects, the ESP32 autonomously initiates a **Self-Healing Virtual Sensor Handover** to estimate the physically inaccessible **Motor Winding Temperature** using residual signals (current, ambient temperature, humidity, and operating runtime history).

---

## 2. Key Highlights

- **Decoupled Health Architecture**: Decouples **Motor Health** from **Sensor Health** (a failed sensor does *not* mean the motor has failed).
- **Explainable TinyML**: A depth-5 Decision Tree executing in $<0.8\text{ ms}$ on the ESP32 with zero heap overhead, generating human-readable diagnostic explanations.
- **Realistic Digital Twin Schematic**: Animated cross-sectional motor SVG with real-time winding thermal heatmap, rotational speed dynamics, and dynamic signal bus.
- **6 Interactive Live Charts**: Motor Current, Vibration RMS, Vibration Peak, External Temperature, Estimated Winding Temperature, and Motor/System Health with 30s / 1m / 5m filters.
- **Dual Demonstration Modes**:
  - **DEMO MODE**: 5-stage controlled faculty presentation playing back verified physical test data from `ML Results/Pasted text(3).txt`.
  - **LIVE MODE**: Real-time streaming from physical ESP32 via **USB Web Serial** (no local bridge needed) or **Local Wi-Fi / WebSocket**.

---

## 3. Verified Hardware Pinout

| Sensor / Component | ESP32 Pin | Notes |
|---|---|---|
| **INA219 (Current)** | SDA = GPIO21, SCL = GPIO22 | Address `0x40`, 3.3 V |
| **MPU6050 (Vibration)** | SDA = GPIO21, SCL = GPIO22 | Address `0x68`, 3.3 V |
| **DHT11 (Temp & Humidity)** | DATA = GPIO13 | 3.3 V with pull-up |
| **DC Motor Power** | External 2-cell Battery Pack | Battery(+) ➔ INA219 VIN+ ➔ VIN- ➔ Motor(+) |
| **Ground Reference** | Common Ground | Battery(-) connected to ESP32 / INA219 GND |

> [!CAUTION]
> - DO NOT connect the motor to ESP32 3.3 V.
> - DO NOT connect battery positive to ESP32 3.3 V.
> - DO NOT use ESP32 VN/VP pins as power pins.

---

## 4. How to Run the Dashboard

### Prerequisites
- Node.js (v18+)
- Chrome or Edge browser (for Web Serial API support)

### Quick Start
```bash
# 1. Navigate to the dashboard directory
cd dashboard

# 2. Install dependencies (if not already installed)
npm install

# 3. Start development server
npm run dev

# 4. Open in browser
# http://127.0.0.1:5173/
```

To create an optimized production build:
```bash
npm run build
npm run preview
```

---

## 5. Connecting the ESP32 (LIVE MODE)

The dashboard supports two connection pathways:

### Option A: USB Web Serial (Recommended — Zero Setup)
1. Flash the ESP32 using either the original sketch [`ML Results/EdgeTwin_SelfHealing_VirtualSensor.ino`](file:///c:/Users/Prem/Desktop/college/3rd%20Year/SEM%201/AIOT/CP/ML%20Results/EdgeTwin_SelfHealing_VirtualSensor.ino) or the companion sketch [`firmware/EdgeTwin_SelfHealing_WiFi_JSON/EdgeTwin_SelfHealing_WiFi_JSON.ino`](file:///c:/Users/Prem/Desktop/college/3rd%20Year/SEM%201/AIOT/CP/firmware/EdgeTwin_SelfHealing_WiFi_JSON/EdgeTwin_SelfHealing_WiFi_JSON.ino).
2. Connect the ESP32 to your computer via USB.
3. Open the dashboard at `http://127.0.0.1:5173/`.
4. Click **Connect ESP32** in the header and choose **Select USB COM Port** (115200 Baud).
5. The dashboard's dual-mode stream parser automatically processes both structured JSON and raw Serial logs.

### Option B: Local Wi-Fi API
1. Flash [`firmware/EdgeTwin_SelfHealing_WiFi_JSON/EdgeTwin_SelfHealing_WiFi_JSON.ino`](file:///c:/Users/Prem/Desktop/college/3rd%20Year/SEM%201/AIOT/CP/firmware/EdgeTwin_SelfHealing_WiFi_JSON/EdgeTwin_SelfHealing_WiFi_JSON.ino).
2. Connect your laptop to the Wi-Fi AP: `EdgeTwin_ESP32` (password: `edgetwin123`).
3. In the dashboard's Connect modal, enter: `http://192.168.4.1/api/data`.

---

## 6. Faculty Demonstration Sequence (DEMO MODE)

Click through the 5 stages in the top presentation bar or enable **Auto-Cycle Demo**:

1. **Stage 1: Baseline Normal Operation**
   - Motor running steadily (current ~520 mA, RMS ~0.025 g).
   - AI prediction: `NORMAL`. Motor health: `100%`.
   - Real sensor active; Virtual sensor on `STANDBY`.
2. **Stage 2: Abnormal Vibration Anomaly**
   - Introduce mechanical disturbance / shaft imbalance.
   - RMS jumps to $>0.20\text{ g}$, Peak reaches $\sim 0.95\text{ g}$.
   - AI prediction: `ABNORMAL`. Motor health drops to $\sim 35\text{--}52\%$.
   - Transparent explanation: *"High vibration RMS detected."*
3. **Stage 3: MPU6050 Disconnection / Fault**
   - Disconnect MPU sensor wire.
   - Valid samples drop from $24 \to 0$; errors reach $100$.
   - Sensor health drops to $0\%$; MPU status: `OFFLINE`.
   - Motor health remains intact (fault isolation).
4. **Stage 4: Autonomous Self-Healing Handover**
   - Virtual sensor switches to `ACTIVE`.
   - Winding temperature continuously estimated: $\sim 28\text{--}32^\circ\text{C}$ (Confidence: $92\%$).
   - Condition: *"SAFE - continued operation"*.
   - Event timeline records instantaneous handover ($<1\text{ s}$).
5. **Stage 5: Recovery State**
   - Reconnect MPU sensor.
   - Real vibration sensor resumes; Virtual sensor returns to `STANDBY`.
   - Event logged: *"MPU6050 communication restored — real sensor resumed."*

---

## 7. Data Architecture & JSON Schema

```json
{
  "timestamp": 123456,
  "motorCurrent": 704.0,
  "temperature": 25.1,
  "humidity": 74.8,
  "vibrationRms": 0.056,
  "vibrationPeak": 0.225,
  "mpuErrors": 0,
  "validMpuSamples": 100,
  "motorHealth": 100,
  "systemHealth": 100,
  "prediction": "NORMAL",
  "explanation": "Vibration pattern is within learned normal range.",
  "mpuStatus": "ONLINE",
  "virtualSensorStatus": "STANDBY",
  "estimatedWindingTemperature": 33.7,
  "virtualSensorConfidence": 92,
  "condition": "HEALTHY"
}
```

---

## 8. ML Model & Transparency Notes

| Model | Test Accuracy* | Execution Latency | Heap Overhead |
|---|---|---|---|
| **Decision Tree (Depth 5)** | **99.44%** | **< 0.8 ms** | **0 KB (Compiled C++ logic)** |
| Logistic Regression | 98.33% | ~ 1.2 ms | 0.4 KB |
| Random Forest | 97.78% | ~ 14.5 ms | 4.2 KB |

> [!IMPORTANT]
> **Data Transparency Disclaimers**:
> 1. **Synthetic Dataset Accuracy**: The 99.44% figure represents test accuracy on the *synthetic proof-of-concept dataset*. It is not certified industrial accuracy.
> 2. **Estimated Winding Temperature**: Motor winding temperature is **estimated** via the polynomial regression model:
>    $$T_{\text{winding}} = 0.1272 + 0.0018\cdot I + 0.000012\cdot I^2 + 0.9959\cdot T_{\text{ext}} + 0.0147\cdot H + 0.0123\cdot t$$
>    The prototype does *not* claim physical direct measurement of internal coil temperature.

---

## 9. Known Limitations

- **Proof-of-Concept Prototype**: Designed for academic and faculty evaluation; not an industrial ATEX-certified motor monitoring unit.
- **Relay Module**: Currently decoupled from active prototype loop.
- **Sampling Frequency**: MPU acquisition loop samples in windows of 100 points (~1.2 s per evaluation cycle).
