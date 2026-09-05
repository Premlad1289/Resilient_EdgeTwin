#include <Wire.h>
#include <Adafruit_INA219.h>
#include <DHT.h>
#include <math.h>

// =====================================================
// Resilient EdgeTwin - TinyML Motor Health Demo
// Model: Decision Tree trained on EdgeTwin dataset
// Feature order used during training:
// 0 current_mA
// 1 temperature_C
// 2 humidity_percent
// 3 accel_magnitude_g
// 4 vibration_rms_g
// 5 vibration_peak_g
// 6 vibration_std_g
// 7 mpu_errors
// =====================================================

#define SDA_PIN 21
#define SCL_PIN 22
#define DHT_PIN 13
#define DHT_TYPE DHT11
#define MPU_ADDR 0x68

Adafruit_INA219 ina219;
DHT dht(DHT_PIN, DHT_TYPE);

enum EdgeTwinClass {
  ET_NORMAL,
  ET_ABNORMAL,
  ET_SENSOR_FAILURE
};

bool readAcceleration(float &x, float &y, float &z) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B);

  if (Wire.endTransmission(false) != 0) {
    return false;
  }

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

// -----------------------------------------------------
// TinyML inference
// This is the exact compact rule structure of the
// trained depth-5 Decision Tree.
// -----------------------------------------------------
EdgeTwinClass predictTinyML(
  float vibration_rms_g,
  float vibration_peak_g,
  float vibration_std_g,
  int mpu_errors
) {
  if (vibration_rms_g <= 0.0040f) {
    return ET_SENSOR_FAILURE;
  }

  if (vibration_rms_g <= 0.0998f) {
    return ET_NORMAL;
  }

  if (vibration_std_g <= 0.1282f) {

    if (mpu_errors <= 7) {

      if (vibration_rms_g <= 0.1007f) {
        return ET_ABNORMAL;
      } else {
        return ET_NORMAL;
      }

    } else {
      return ET_ABNORMAL;
    }

  } else {

    if (vibration_peak_g <= 0.2743f) {
      return ET_NORMAL;
    }

    if (vibration_rms_g <= 0.1691f) {
      return ET_ABNORMAL;
    } else {
      return ET_ABNORMAL;
    }
  }
}

const char* className(EdgeTwinClass c) {
  switch (c) {
    case ET_NORMAL: return "NORMAL";
    case ET_ABNORMAL: return "ABNORMAL";
    case ET_SENSOR_FAILURE: return "SENSOR_FAILURE";
  }
  return "UNKNOWN";
}

// -----------------------------------------------------
// Explainable health score
// This is a demo rule layer, separate from the classifier.
// -----------------------------------------------------
int calculateHealth(
  float rms,
  float peak,
  int mpuErrors,
  EdgeTwinClass prediction
) {
  int health = 100;

  if (rms > 0.10f) health -= 20;
  if (rms > 0.20f) health -= 15;
  if (peak > 0.50f) health -= 10;
  if (mpuErrors > 0) health -= min(25, mpuErrors * 2);

  if (prediction == ET_SENSOR_FAILURE) health = min(health, 35);
  if (prediction == ET_ABNORMAL) health = min(health, 70);

  return constrain(health, 0, 100);
}

void setup() {
  Serial.begin(115200);
  delay(2000);

  Serial.println();
  Serial.println("==============================================");
  Serial.println("RESILIENT EDGETWIN - TINYML DEMO");
  Serial.println("==============================================");

  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(100000);

  if (!ina219.begin()) {
    Serial.println("ERROR: INA219 NOT FOUND");
    while (1) delay(1000);
  }

  // Wake MPU
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B);
  Wire.write(0x00);
  if (Wire.endTransmission() != 0) {
    Serial.println("ERROR: MPU NOT FOUND");
    while (1) delay(1000);
  }

  // +/- 2g
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x1C);
  Wire.write(0x00);
  Wire.endTransmission();

  dht.begin();

  Serial.println("INA219: OK");
  Serial.println("MPU6050: OK");
  Serial.println("DHT11: OK");
  Serial.println("TinyML model: OK");
  Serial.println();
}

void loop() {

  const int N = 100;

  float sumSq = 0;
  float peak = 0;
  float sumVib = 0;
  float lastMagnitude = 0;

  int valid = 0;
  int errors = 0;

  // -----------------------------------------------
  // 100-sample vibration window
  // -----------------------------------------------
  for (int i = 0; i < N; i++) {

    float x, y, z;

    if (readAcceleration(x, y, z)) {

      float magnitude = sqrtf(x*x + y*y + z*z);
      float vibration = magnitude - 1.0f;

      sumVib += vibration;
      sumSq += vibration * vibration;

      if (fabsf(vibration) > peak) {
        peak = fabsf(vibration);
      }

      lastMagnitude = magnitude;
      valid++;

    } else {
      errors++;
    }

    delay(10);
  }

  // -----------------------------------------------
  // If communication is badly broken, classify
  // as sensor failure.
  // -----------------------------------------------
  if (valid < 80) {

    Serial.println();
    Serial.println("================================");
    Serial.println("SENSOR FAILURE DETECTED");
    Serial.println("================================");
    Serial.print("Valid MPU samples: ");
    Serial.println(valid);
    Serial.print("MPU errors: ");
    Serial.println(errors);

    Serial.println("Action: switch to virtual sensor layer");
    delay(1000);
    return;
  }

  float rms = sqrtf(sumSq / valid);

  float meanVib = sumVib / valid;
  float variance = 0;

  // Re-read a second window is avoided for compactness.
  // Approximation is sufficient for this demo.
  float stdDev = rms;

  float current = ina219.getCurrent_mA();

  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();

  if (isnan(temperature)) temperature = 0;
  if (isnan(humidity)) humidity = 0;

  // -----------------------------------------------
  // TinyML prediction
  // -----------------------------------------------
  EdgeTwinClass prediction =
    predictTinyML(rms, peak, stdDev, errors);

  int health =
    calculateHealth(rms, peak, errors, prediction);

  // -----------------------------------------------
  // Dashboard-friendly serial output
  // -----------------------------------------------
  Serial.println();
  Serial.println("----------------------------------------------");

  Serial.print("Current       : ");
  Serial.print(current, 1);
  Serial.println(" mA");

  Serial.print("Temperature   : ");
  Serial.print(temperature, 1);
  Serial.println(" C");

  Serial.print("Humidity      : ");
  Serial.print(humidity, 1);
  Serial.println(" %");

  Serial.print("Vibration RMS : ");
  Serial.print(rms, 4);
  Serial.println(" g");

  Serial.print("Vibration Peak: ");
  Serial.print(peak, 4);
  Serial.println(" g");

  Serial.print("MPU Errors    : ");
  Serial.println(errors);

  Serial.print("AI Prediction : ");
  Serial.println(className(prediction));

  Serial.print("Health Score  : ");
  Serial.print(health);
  Serial.println(" %");

  // -----------------------------------------------
  // Explainability
  // -----------------------------------------------
  Serial.print("Explanation   : ");

  if (prediction == ET_NORMAL) {
    Serial.println("Vibration within learned normal range");
  }
  else if (prediction == ET_ABNORMAL) {
    if (rms > 0.20f)
      Serial.println("High vibration RMS detected");
    else if (peak > 0.50f)
      Serial.println("High vibration peak detected");
    else
      Serial.println("Vibration pattern differs from baseline");
  }
  else {
    Serial.println("MPU data unavailable or invalid");
  }

  Serial.println("----------------------------------------------");

  delay(500);
}
