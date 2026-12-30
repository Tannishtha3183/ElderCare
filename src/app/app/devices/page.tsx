"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Battery,
  BookOpen,
  Check,
  Copy,
  Cpu,
  KeyRound,
  Layers,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Trash2,
  Wifi,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Button,
  Card,
  ClinicalCautionBanner,
  EmptyState,
  LoadingState,
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import { DEVICE_TYPE_LABELS, formatDateTime } from "@/lib/utils";
import { ROOMS, type DeviceType } from "@/lib/types";

const ATTACHABLE_OPTIONS: Array<{ type: DeviceType; label: string; hint: string }> = [
  { type: "touch_sensor", label: "Touch Sensor", hint: "Bedside / wall tap check-in (e.g., TTP223)" },
  { type: "ir_sensor", label: "IR Sensor", hint: "Doorway / corridor beam break or proximity" },
  { type: "ultrasonic_sensor", label: "Ultrasonic Sensor", hint: "Distance / bed / chair presence (e.g., HC-SR04)" },
  { type: "fall_detector", label: "Fall Detector (Non-Camera)", hint: "IMU / mmWave trigger -> human check-in alert" },
  { type: "pir_motion", label: "PIR Motion Sensor", hint: "Room movement (e.g., HC-SR501)" },
  { type: "door_contact", label: "Door Contact Sensor", hint: "Main door / bathroom door open-close" },
  { type: "fridge_contact", label: "Fridge Door Sensor", hint: "Kitchen fridge door transitions" },
  { type: "smart_plug", label: "Smart Plug (Kettle/Stove)", hint: "Appliance power draw cue" },
  { type: "bed_pressure", label: "Under-Bed Rest Pad", hint: "In-bed presence pressure sensor" },
  { type: "medication_dispenser", label: "Smart Pillbox", hint: "Explicit lid opening log (consent required)" },
];

interface DeviceRow {
  id: string;
  name: string;
  deviceType: DeviceType;
  room: string;
  status: string;
  connectionState: string;
  lastEventAt: string | null;
  batteryPct: number | null;
  dataQualityPct: number;
  enabled: boolean;
  manufacturerSpec: string;
  isFutureAdapter: boolean;
  isAttachedHardware: boolean;
  apiKeyPrefix: string | null;
  capabilities: {
    limitations?: string[];
    protocols?: string[];
    requiredConsentScope?: string;
  };
  resident: { name: string; code: string };
}

interface ContractRow {
  id: string;
  domain: string;
  name: string;
  standard: string;
  direction: string;
  summary: string;
  endpointExample: string;
  guardrail: string;
}

interface ProvisionedKeyBundle {
  deviceName: string;
  deviceType: DeviceType;
  room: string;
  apiKey: string;
  endpoint: string;
  samplePayload: Record<string, unknown>;
}

function buildSnippets(bundle: ProvisionedKeyBundle) {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:3000";
  const url = `${origin}${bundle.endpoint}`;
  const json = JSON.stringify(bundle.samplePayload);
  const prettyJson = JSON.stringify(bundle.samplePayload, null, 2);

  const pyPayload = prettyJson
    .replace(/\btrue\b/g, "True")
    .replace(/\bfalse\b/g, "False")
    .replace(/\bnull\b/g, "None");

  return {
    curl: `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Device-Key: ${bundle.apiKey}" \\\n  -d '${json}'`,
    python: `import requests\n\nURL = "${url}"\nHEADERS = {\n    "Content-Type": "application/json",\n    "X-Device-Key": "${bundle.apiKey}",\n}\npayload = ${pyPayload}\n\nr = requests.post(URL, json=payload, headers=HEADERS, timeout=10)\nprint(r.status_code, r.json())`,
    esp32: `// ESP32 Arduino sketch snippet (WiFi.h + HTTPClient.h)\nHTTPClient http;\nhttp.begin("${url}");\nhttp.addHeader("Content-Type", "application/json");\nhttp.addHeader("X-Device-Key", "${bundle.apiKey}");\nint code = http.POST(${JSON.stringify(json)});\nSerial.println(code);\nhttp.end();`,
  };
}

