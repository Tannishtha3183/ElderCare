# ElderCare — Step-by-Step Guide to Connecting Physical Sensors

This guide walks you step by step from opening **ElderCare** to receiving live readings from real home sensors — **with zero cameras ever**.

---

## Before You Start

You need:
1. A running **ElderCare** link (either your local computer `http://127.0.0.1:3000` or your deployed HTTPS link `https://your-app.vercel.app`).
2. An **Older Adult** or **Primary Family Member** account (doctors and secondary family members cannot attach sensors for safety).
3. One supported sensor setup:
   - **Direct Wi-Fi:** ESP32 / ESP8266 board (easiest & lowest cost).
   - **Single-board computer:** Raspberry Pi running Python.
   - **Smart home hub:** Home Assistant bridging Zigbee, BLE, Matter, or MQTT sensors.

> **Important safety note:** ElderCare tracks gentle everyday routine changes. It is **not** a medical device, uses **no cameras**, and **never** calls emergency services on its own. A fall detector sends an alert asking a family member to check in personally.

---

## Part 1 — Register the Sensor Inside ElderCare

1. **Log in** to ElderCare as the **Older Adult** or **Primary Family Member**.
2. In the left menu, open **Home Sensors** (`/app/devices`).
3. Choose the family member at the top (**Person** selector).
4. Click **Attach sensor**.
5. Fill in:
   - **Sensor name:** e.g., `Bedside Touch Pad`, `Hallway IR Beam`, `Bedroom Ultrasonic`, or `Bathroom Fall Detector`.
   - **Sensor type:** pick from the 10 supported types (see table below).
   - **Room:** e.g., `Bedroom`, `Kitchen`, `Bathroom`, `Living Room`, or `Hallway`.
   - **Hardware / Bridge:** e.g., `ESP32 / Arduino (Wi-Fi HTTP)`, `Raspberry Pi (Python)`, `Home Assistant / MQTT Bridge`, or `Custom HTTPS Webhook`.
6. Click **Attach & generate key**.
7. **Copy the one-time `X-Device-Key` immediately** (`ec_dev_...`).
   - ElderCare stores only a one-way **SHA-256 hash** — the raw key is shown **once**.
   - If you lose it, click the **Rotate key** icon on that sensor card to issue a new key (the old key stops working immediately).
8. Choose a tab (**`curl`**, **`ESP32 / Arduino`**, or **`Python / Pi`**) to copy a pre-filled snippet for your exact URL and key.

---

## Part 2 — Supported Sensor Types & Recommended Payloads

| Sensor type | `deviceType` | Typical hardware | `eventType` example | `activityCategory` | Notes |
|---|---|---|---|---|---|
| **Touch Sensor** | `touch_sensor` | TTP223 capacitive pad | `touch_pressed` | `wake_up` or `daily_movement` | Great for bedside morning check-in |
| **IR Sensor** | `ir_sensor` | FC-51 / TCRT5000 | `ir_beam_triggered` | `room_transition` | Doorway or hallway beam break (cannot track pills) |
| **Ultrasonic Sensor** | `ultrasonic_sensor` | HC-SR04 / JSN-SR04T | `ultrasonic_presence` | `daily_movement` | Send optional `distanceCm` |
| **Fall Detector** | `fall_detector` | MPU-6050 IMU / mmWave radar | `fall_detected` | `inactivity_alert` | Non-camera; triggers human check-in alert only |
| **PIR Motion** | `pir_motion` | HC-SR501 / AM312 | `motion_detected` | `daily_movement` | Room movement cue |
| **Door Contact** | `door_contact` | MC-38 magnetic reed | `door_opened` | `room_transition` | Main door or bathroom door |
| **Fridge Contact** | `fridge_contact` | MC-38 magnetic reed | `fridge_opened` | `refrigerator_interaction` | Meal-time activity cue |
| **Smart Plug** | `smart_plug` | Power-monitoring plug | `appliance_power_on` | `meal_preparation` | Kettle/stove power draw |
| **Under-Bed Pad** | `bed_pressure` | FSR / bed-mat sensor | `bed_occupancy_changed` | `sleep_rest` | Rest/wake timing cue |
| **Smart Pillbox** | `medication_dispenser` | Lid-switch box | `dispenser_opened` | `medication_routine` | Requires `medication_log` consent ON |

