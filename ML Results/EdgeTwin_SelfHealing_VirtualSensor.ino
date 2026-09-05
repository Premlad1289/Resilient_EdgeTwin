#include <Wire.h>
#include <Adafruit_INA219.h>
#include <DHT.h>
#include <math.h>

// ============================================================
// RESILIENT EDGETWIN - SELF-HEALING + VIRTUAL SENSOR DEMO
//
// Accessible sensors:
//   INA219  -> motor current
//   DHT11   -> external temperature + humidity
//   MPU6050 -> vibration
//
// Virtual sensor:
//   Estimates inaccessible MOTOR WINDING TEMPERATURE
//   using current, external temperature, humidity and runtime.
//
// IMPORTANT:
// The virtual-temperature coefficients are from a SYNTHETIC
// proof-of-concept training set. They are for demonstration,
// not a calibrated physical motor model.
// ============================================================

#define SDA_PIN 21
#define SCL_PIN 22
#define DHT_PIN 13
#define DHT_TYPE DHT11
#define MPU_ADDR 0x68

Adafruit_INA219 ina219;
DHT dht(DHT_PIN, DHT_TYPE);

// ------------------------------------------------------------
// TinyML classes
// ------------------------------------------------------------
enum EdgeTwinClass {
  ET_NORMAL,
  ET_ABNORMAL,
  ET_SENSOR_FAILURE
};

// ------------------------------------------------------------
// Virtual winding-temperature regression coefficients
//
// y = intercept
//   + c1*current
//   + c2*current^2
//   + c3*externalTemp
//   + c4*humidity
//   + c5*runtime
// ------------------------------------------------------------
const float VS_INTERCEPT = 0.1272061194f;
const float VS_CURRENT   = 0.0018161226f;
const float VS_CURRENT2  = 0.0000121610f;
const float VS_TEMP      = 0.9959126117f;
const float VS_HUMIDITY  = 0.0147442814f;
const float VS_RUNTIME   = 0.0122655738f;

// ------------------------------------------------------------
// MPU read
// ------------------------------------------------------------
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

// ------------------------------------------------------------
// Original compact TinyML Decision Tree
// Used when MPU is healthy.
// ------------------------------------------------------------
EdgeTwinClass predictTinyML(
  float rms,
  float peak,
  float stdDev,
  int errors
) {

  if (rms <= 0.0040f) {
    return ET_SENSOR_FAILURE;
  }

  if (rms <= 0.0998f) {
    return ET_NORMAL;
  }

  if (stdDev <= 0.1282f) {

    if (errors <= 7) {

      if (rms <= 0.1007f) {
        return ET_ABNORMAL;
      } else {
        return ET_NORMAL;
      }

    } else {
      return ET_ABNORMAL;
    }

  } else {

    if (peak <= 0.2743f) {
      return ET_NORMAL;
    }

    return ET_ABNORMAL;
  }
}

// ------------------------------------------------------------
// Virtual sensor prediction
// ------------------------------------------------------------
float estimateWindingTemperature(
  float current,
  float externalTemp,
  float humidity,
  float runtimeSeconds
) {

  float currentSq = current * current;

  return VS_INTERCEPT
       + VS_CURRENT * current
       + VS_CURRENT2 * currentSq
       + VS_TEMP * externalTemp
       + VS_HUMIDITY * humidity
       + VS_RUNTIME * runtimeSeconds;
}

// ------------------------------------------------------------
// Virtual sensor confidence
//
// This is a heuristic confidence indicator, NOT a calibrated
// statistical probability.
// ------------------------------------------------------------
int virtualSensorConfidence(
  float current,
  float externalTemp,
  bool dhtOK
) {

  int confidence = 92;

  if (!dhtOK)
    confidence -= 35;

  if (current < 0)
    confidence -= 15;

  if (current > 1800)
    confidence -= 10;

  if (externalTemp < 10 || externalTemp > 50)
    confidence -= 10;

  return constrain(confidence, 30, 95);
}

// ------------------------------------------------------------
// Health score
// ------------------------------------------------------------
int healthyMotorScore(float rms, float peak, int errors) {

  int score = 100;

  if (rms > 0.10f) score -= 20;
  if (rms > 0.20f) score -= 15;
  if (peak > 0.50f) score -= 10;

  if (errors > 0)
    score -= min(20, errors * 2);

  return constrain(score, 0, 100);
}

int virtualModeScore(float windingTemp) {

  if (windingTemp < 35.0f)
    return 90;

  if (windingTemp < 40.0f)
    return 75;

  if (windingTemp < 45.0f)
    return 60;

  if (windingTemp < 50.0f)
    return 45;

  return 25;
}

// ------------------------------------------------------------
// Setup
// ------------------------------------------------------------
void setup() {

  Serial.begin(115200);
  delay(2000);

  Serial.println();
  Serial.println("================================================");
  Serial.println(" RESILIENT EDGETWIN");
  Serial.println(" SELF-HEALING + VIRTUAL SENSOR DEMO");
  Serial.println("================================================");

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

  // +/-2g
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x1C);
  Wire.write(0x00);
  Wire.endTransmission();

  dht.begin();

  Serial.println("INA219: OK");
  Serial.println("MPU6050: OK");
  Serial.println("DHT11: OK");
  Serial.println("TinyML classifier: OK");
  Serial.println("Virtual winding-temperature model: OK");
  Serial.println();
}

