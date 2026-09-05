#include <Wire.h>
#include <Adafruit_INA219.h>
#include <DHT.h>
#include <math.h>
#include <WiFi.h>
#include <WebServer.h>

// ============================================================
// RESILIENT EDGETWIN - SELF-HEALING + VIRTUAL SENSOR + JSON API
// Companion Firmware with Wi-Fi AP & Streaming JSON
//
// Hardware Pins (Verified):
//   I2C SDA  -> GPIO 21
//   I2C SCL  -> GPIO 22
//   DHT11    -> GPIO 13
//   INA219   -> 0x40 (shared I2C bus)
//   MPU6050  -> 0x68 (shared I2C bus)
//
// Power:
//   Motor -> 2-cell battery pack via INA219 VIN+/VIN-
//   ESP32 -> USB 5V
//   GND   -> Common Ground
// ============================================================

#define SDA_PIN 21
#define SCL_PIN 22
#define DHT_PIN 13
#define DHT_TYPE DHT11
#define MPU_ADDR 0x68

Adafruit_INA219 ina219;
DHT dht(DHT_PIN, DHT_TYPE);
WebServer server(80);

// Wi-Fi Access Point credentials (allows direct connection to ESP32 without external router)
const char* AP_SSID = "EdgeTwin_ESP32";
const char* AP_PASS = "edgetwin123";

enum EdgeTwinClass {
  ET_NORMAL,
  ET_ABNORMAL,
  ET_SENSOR_FAILURE
};

// Virtual winding-temperature regression coefficients (synthetic proof-of-concept)
const float VS_INTERCEPT = 0.1272061194f;
const float VS_CURRENT   = 0.0018161226f;
const float VS_CURRENT2  = 0.0000121610f;
const float VS_TEMP      = 0.9959126117f;
const float VS_HUMIDITY  = 0.0147442814f;
const float VS_RUNTIME   = 0.0122655738f;

// Latest telemetry state cache
struct TelemetrySnapshot {
  unsigned long timestamp;
  float current_mA;
  float temperature_C;
  float humidity_percent;
  float vibration_rms_g;
  float vibration_peak_g;
  int mpu_errors;
  int valid_mpu_samples;
  int motor_health;
  int system_health;
  String prediction;
  String explanation;
  String mpu_status;
  String virtual_sensor_status;
  float estimated_winding_temp_C;
  int virtual_confidence;
  String condition;
} latestTelemetry;

bool readAcceleration(float &x, float &y, float &z) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) return false;

  uint8_t n = Wire.requestFrom(MPU_ADDR, (uint8_t)6);
  if (n != 6) {
    while (Wire.available()) Wire.read();
    return false;
  }

  int16_t rawX = ((int16_t)Wire.read() << 8) | Wire.read();
  int16_t rawY = ((int16_t)Wire.read() << 8) | Wire.read();
  int16_t rawZ = ((int16_t)Wire.read() << 8) | Wire.read();

  x = rawX / 16384.0f;
  y = rawY / 16384.0f;
  z = rawZ / 16384.0f;
  return true;
}

// Compact Decision Tree (Depth 5)
EdgeTwinClass predictTinyML(float rms, float peak, float stdDev, int errors) {
  if (rms <= 0.0040f) return ET_SENSOR_FAILURE;
  if (rms <= 0.0998f) return ET_NORMAL;

  if (stdDev <= 0.1282f) {
    if (errors <= 7) {
      return (rms <= 0.1007f) ? ET_ABNORMAL : ET_NORMAL;
    } else {
      return ET_ABNORMAL;
    }
  } else {
    return (peak <= 0.2743f) ? ET_NORMAL : ET_ABNORMAL;
  }
}

float estimateWindingTemperature(float current, float externalTemp, float humidity, float runtimeSeconds) {
  float currentSq = current * current;
  return VS_INTERCEPT
       + VS_CURRENT * current
       + VS_CURRENT2 * currentSq
       + VS_TEMP * externalTemp
       + VS_HUMIDITY * humidity
       + VS_RUNTIME * runtimeSeconds;
}