---

## Part 3 — Test the Connection Before Wiring Hardware

Always verify your key and server URL from a terminal first. Replace `<YOUR_URL>` and `<YOUR_DEVICE_KEY>`.

### Linux / macOS / Git Bash (`curl`)
```bash
curl -X POST "<YOUR_URL>/api/events/ingest" \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: <YOUR_DEVICE_KEY>" \
  -d '{"eventType":"touch_pressed","activityCategory":"wake_up","confidence":0.96}'
```

### Windows PowerShell
```powershell
$headers = @{
  "Content-Type" = "application/json"
  "X-Device-Key" = "<YOUR_DEVICE_KEY>"
}
$body = '{"eventType":"touch_pressed","activityCategory":"wake_up","confidence":0.96}'
Invoke-RestMethod -Method Post -Uri "<YOUR_URL>/api/events/ingest" -Headers $headers -Body $body
```

Expected response (`201 Created`):
```json
{
  "accepted": true,
  "eventId": "HW-...",
  "deviceId": "...",
  "status": "connected_online",
  "activityCategory": "wake_up"
}
```
Refresh **Home Sensors** in ElderCare — your sensor card changes from **Awaiting signal** to **Online (live)**.

*(Tip: you can also click **Send test signal** directly on the sensor card inside ElderCare.)*

---

## Part 4 — Wiring & Code for ESP32 (Arduino IDE)

Install **ESP32 board support** in Arduino IDE (uses built-in `WiFi.h` and `HTTPClient.h`).

> **Localhost tip:** An ESP32 on Wi-Fi **cannot** reach `http://127.0.0.1:3000` (that means the ESP32 itself!).
> - For **live use**, use your deployed HTTPS link: `https://your-app.vercel.app/api/events/ingest` (or Render/Railway URL).
> - For **local Wi-Fi testing**, use your computer's LAN IP (e.g., `http://192.168.1.25:3000/api/events/ingest`) and run the server on `-H 0.0.0.0`.

### Pin Wiring Summary (ESP32)

| Sensor | VCC | GND | Signal / Data | Electrical Caution |
|---|---|---|---|---|
| **TTP223 Touch** | `3V3` | `GND` | `OUT` → `GPIO 4` | Safe at 3.3V |
| **IR Sensor (FC-51)** | `3V3` | `GND` | `OUT` → `GPIO 27` | Active `LOW` when object detected |
| **Ultrasonic (HC-SR04)** | `5V` (`VIN`) | `GND` | `TRIG` → `GPIO 5`, `ECHO` → **divider** → `GPIO 18` | **Use a 1kΩ / 2kΩ voltage divider on `ECHO`** (HC-SR04 outputs 5V; direct connection can damage ESP32!) |
| **Reed Door / Fridge (`MC-38`)** | — | `GND` | One wire → `GPIO 26` (`INPUT_PULLUP`) | Triggers when magnet separates (`HIGH`) |
| **PIR (`HC-SR501`)** | `5V` (`VIN`) | `GND` | `OUT` → `GPIO 25` | Logic out is 3.3V |
| **MPU-6050 IMU (Fall cue)** | `3V3` | `GND` | `SDA` → `GPIO 21`, `SCL` → `GPIO 22` | Calibrate tilt + acceleration threshold; non-diagnostic |

### Ready-to-Upload ESP32 Sketch (Touch / IR / Ultrasonic / Door / Fall)

Change `SENSOR_MODE` (`"touch"`, `"ir"`, `"ultrasonic"`, `"door"`, or `"fall"`), Wi-Fi details, `INGEST_URL`, and `DEVICE_KEY`.

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