function defaultPayloadForTest(deviceType: DeviceType) {
  if (deviceType === "touch_sensor") return { eventType: "touch_pressed", activityCategory: "wake_up", confidence: 0.98 };
  if (deviceType === "ir_sensor") return { eventType: "ir_beam_triggered", activityCategory: "room_transition", confidence: 0.95 };
  if (deviceType === "ultrasonic_sensor") return { eventType: "ultrasonic_presence", activityCategory: "daily_movement", confidence: 0.93, metadata: { distanceCm: 48 } };
  if (deviceType === "fall_detector") return { eventType: "fall_detected", activityCategory: "inactivity_alert", durationSeconds: 180, confidence: 0.96 };
  if (deviceType === "door_contact") return { eventType: "door_opened", activityCategory: "room_transition", confidence: 0.97 };
  if (deviceType === "fridge_contact") return { eventType: "fridge_opened", activityCategory: "refrigerator_interaction", confidence: 0.96 };
  if (deviceType === "smart_plug") return { eventType: "appliance_power_on", activityCategory: "meal_preparation", confidence: 0.96 };
  if (deviceType === "bed_pressure") return { eventType: "bed_occupancy_changed", activityCategory: "sleep_rest", confidence: 0.95 };
  if (deviceType === "medication_dispenser") return { eventType: "dispenser_opened", activityCategory: "medication_routine", confidence: 0.99 };
  return { eventType: "motion_detected", activityCategory: "daily_movement", confidence: 0.94 };
}