int virtualSensorConfidence(float current, float externalTemp, bool dhtOK) {
  int confidence = 92;
  if (!dhtOK) confidence -= 35;
  if (current < 0) confidence -= 15;
  if (current > 1800) confidence -= 10;
  if (externalTemp < 10 || externalTemp > 50) confidence -= 10;
  return constrain(confidence, 30, 95);
}

int healthyMotorScore(float rms, float peak, int errors) {
  int score = 100;
  if (rms > 0.10f) score -= 20;
  if (rms > 0.20f) score -= 15;
  if (peak > 0.50f) score -= 10;
  if (errors > 0) score -= min(20, errors * 2);
  return constrain(score, 0, 100);
}

int virtualModeScore(float windingTemp) {
  if (windingTemp < 35.0f) return 90;
  if (windingTemp < 40.0f) return 75;
  if (windingTemp < 45.0f) return 60;
  if (windingTemp < 50.0f) return 45;
  return 25;
}

// Builds structured JSON string
String buildJsonTelemetry() {
  String json = "{";
  json += "\"timestamp\":" + String(latestTelemetry.timestamp) + ",";
  json += "\"motorCurrent\":" + String(latestTelemetry.current_mA, 1) + ",";
  json += "\"temperature\":" + String(latestTelemetry.temperature_C, 1) + ",";
  json += "\"humidity\":" + String(latestTelemetry.humidity_percent, 1) + ",";
  json += "\"vibrationRms\":" + String(latestTelemetry.vibration_rms_g, 4) + ",";
  json += "\"vibrationPeak\":" + String(latestTelemetry.vibration_peak_g, 4) + ",";
  json += "\"mpuErrors\":" + String(latestTelemetry.mpu_errors) + ",";
  json += "\"validMpuSamples\":" + String(latestTelemetry.valid_mpu_samples) + ",";
  json += "\"motorHealth\":" + String(latestTelemetry.motor_health) + ",";
  json += "\"systemHealth\":" + String(latestTelemetry.system_health) + ",";
  json += "\"prediction\":\"" + latestTelemetry.prediction + "\",";
  json += "\"explanation\":\"" + latestTelemetry.explanation + "\",";
  json += "\"mpuStatus\":\"" + latestTelemetry.mpu_status + "\",";
  json += "\"virtualSensorStatus\":\"" + latestTelemetry.virtual_sensor_status + "\",";
  json += "\"estimatedWindingTemperature\":" + String(latestTelemetry.estimated_winding_temp_C, 2) + ",";
  json += "\"virtualSensorConfidence\":" + String(latestTelemetry.virtual_confidence) + ",";
  json += "\"condition\":\"" + latestTelemetry.condition + "\"";
  json += "}";
  return json;
}

void handleGetData() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", buildJsonTelemetry());
}

void setup() {
  Serial.begin(115200);
  delay(1500);

  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(100000);

  ina219.begin();

  // Wake MPU6050
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B);
  Wire.write(0x00);
  Wire.endTransmission();

  dht.begin();

  // Initialize Wi-Fi SoftAP
  WiFi.softAP(AP_SSID, AP_PASS);
  server.on("/api/data", handleGetData);
  server.begin();

  Serial.println("================================================");
  Serial.println(" RESILIENT EDGETWIN - COMPANION FIRMWARE");
  Serial.print(" Wi-Fi AP SSID: "); Serial.println(AP_SSID);
  Serial.print(" Local IP: "); Serial.println(WiFi.softAPIP());
  Serial.println(" Endpoint: http://192.168.4.1/api/data");
  Serial.println("================================================");
}