const char* WIFI_SSID   = "YOUR_WIFI_NAME";
const char* WIFI_PASS   = "YOUR_WIFI_PASSWORD";
const char* INGEST_URL  = "https://YOUR_ELDERCARE_DOMAIN/api/events/ingest";
const char* DEVICE_KEY  = "ec_dev_REPLACE_ME";

// Choose one: "touch", "ir", "ultrasonic", "door", "pir"
const char* SENSOR_MODE = "touch";

const int PIN_INPUT = 4;   // GPIO 4 (Touch), 27 (IR), 26 (Door), 25 (PIR)
const int PIN_TRIG  = 5;   // HC-SR04 only
const int PIN_ECHO  = 18;  // HC-SR04 only (via 1k/2k divider!)

unsigned long lastSentMs = 0;
const unsigned long COOLDOWN_MS = 15000; // Prevent flooding ElderCare (15s debounce)

void postEvent(String jsonBody) {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
    return;
  }
  HTTPClient http;
  if (String(INGEST_URL).startsWith("https://")) {
    WiFiClientSecure *client = new WiFiClientSecure();
    client->setInsecure(); // For production, replace with your host's Root CA cert!
    http.begin(*client, INGEST_URL);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);
    int code = http.POST(jsonBody);
    Serial.printf("POST %d -> %s\n", code, http.getString().c_str());
    http.end();
    delete client;
  } else {
    http.begin(INGEST_URL);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);
    int code = http.POST(jsonBody);
    Serial.printf("POST %d -> %s\n", code, http.getString().c_str());
    http.end();
  }
}

long readDistanceCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long duration = pulseIn(PIN_ECHO, HIGH, 30000);
  if (duration == 0) return -1;
  return duration / 58;
}

void setup() {
  Serial.begin(115200);
  if (String(SENSOR_MODE) == "ultrasonic") {
    pinMode(PIN_TRIG, OUTPUT);
    pinMode(PIN_ECHO, INPUT);
  } else if (String(SENSOR_MODE) == "door") {
    pinMode(PIN_INPUT, INPUT_PULLUP);
  } else {
    pinMode(PIN_INPUT, INPUT);
  }

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Connecting Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }
  Serial.println("\nWi-Fi connected.");
}

void loop() {
  if (millis() - lastSentMs < COOLDOWN_MS) {
    delay(150);
    return;
  }

  String mode = String(SENSOR_MODE);
  if (mode == "touch" && digitalRead(PIN_INPUT) == HIGH) {
    postEvent("{\"eventType\":\"touch_pressed\",\"activityCategory\":\"wake_up\",\"confidence\":0.96}");
    lastSentMs = millis();
  } else if (mode == "ir" && digitalRead(PIN_INPUT) == LOW) {
    postEvent("{\"eventType\":\"ir_beam_triggered\",\"activityCategory\":\"room_transition\",\"confidence\":0.95}");
    lastSentMs = millis();
  } else if (mode == "door" && digitalRead(PIN_INPUT) == HIGH) {
    postEvent("{\"eventType\":\"door_opened\",\"activityCategory\":\"room_transition\",\"confidence\":0.97}");
    lastSentMs = millis();
  } else if (mode == "pir" && digitalRead(PIN_INPUT) == HIGH) {
    postEvent("{\"eventType\":\"motion_detected\",\"activityCategory\":\"daily_movement\",\"confidence\":0.93}");
    lastSentMs = millis();
  } else if (mode == "ultrasonic") {
    long cm = readDistanceCm();
    if (cm > 5 && cm < 90) {
      postEvent("{\"eventType\":\"ultrasonic_presence\",\"activityCategory\":\"daily_movement\",\"distanceCm\":" + String(cm) + ",\"confidence\":0.93}");
      lastSentMs = millis();
    }
  }
  delay(150);
}
```

> **Note for Fall Detectors (`MPU-6050` / `LD2410` mmWave):**
> Only send `fall_detected` when your calibrated sensor firmware detects an impact + sustained stillness (for example, `>= 3` seconds). Payload:
> ```json
> {"eventType":"fall_detected","activityCategory":"inactivity_alert","durationSeconds":180,"confidence":0.95}
> ```
> Remember: ElderCare treats this as a **high-priority family check-in alert**, not a confirmed medical emergency or diagnosis.

---

## Part 5 — Raspberry Pi / Python Bridge

Save as `sensor_push.py` and run `pip install requests` first:

```python
import time
import requests