export default function DevicesPage() {
  const { user, selectedResident, refreshKey, refreshAll, notify } = useApp();
  const { t } = useLanguage();
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [tab, setTab] = useState<"attached" | "active" | "future" | "interop">("attached");
  const [showAttachForm, setShowAttachForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Attach form state
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<DeviceType>("touch_sensor");
  const [newRoom, setNewRoom] = useState<string>("Bedroom");
  const [newProtocol, setNewProtocol] = useState("ESP32 Wi-Fi HTTP");
  const [submitting, setSubmitting] = useState(false);

  // One-time key display
  const [keyBundle, setKeyBundle] = useState<ProvisionedKeyBundle | null>(null);
  const [codeTab, setCodeTab] = useState<"curl" | "esp32" | "python">("curl");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!selectedResident) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/devices?residentId=${selectedResident.id}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = await res.json();
        setDevices(d.devices ?? []);
        setContracts(d.interoperabilityContracts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedResident]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const copyText = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      notify("Could not copy automatically — please select and copy.", "error");
    }
  };

  const handleAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentId: selectedResident.id,
          name: newName,
          deviceType: newType,
          room: newRoom,
          protocol: newProtocol,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Unable to attach sensor.", "error");
        return;
      }
      setKeyBundle({
        deviceName: d.device.name,
        deviceType: d.device.deviceType,
        room: d.device.room,
        apiKey: d.apiKey,
        endpoint: d.webhookEndpoint,
        samplePayload: d.samplePayload,
      });
      setNewName("");
      setShowAttachForm(false);
      setTab("attached");
      await load();
      notify(`${d.device.name} attached! Copy its one-time device key below.`);
    } catch {
      notify("Network error while attaching sensor.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRotateKey = async (dev: DeviceRow) => {
    setBusyId(dev.id);
    try {
      const res = await fetch(`/api/devices/${dev.id}/rotate-key`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Failed to rotate key.", "error");
        return;
      }
      setKeyBundle({
        deviceName: dev.name,
        deviceType: dev.deviceType,
        room: dev.room,
        apiKey: d.apiKey,
        endpoint: "/api/events/ingest",
        samplePayload: defaultPayloadForTest(dev.deviceType),
      });
      await load();
      notify(`New key generated for ${dev.name}. Old key no longer works.`);
    } catch {
      notify("Network error while rotating key.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (dev: DeviceRow) => {
    setBusyId(dev.id);
    try {
      const res = await fetch(`/api/devices/${dev.id}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Failed to remove sensor.", "error");
        return;
      }
      await load();
      await refreshAll();
      notify(`${dev.name} removed.`);
    } catch {
      notify("Network error while removing sensor.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleSendTestSignal = async (dev: DeviceRow) => {
    if (!selectedResident) return;
    setBusyId(dev.id);
    try {
      const sample = defaultPayloadForTest(dev.deviceType);
      const res = await fetch("/api/events/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: `TEST-${dev.id.slice(-5)}-${Date.now()}`,
          residentId: selectedResident.id,
          deviceId: dev.id,
          timestamp: new Date().toISOString(),
          eventType: sample.eventType,
          activityCategory: sample.activityCategory,
          sourceDevice: dev.name,
          sourceType: dev.deviceType,
          room: dev.room,
          durationSeconds: "durationSeconds" in sample ? sample.durationSeconds : 60,
          confidence: sample.confidence,
          provenance: "consented_integration",
          consentScope:
            dev.deviceType === "medication_dispenser"
              ? "medication_log"
              : "routine_monitoring",
          metadata: "metadata" in sample ? sample.metadata : { testPing: true },
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.rejected?.[0]?.errors?.[0] ?? d.error ?? "Test signal rejected.", "error");
        return;
      }
      await load();
      await refreshAll();
      notify(`Test signal received from ${dev.name}! Daily Routine and Alerts updated.`);
    } catch {
      notify("Network error while sending test signal.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const toggleDevice = async (dev: DeviceRow) => {
    setBusyId(dev.id);
    try {
      const res = await fetch(`/api/devices/${dev.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !dev.enabled }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Cannot toggle sensor.", "error");
        return;
      }
      await load();
      await refreshAll();
      notify(`${dev.name} ${!dev.enabled ? "enabled" : "disabled"}.`);
    } catch {
      notify("Network error while updating sensor.", "error");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState />;
  if (!selectedResident) {
    return (
      <EmptyState
        icon={<Cpu className="h-5 w-5" />}
        title="No family profile connected yet"
        description="Connect a family profile before attaching sensors."
      />
    );
  }

  const attachedDevices = devices.filter((d) => d.isAttachedHardware);
  const liveOnlineCount = attachedDevices.filter((d) => d.enabled && Boolean(d.lastEventAt)).length;
  const simulatedDevices = devices.filter((d) => !d.isAttachedHardware && !d.isFutureAdapter);
  const futureDevices = devices.filter((d) => d.isFutureAdapter);
  const snippets = keyBundle ? buildSnippets(keyBundle) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.homeSensors")}
        title={t("page.devices.title")}
        description={
          liveOnlineCount > 0
            ? t("dev.liveDesc", { count: liveOnlineCount })
            : t("page.devices.desc")
        }
        actions={
          <>
            <a
              href="/sensor-connection-steps.md"
              target="_blank"
              rel="noopener noreferrer"
              download="ElderCare-Sensor-Connection-Steps.md"
            >
              <Button size="sm" variant="outline">
                <BookOpen className="h-3.5 w-3.5" />
                {t("dev.connectionGuide")}
              </Button>
            </a>
            {liveOnlineCount > 0 ? (
              <Badge variant="sage">
                <Wifi className="h-3 w-3" />
                {t("dev.statusOnline")} ({liveOnlineCount})
              </Badge>
            ) : (
              <SimulatedBadge />
            )}
            {user.role !== "clinician" ? (
              <Button size="sm" variant="primary" onClick={() => setShowAttachForm((v) => !v)}>
                <Plus className="h-3.5 w-3.5" />
                {t("dev.attachSensor")}
              </Button>
            ) : null}
          </>
        }
      />

      {/* Attach New Physical Sensor Form */}
      {showAttachForm ? (
        <Card className="p-6 editorial-paper border-ec-sand space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-ec-teak">
              {t("dev.attachTitle", { name: selectedResident.name })}
            </h2>
            <p className="text-sm text-ec-muted">
              {t("dev.attachDesc")}
            </p>
          </div>
          <form onSubmit={handleAttach} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div className="space-y-1.5">
              <label htmlFor="sensor-name" className="text-xs font-semibold text-ec-teak block">
                {t("dev.sensorName")}
              </label>
              <input
                id="sensor-name"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Bathroom Fall Detector"
                className="w-full h-10 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sensor-type" className="text-xs font-semibold text-ec-teak block">
                {t("dev.sensorType")}
              </label>
              <select
                id="sensor-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value as DeviceType)}
                className="w-full h-10 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
              >
                {ATTACHABLE_OPTIONS.map((opt) => (
                  <option key={opt.type} value={opt.type}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sensor-room" className="text-xs font-semibold text-ec-teak block">
                {t("dev.room")}
              </label>
              <select
                id="sensor-room"
                value={newRoom}
                onChange={(e) => setNewRoom(e.target.value)}
                className="w-full h-10 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
              >
                {ROOMS.map((rm) => (
                  <option key={rm} value={rm}>
                    {rm}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sensor-proto" className="text-xs font-semibold text-ec-teak block">
                {t("dev.bridge")}
              </label>
              <select
                id="sensor-proto"
                value={newProtocol}
                onChange={(e) => setNewProtocol(e.target.value)}
                className="w-full h-10 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
              >
                <option value="ESP32 Wi-Fi HTTP">ESP32 / Arduino (Wi-Fi HTTP)</option>
                <option value="Raspberry Pi / Python">Raspberry Pi (Python)</option>
                <option value="Home Assistant / MQTT Bridge">Home Assistant / MQTT Bridge</option>
                <option value="Custom HTTPS Webhook">Custom HTTPS Webhook</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-ec-muted">
                {ATTACHABLE_OPTIONS.find((o) => o.type === newType)?.hint}
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAttachForm(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? t("common.loading") : t("dev.attachSubmit")}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      ) : null}

      {/* One-Time Device Key & Ready Code Snippets */}
      {keyBundle && snippets ? (
        <Card className="p-6 border-ec-terracotta/50 bg-ec-surface-pure space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <Badge variant="amber">
                <KeyRound className="h-3 w-3" />
                {t("dev.keyBanner")}
              </Badge>
              <h2 className="font-display text-lg font-semibold text-ec-teak">
                {t("dev.readyToConnect", {
                  name: keyBundle.deviceName,
                  type: DEVICE_TYPE_LABELS[keyBundle.deviceType],
                })}
              </h2>
              <p className="text-xs text-ec-muted">
                {t("dev.keyHint")}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setKeyBundle(null)}>
              {t("dev.done")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-ec-bg border border-ec-border p-3">
            <code className="text-xs font-mono text-ec-teak break-all flex-1">
              {keyBundle.apiKey}
            </code>
            <Button size="sm" variant="primary" onClick={() => copyText(keyBundle.apiKey, "key")}>
              {copiedField === "key" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedField === "key" ? t("dev.copied") : t("dev.copyKey")}
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex gap-1.5">
                {(["curl", "esp32", "python"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setCodeTab(k)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      codeTab === k
                        ? "bg-ec-teak text-ec-bg"
                        : "bg-ec-sand-soft text-ec-teak"
                    }`}
                  >
                    {k === "esp32" ? "ESP32 / Arduino" : k === "python" ? "Python / Pi" : "curl"}
                  </button>
                ))}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText(snippets[codeTab], codeTab)}
              >
                {copiedField === codeTab ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedField === codeTab ? t("dev.copied") : t("dev.copySnippet")}
              </Button>
            </div>
            <pre className="rounded-xl bg-[#2C2018] text-[#F7F1E6] p-4 text-[11px] overflow-x-auto leading-relaxed">
              {snippets[codeTab]}
            </pre>
          </div>
        </Card>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-ec-border pb-3">
        {[
          ["attached", `${t("dev.tabAttached")} (${attachedDevices.length})`],
          ["active", `${t("dev.tabActive")} (${simulatedDevices.length})`],
          ["future", `${t("dev.tabFuture")} (${futureDevices.length})`],
          ["interop", `${t("dev.tabInterop")} (${contracts.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k as typeof tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              tab === k
                ? "bg-ec-teak text-ec-bg"
                : "bg-ec-surface border border-ec-border text-ec-muted hover:text-ec-teak"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Attached Physical Hardware Tab */}
      {tab === "attached" ? (
        attachedDevices.length === 0 ? (
          <EmptyState
            icon={<Wifi className="h-5 w-5" />}
            title={t("dev.emptyTitle")}
            description={t("dev.emptyDesc")}
            action={
              user.role !== "clinician" ? (
                <Button size="sm" variant="primary" onClick={() => setShowAttachForm(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  {t("dev.attachFirst")}
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {attachedDevices.map((d) => (
              <Card key={d.id} className="p-5 flex flex-col justify-between gap-4 border-ec-sand">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="h-9 w-9 rounded-xl bg-ec-tulsi-soft text-ec-tulsi-dark flex items-center justify-center shrink-0">
                      <Wifi className="h-4.5 w-4.5" />
                    </div>
                    <Badge
                      variant={
                        !d.enabled
                          ? "outline"
                          : d.lastEventAt
                            ? "sage"
                            : "amber"
                      }
                    >
                      {!d.enabled
                        ? t("dev.statusDisabled")
                        : d.lastEventAt
                          ? t("dev.statusOnline")
                          : t("dev.statusAwaiting")}
                    </Badge>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-ec-teak">{d.name}</h3>
                    <p className="text-xs text-ec-muted">
                      {DEVICE_TYPE_LABELS[d.deviceType]} · {d.room}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-ec-border">
                    <div>
                      <span className="text-ec-muted block">{t("dev.lastSignal")}</span>
                      <span className="font-medium text-ec-ink">
                        {d.lastEventAt ? formatDateTime(d.lastEventAt) : t("dev.notReceived")}
                      </span>
                    </div>
                    <div>
                      <span className="text-ec-muted block">{t("dev.deviceKey")}</span>
                      <span className="font-mono text-[10px] text-ec-teak">
                        {d.apiKeyPrefix ?? "—"}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-ec-muted block">{t("dev.bridge")}</span>
                      <span className="font-medium text-ec-ink">{d.manufacturerSpec}</span>
                    </div>
                  </div>
                </div>

                {user.role !== "clinician" ? (
                  <div className="space-y-2 pt-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === d.id || !d.enabled}
                      onClick={() => handleSendTestSignal(d)}
                      className="w-full"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {t("dev.sendTest")}
                    </Button>
                    <div className="grid grid-cols-3 gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === d.id}
                        onClick={() => handleRotateKey(d)}
                        title="Rotate device key"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === d.id}
                        onClick={() => toggleDevice(d)}
                      >
                        {d.enabled ? t("dev.pause") : t("dev.turnOn")}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === d.id}
                        onClick={() => handleRemove(d)}
                        title="Remove sensor"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            ))}
          </div>
        )
      ) : null}

      {/* Sample Simulated Adapters Tab */}
      {tab === "active" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {simulatedDevices.map((d) => (
            <Card key={d.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="h-9 w-9 rounded-lg bg-ec-sage-soft text-ec-forest flex items-center justify-center shrink-0">
                    <Cpu className="h-4.5 w-4.5" />
                  </div>
                  <Badge variant={d.enabled ? "teal" : "outline"}>
                    {d.enabled ? "Sample · Active" : "Disabled"}
                  </Badge>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ec-forest">{d.name}</h3>
                  <p className="text-[11px] text-ec-muted">
                    {DEVICE_TYPE_LABELS[d.deviceType]} · {d.room}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-ec-border">
                  <div>
                    <span className="text-ec-muted block">Last event</span>
                    <span className="font-medium text-ec-ink">
                      {d.lastEventAt ? formatDateTime(d.lastEventAt) : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-ec-muted block">Quality</span>
                    <span className="font-medium text-ec-ink">{d.dataQualityPct}% (sim)</span>
                  </div>
                  <div>
                    <span className="text-ec-muted block">Battery</span>
                    <span className="font-medium text-ec-ink inline-flex items-center gap-1">
                      <Battery className="h-3 w-3 text-ec-teal" />
                      {d.batteryPct !== null ? `${d.batteryPct}%` : "Plugged in"}
                    </span>
                  </div>
                </div>
              </div>
              {user.role !== "clinician" ? (
                <Button
                  size="sm"
                  variant={d.enabled ? "outline" : "primary"}
                  disabled={busyId === d.id}
                  onClick={() => toggleDevice(d)}
                  className="w-full"
                >
                  {d.enabled ? "Pause sensor" : "Enable sensor"}
                </Button>
              ) : null}
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "future" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {futureDevices.map((d) => (
            <Card key={d.id} className="p-5 bg-ec-bg/70 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="h-9 w-9 rounded-lg bg-white border border-ec-border text-ec-teal flex items-center justify-center">
                  <Radio className="h-4.5 w-4.5" />
                </div>
                <Badge variant="outline">Planned · Not Connected</Badge>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ec-forest">{d.name}</h3>
                <p className="text-[11px] text-ec-muted">
                  {DEVICE_TYPE_LABELS[d.deviceType]} · {d.room}
                </p>
              </div>
              <div className="space-y-1.5 text-[11px] text-ec-muted">
                <div className="flex flex-wrap gap-1">
                  {(d.capabilities.protocols ?? []).map((p) => (
                    <Badge key={p} variant="neutral" className="text-[10px]">
                      {p}
                    </Badge>
                  ))}
                </div>
                {(d.capabilities.limitations ?? []).map((l) => (
                  <p key={l} className="text-[10px] leading-snug">• {l}</p>
                ))}
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "interop" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contracts.map((c) => (
            <Card key={c.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-ec-teal" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ec-muted">
                    {c.domain}
                  </span>
                </div>
                <Badge variant="amber">Contract Ready</Badge>
              </div>
              <h3 className="font-display text-base font-semibold text-ec-forest">{c.name}</h3>
              <p className="text-xs text-ec-ink leading-relaxed">{c.summary}</p>
              <p className="text-[11px] text-[#785116] bg-ec-amber-soft/60 border border-[#DFC798] rounded-lg px-3 py-2">
                {c.guardrail}
              </p>
            </Card>
          ))}
        </div>
      ) : null}

      <ClinicalCautionBanner />
    </div>
  );
}
