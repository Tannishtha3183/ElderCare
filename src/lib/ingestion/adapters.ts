import type {
  ActivityCategory,
  ConsentScope,
  DeviceType,
  NormalizedEventInput,
} from "@/lib/types";

/**
 * Sensor-agnostic adapter specification.
 * Future hardware vendors implement SensorAdapter without modifying
 * the ingestion pipeline, baseline learner, anomaly detector, or LOTAR engine.
 */
export interface SensorAdapterSpec {
  type: DeviceType;
  displayName: string;
  tier: "prototype_simulated" | "future_hardware";
  defaultRoom: string;
  supportedCategories: ActivityCategory[];
  limitations: string[];
  requiredConsentScope: ConsentScope;
  protocolOptions: string[];
}

export interface RawHardwarePayload {
  deviceId: string;
  residentId: string;
  rawTimestamp: string | number;
  signal: Record<string, unknown>;
}

export interface SensorAdapter {
  readonly spec: SensorAdapterSpec;
  normalize(raw: RawHardwarePayload): NormalizedEventInput | null;
}

export const SENSOR_ADAPTER_REGISTRY: Record<DeviceType, SensorAdapterSpec> = {
  touch_sensor: {
    type: "touch_sensor",
    displayName: "Touch Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Bedroom",
    supportedCategories: ["wake_up", "daily_movement", "kitchen_activity"],
    limitations: [
      "Detects capacitive touch / tap press only (e.g., bedside or wall button).",
      "Does not identify who pressed the pad or infer medical status.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["ESP32 HTTP Webhook", "Raspberry Pi / Python", "Home Assistant / MQTT Bridge"],
  },
  ir_sensor: {
    type: "ir_sensor",
    displayName: "IR Proximity / Beam Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Hallway",
    supportedCategories: ["room_transition", "daily_movement", "kitchen_activity", "bathroom_visit"],
    limitations: [
      "Detects line-of-sight beam breaks or close proximity only.",
      "Cannot distinguish residents from guests, pets, or medication intake.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["ESP32 HTTP Webhook", "Arduino + Bridge", "Raspberry Pi / Python"],
  },
  ultrasonic_sensor: {
    type: "ultrasonic_sensor",
    displayName: "Ultrasonic Distance Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Living Room",
    supportedCategories: ["daily_movement", "sleep_rest", "bathroom_visit", "room_transition"],
    limitations: [
      "Measures range distance (e.g., HC-SR04 near bed/chair/doorway).",
      "Soft surfaces or moving objects can cause occasional noise readings.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["ESP32 HTTP Webhook", "Raspberry Pi / Python", "MQTT Local Bridge"],
  },
  fall_detector: {
    type: "fall_detector",
    displayName: "Fall Detector (Non-Camera)",
    tier: "prototype_simulated",
    defaultRoom: "Bathroom",
    supportedCategories: ["inactivity_alert"],
    limitations: [
      "Accepts explicit IMU/radar hardware alerts only (never cameras).",
      "Creates a high-priority human check-in alert; never dials emergency services automatically.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["ESP32 / IMU Webhook", "mmWave Local Gateway", "REST API (X-Device-Key)"],
  },
  pir_motion: {
    type: "pir_motion",
    displayName: "PIR Motion Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Living Room",
    supportedCategories: [
      "daily_movement",
      "room_transition",
      "kitchen_activity",
      "bathroom_visit",
      "wake_up",
    ],
    limitations: [
      "Detects coarse motion/presence only.",
      "Cannot identify specific objects, guests vs residents, or medication intake.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Zigbee", "Matter over Thread", "Z-Wave", "MQTT bridge"],
  },
  door_contact: {
    type: "door_contact",
    displayName: "Door Contact Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Front Door",
    supportedCategories: ["room_transition", "bathroom_visit"],
    limitations: [
      "Detects open/close transitions only.",
      "Does not verify which person crossed the doorway.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Zigbee", "Matter", "BLE Mesh"],
  },
  fridge_contact: {
    type: "fridge_contact",
    displayName: "Refrigerator Contact Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Kitchen",
    supportedCategories: ["refrigerator_interaction", "meal_preparation"],
    limitations: [
      "Detects door opening duration, not actual food consumption or nutrition.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Zigbee", "Matter", "MQTT bridge"],
  },
  smart_plug: {
    type: "smart_plug",
    displayName: "Smart Plug (Appliance Power)",
    tier: "prototype_simulated",
    defaultRoom: "Kitchen",
    supportedCategories: ["kitchen_activity", "meal_preparation"],
    limitations: [
      "Detects power draw signature (e.g., kettle/microwave), not meal consumption.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Matter", "Wi-Fi local MQTT", "Zigbee"],
  },
  bed_pressure: {
    type: "bed_pressure",
    displayName: "Under-Mattress Bed Sensor",
    tier: "prototype_simulated",
    defaultRoom: "Bedroom",
    supportedCategories: ["sleep_rest", "wake_up", "inactivity_alert"],
    limitations: [
      "In-bed presence does not guarantee sleep quality or distinguish quiet reading from sleep.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["BLE Local Gateway", "Wi-Fi Webhook", "MQTT"],
  },
  medication_dispenser: {
    type: "medication_dispenser",
    displayName: "Smart Medication Dispenser",
    tier: "prototype_simulated",
    defaultRoom: "Kitchen",
    supportedCategories: ["medication_routine"],
    limitations: [
      "Records compartment opening only; does not confirm ingestion.",
      "Requires explicit medication_log consent scope.",
    ],
    requiredConsentScope: "medication_log",
    protocolOptions: ["Signed REST Webhook", "Manual Consent Entry"],
  },
  lidar_room: {
    type: "lidar_room",
    displayName: "LiDAR Room Sensing",
    tier: "future_hardware",
    defaultRoom: "Living Room",
    supportedCategories: ["daily_movement", "room_transition", "inactivity_alert"],
    limitations: [
      "Future optional adapter — no physical hardware connected in MVP.",
      "Designed for camera-free depth silhouettes processed on-edge.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Edge MQTT", "gRPC local gateway"],
  },
  uwb_radar: {
    type: "uwb_radar",
    displayName: "UWB / mmWave Radar",
    tier: "future_hardware",
    defaultRoom: "Bedroom",
    supportedCategories: ["sleep_rest", "daily_movement", "inactivity_alert"],
    limitations: [
      "Future optional adapter — requires regulatory review before clinical use.",
      "Camera-free RF sensing; raw waveforms stay on local edge node.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Edge REST/HTTPS", "MQTT TLS"],
  },
  floor_vibration: {
    type: "floor_vibration",
    displayName: "Floor Vibration Sensor",
    tier: "future_hardware",
    defaultRoom: "Hallway",
    supportedCategories: ["daily_movement", "room_transition"],
    limitations: [
      "Future optional adapter — experimental gait/step cadence source.",
      "Sensitive to pets, appliances, and building vibration.",
    ],
    requiredConsentScope: "routine_monitoring",
    protocolOptions: ["Local Edge MQTT", "WebSocket TLS"],
  },
};

export interface FutureInteroperabilityContract {
  id: string;
  domain: string;
  name: string;
  standard: string;
  status: "contract_ready_not_connected";
  direction: "inbound" | "outbound" | "bidirectional";
  summary: string;
  endpointExample: string;
  guardrail: string;
}

export const FUTURE_INTEROP_CONTRACTS: FutureInteroperabilityContract[] = [
  {
    id: "smart_home_hub",
    domain: "Smart Home Platforms",
    name: "Matter / Home Assistant Local Bridge",
    standard: "JSON NormalizedEvent v1 over HTTPS/MQTT TLS",
    status: "contract_ready_not_connected",
    direction: "inbound",
    summary:
      "Maps generic contact, motion, and appliance power events into ElderCare's normalized schema without vendor lock-in.",
    endpointExample: "POST /api/events/ingest",
    guardrail: "Requires device registration and active resident consent token.",
  },
  {
    id: "ehr_fhir",
    domain: "Electronic Health Records",
    name: "HL7 FHIR R4 Observation & DocumentReference",
    standard: "FHIR R4 Bundle (read-only non-diagnostic summary)",
    status: "contract_ready_not_connected",
    direction: "outbound",
    summary:
      "Exports consented longitudinal routine summaries as structured clinician notes without making diagnostic assertions.",
    endpointExample: "GET /api/residents/:id/reports (export blueprint)",
    guardrail:
      "Not connected to live EHR/Medicare/insurance systems. Requires BAA, authorization, and regulatory review.",
  },
  {
    id: "notification_provider",
    domain: "Approved Notification Providers",
    name: "Webhook / Email / SMS Dispatch Adapter",
    standard: "Signed webhook payload with idempotency key",
    status: "contract_ready_not_connected",
    direction: "outbound",
    summary:
      "Optional delivery layer honoring caregiver quiet hours, escalation preferences, and positive check-in opt-in.",
    endpointExample: "Adapter interface: NotificationTransport.send(alert, prefs)",
    guardrail: "Prototype logs notifications in-app only; no live SMS/email is sent.",
  },
  {
    id: "emergency_response",
    domain: "Emergency Response Services",
    name: "Verified Care-Team Escalation Interface",
    standard: "Human-initiated escalation handoff packet",
    status: "contract_ready_not_connected",
    direction: "outbound",
    summary:
      "Prepares structured context if a caregiver explicitly chooses to contact an external responder.",
    endpointExample: "Not active — manual human confirmation required",
    guardrail:
      "ElderCare never automatically dials emergency services or unlocks doors.",
  },
];