INGEST_URL = "https://YOUR_ELDERCARE_DOMAIN/api/events/ingest"
DEVICE_KEY = "ec_dev_REPLACE_ME"

def send_event(event_type: str, activity_category: str, extra: dict | None = None):
    payload = {
        "eventType": event_type,
        "activityCategory": activity_category,
        "confidence": 0.95,
    }
    if extra:
        payload.update(extra)

    headers = {
        "Content-Type": "application/json",
        "X-Device-Key": DEVICE_KEY,
    }
    try:
        r = requests.post(INGEST_URL, json=payload, headers=headers, timeout=10)
        print(f"[{r.status_code}] {r.text}")
        return r.status_code in (200, 201)
    except requests.RequestException as exc:
        print(f"Network error (will retry next signal): {exc}")
        return False

if __name__ == "__main__":
    # Example test push — replace with GPIO / serial / BLE trigger
    send_event("ultrasonic_presence", "daily_movement", {"distanceCm": 52})
    time.sleep(1)
```

---

## Part 6 — Zigbee, BLE, Matter & MQTT Sensors (via Home Assistant)

ElderCare intentionally does **not** talk directly to proprietary cloud hubs. If you already use Zigbee/BLE/Matter/MQTT sensors (Aqara, Sonoff, Tuya local, etc.), bridge them through **Home Assistant** in `configuration.yaml`:

```yaml
rest_command:
  eldercare_push:
    url: "https://YOUR_ELDERCARE_DOMAIN/api/events/ingest"
    method: POST
    headers:
      Content-Type: "application/json"
      X-Device-Key: !secret eldercare_door_key
    payload: '{"eventType":"{{ event_type }}","activityCategory":"{{ category }}","confidence":0.96}'
```

Then add a simple automation when `binary_sensor.main_door` changes from `off` → `on` to call `rest_command.eldercare_push` with `event_type: door_opened`, `category: room_transition`.

---

## Part 7 — Troubleshooting

| HTTP Code | Cause | Fix |
|---|---|---|
| **`401`** | Invalid or rotated `X-Device-Key` | Check header spelling (`X-Device-Key`), no trailing spaces, or generate a new key via **Rotate key**. |
| **`403`** | Sensor is paused, **or** the Older Adult paused that consent scope (e.g., `medication_log` / `routine_monitoring`). | Click **On** on the sensor card or check **Privacy & Sharing** consent toggles. |
| **`400`** | Invalid JSON, passive sensor trying to log `medication_routine`, or clock drift (`> 10 min` in future / `> 5 yr` old). | Omit `timestamp` so the server stamps current time automatically, and use a `medication_dispenser` for pill events. |
| **`429`** | More than `120` requests/minute from one sensor. | Add at least a `10–15` second debounce cooldown in your firmware. |
| **Card stays "Awaiting signal"** | Device cannot reach `127.0.0.1` over Wi-Fi. | Point `INGEST_URL` at your deployed `https://...` URL (or your PC's local LAN IP). |

---

## Part 8 — Security & Privacy Checklist

- Never commit `ec_dev_...` keys to public GitHub repos.
- Always use `https://` in real homes so readings and device keys are encrypted in transit.
- Rotate keys immediately if a board is lost, replaced, or shared.
- Keep **Privacy & Sharing** controls updated — pausing `routine_monitoring` or `medication_log` stops ElderCare from accepting new signals right away.
- Do **not** attach cameras; ElderCare is strictly camera-free.