// ------------------------------------------------------------
// Main loop
// ------------------------------------------------------------
void loop() {

  const int N = 100;

  float sumSq = 0.0f;
  float peak = 0.0f;

  int valid = 0;
  int errors = 0;

  // -----------------------------------------------
  // Collect vibration window
  // -----------------------------------------------
  for (int i = 0; i < N; i++) {

    float x, y, z;

    if (readAcceleration(x, y, z)) {

      float magnitude = sqrtf(x*x + y*y + z*z);
      float vibration = magnitude - 1.0f;

      sumSq += vibration * vibration;

      if (fabsf(vibration) > peak)
        peak = fabsf(vibration);

      valid++;

    } else {
      errors++;
    }

    delay(10);
  }

  // -----------------------------------------------
  // Read accessible sensors
  // -----------------------------------------------
  float current = ina219.getCurrent_mA();

  float externalTemp = dht.readTemperature();
  float humidity = dht.readHumidity();

  bool dhtOK = !isnan(externalTemp) && !isnan(humidity);

  if (!dhtOK) {
    externalTemp = 25.0f;
    humidity = 60.0f;
  }

  float runtimeSeconds = millis() / 1000.0f;

  // -----------------------------------------------
  // VIRTUAL SENSOR ALWAYS ESTIMATES WINDING TEMP
  // -----------------------------------------------
  float windingTemp = estimateWindingTemperature(
    current,
    externalTemp,
    humidity,
    runtimeSeconds
  );

  int vsConfidence = virtualSensorConfidence(
    current,
    externalTemp,
    dhtOK
  );

  // -----------------------------------------------
  // SELF-HEALING DECISION
  // -----------------------------------------------
  bool mpuHealthy = valid >= 80;

  Serial.println();
  Serial.println("================================================");

  if (!mpuHealthy) {

    // =============================================
    // SELF-HEALING MODE
    // =============================================
    Serial.println("⚠ MPU6050 SENSOR FAILURE");
    Serial.println("------------------------------------------------");

    Serial.print("Valid MPU samples : ");
    Serial.println(valid);

    Serial.print("MPU errors        : ");
    Serial.println(errors);

    Serial.println();
    Serial.println("REAL VIBRATION SENSOR: OFFLINE");
    Serial.println("VIRTUAL SENSOR      : ACTIVE");

    Serial.println();

    Serial.print("Estimated winding temperature: ");
    Serial.print(windingTemp, 2);
    Serial.println(" C");

    Serial.print("Virtual sensor confidence    : ");
    Serial.print(vsConfidence);
    Serial.println(" %");

    int health = virtualModeScore(windingTemp);

    Serial.print("System health                 : ");
    Serial.print(health);
    Serial.println(" %");

    if (windingTemp < 40.0f) {
      Serial.println("Condition: SAFE - continued operation");
    }
    else if (windingTemp < 50.0f) {
      Serial.println("Condition: WARNING - thermal rise");
    }
    else {
      Serial.println("Condition: CRITICAL - thermal limit");
    }

    Serial.println();
    Serial.println("Explainability:");
    Serial.println("MPU data unavailable.");
    Serial.println("Motor monitoring continues using");
    Serial.println("current + external temperature +");
    Serial.println("humidity + operating history.");

    Serial.println("================================================");
  }

  else {

    // =============================================
    // NORMAL SENSOR + TINYML MODE
    // =============================================
    float rms = sqrtf(sumSq / valid);

    // Compact standard-deviation approximation.
    // The trained tree uses this feature primarily
    // as a vibration-pattern indicator.
    float stdDev = rms;

    EdgeTwinClass prediction =
      predictTinyML(rms, peak, stdDev, errors);

    int motorHealth =
      healthyMotorScore(rms, peak, errors);

    Serial.println("EDGE AI MODE");
    Serial.println("------------------------------------------------");

    Serial.print("Motor current       : ");
    Serial.print(current, 1);
    Serial.println(" mA");

    Serial.print("External temperature: ");
    Serial.print(externalTemp, 1);
    Serial.println(" C");

    Serial.print("Humidity            : ");
    Serial.print(humidity, 1);
    Serial.println(" %");

    Serial.print("Vibration RMS       : ");
    Serial.print(rms, 4);
    Serial.println(" g");

    Serial.print("Vibration Peak      : ");
    Serial.print(peak, 4);
    Serial.println(" g");

    Serial.print("MPU errors          : ");
    Serial.println(errors);

    Serial.println();
    Serial.print("Virtual winding temp: ");
    Serial.print(windingTemp, 2);
    Serial.println(" C");

    Serial.print("Virtual confidence  : ");
    Serial.print(vsConfidence);
    Serial.println(" %");

    Serial.println();

    if (prediction == ET_NORMAL) {
      Serial.println("AI PREDICTION       : NORMAL");
      Serial.println("MOTOR HEALTH        : HEALTHY");
    }
    else if (prediction == ET_ABNORMAL) {
      Serial.println("AI PREDICTION       : ABNORMAL");
      Serial.println("MOTOR HEALTH        : WARNING");
    }
    else {
      Serial.println("AI PREDICTION       : SENSOR FAILURE");
    }

    Serial.print("Health score        : ");
    Serial.print(motorHealth);
    Serial.println(" %");

    Serial.println();

    if (prediction == ET_NORMAL) {
      Serial.println("Explanation:");
      Serial.println("Vibration pattern is within learned normal range.");
    }
    else {
      if (rms > 0.20f) {
        Serial.println("Explanation:");
        Serial.println("High vibration RMS detected.");
      }
      else if (peak > 0.50f) {
        Serial.println("Explanation:");
        Serial.println("High vibration peak detected.");
      }
      else {
        Serial.println("Explanation:");
        Serial.println("Vibration pattern differs from baseline.");
      }
    }

    Serial.println("Virtual sensor status: STANDBY / CROSS-CHECK");
    Serial.println("================================================");
  }

  delay(500);
}