void loop() {
  server.handleClient();

  const int N = 100;
  float sumSq = 0.0f;
  float peak = 0.0f;
  int valid = 0;
  int errors = 0;

  for (int i = 0; i < N; i++) {
    float x, y, z;
    if (readAcceleration(x, y, z)) {
      float magnitude = sqrtf(x*x + y*y + z*z);
      float vibration = magnitude - 1.0f;
      sumSq += vibration * vibration;
      if (fabsf(vibration) > peak) peak = fabsf(vibration);
      valid++;
    } else {
      errors++;
    }
    delay(8);
  }

  float current = ina219.getCurrent_mA();
  float externalTemp = dht.readTemperature();
  float humidity = dht.readHumidity();
  bool dhtOK = !isnan(externalTemp) && !isnan(humidity);
  if (!dhtOK) { externalTemp = 25.0f; humidity = 60.0f; }

  float runtimeSeconds = millis() / 1000.0f;
  float windingTemp = estimateWindingTemperature(current, externalTemp, humidity, runtimeSeconds);
  int vsConfidence = virtualSensorConfidence(current, externalTemp, dhtOK);

  bool mpuHealthy = valid >= 80;

  latestTelemetry.timestamp = millis();
  latestTelemetry.current_mA = current;
  latestTelemetry.temperature_C = externalTemp;
  latestTelemetry.humidity_percent = humidity;
  latestTelemetry.mpu_errors = errors;
  latestTelemetry.valid_mpu_samples = valid;
  latestTelemetry.estimated_winding_temp_C = windingTemp;
  latestTelemetry.virtual_confidence = vsConfidence;

  if (!mpuHealthy) {
    // SELF-HEALING MODE
    latestTelemetry.vibration_rms_g = 0.0f;
    latestTelemetry.vibration_peak_g = 0.0f;
    latestTelemetry.prediction = "SENSOR_FAILURE";
    latestTelemetry.mpu_status = "OFFLINE";
    latestTelemetry.virtual_sensor_status = "ACTIVE";
    latestTelemetry.motor_health = 90; // Decoupled from sensor fault
    latestTelemetry.system_health = virtualModeScore(windingTemp);
    latestTelemetry.condition = "SAFE - continued operation";
    latestTelemetry.explanation = "MPU data unavailable. Motor monitoring continues using current + external temperature + humidity + operating history.";
  } else {
    // NORMAL / ABNORMAL MODE
    float rms = sqrtf(sumSq / valid);
    float stdDev = rms;
    EdgeTwinClass pred = predictTinyML(rms, peak, stdDev, errors);

    latestTelemetry.vibration_rms_g = rms;
    latestTelemetry.vibration_peak_g = peak;
    latestTelemetry.mpu_status = (errors > 5) ? "DEGRADED" : "ONLINE";
    latestTelemetry.virtual_sensor_status = "STANDBY";
    latestTelemetry.motor_health = healthyMotorScore(rms, peak, errors);
    latestTelemetry.system_health = latestTelemetry.motor_health;

    if (pred == ET_NORMAL) {
      latestTelemetry.prediction = "NORMAL";
      latestTelemetry.condition = "HEALTHY";
      latestTelemetry.explanation = "Vibration pattern is within learned normal range.";
    } else if (pred == ET_ABNORMAL) {
      latestTelemetry.prediction = "ABNORMAL";
      latestTelemetry.condition = "WARNING";
      if (rms > 0.20f) {
        latestTelemetry.explanation = "High vibration RMS detected.";
      } else if (peak > 0.50f) {
        latestTelemetry.explanation = "High vibration peak detected.";
      } else {
        latestTelemetry.explanation = "Vibration pattern differs from baseline.";
      }
    } else {
      latestTelemetry.prediction = "SENSOR_FAILURE";
      latestTelemetry.condition = "SENSOR FAULT";
      latestTelemetry.explanation = "Vibration signal anomaly indicates sensor fault.";
    }
  }

  // Stream structured JSON to Serial for instant Web Serial absorption
  Serial.println(buildJsonTelemetry());

  delay(200);
}
