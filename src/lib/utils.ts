import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  ActivityCategory,
  AlertCategory,
  AlertSeverity,
  ConsentScope,
  ContextTag,
  DeviceType,
  LotarClassification,
  ScenarioId,
} from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinutesToClock(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return "—";
  }
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hrs = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  const suffix = hrs >= 12 ? "PM" : "AM";
  const hr12 = hrs % 12 === 0 ? 12 : hrs % 12;
  return `${hr12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function formatMinutesDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return "—";
  }
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h}h` : `${h}h ${r}m`;
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(iso: string | Date, timezone = "Asia/Kolkata"): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  try {
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
    });
  } catch {
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
}

export function getLocalDateParts(
  date: Date,
  timezone = "Asia/Kolkata"
): { localDate: string; minuteOfDay: number; dayOfWeek: number } {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      weekday: "short",
    });
    const parts = fmt.formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const hourNum = Number(get("hour")) % 24;
    const minNum = Number(get("minute"));
    const wdMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    return {
      localDate: `${get("year")}-${get("month")}-${get("day")}`,
      minuteOfDay: hourNum * 60 + minNum,
      dayOfWeek: wdMap[get("weekday")] ?? date.getUTCDay(),
    };
  } catch {
    const iso = date.toISOString();
    return {
      localDate: iso.slice(0, 10),
      minuteOfDay: date.getUTCHours() * 60 + date.getUTCMinutes(),
      dayOfWeek: date.getUTCDay(),
    };
  }
}

export const ACTIVITY_LABELS: Record<ActivityCategory, string> = {
  wake_up: "Waking up",
  sleep_rest: "Sleep & rest",
  kitchen_activity: "Kitchen visits",
  meal_preparation: "Making tea & meals",
  refrigerator_interaction: "Fridge opened",
  bathroom_visit: "Bathroom visit",
  room_transition: "Moving between rooms",
  daily_movement: "Walking around home",
  medication_routine: "Medicine box log",
  inactivity_alert: "Long quiet period",
};

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  touch_sensor: "Touch sensor",
  ir_sensor: "IR sensor",
  ultrasonic_sensor: "Ultrasonic sensor",
  fall_detector: "Fall detector",
  pir_motion: "Room movement sensor",
  door_contact: "Door sensor",
  fridge_contact: "Fridge door sensor",
  smart_plug: "Kettle / appliance plug",
  bed_pressure: "Under-bed rest pad",
  lidar_room: "Room depth sensor (planned)",
  uwb_radar: "Gentle room radar (planned)",
  floor_vibration: "Floor sensor (planned)",
  medication_dispenser: "Smart pillbox",
};

export const CONSENT_SCOPE_META: Record<
  ConsentScope,
  { label: string; description: string; requiredForCore: boolean }
> = {
  routine_monitoring: {
    label: "Daily routine summary",
    description:
      "Save simple daily events like wake-up time, tea, meals, and moving between rooms.",
    requiredForCore: true,
  },
  anomaly_analysis: {
    label: "Notice unusual days",
    description:
      "Compare today with your own normal day so big changes are spotted calmly.",
    requiredForCore: false,
  },
  lotar_trends: {
    label: "15-day pattern check",
    description:
      "Look back over 15 days to tell a one-day break apart from a slow, steady change.",
    requiredForCore: false,
  },
  caregiver_alerts: {
    label: "Updates for family",
    description:
      "Share gentle good-morning check-ins and unusual-day notes with your chosen family.",
    requiredForCore: false,
  },
  clinician_sharing: {
    label: "Share with your doctor",
    description:
      "Let your chosen doctor read simple routine summaries when you turn this on.",
    requiredForCore: false,
  },
  medication_log: {
    label: "Medicine box notes",
    description:
      "Only save medicine notes entered by you or a smart pillbox — never guessed from walking.",
    requiredForCore: false,
  },
  synthetic_simulation: {
    label: "Sample demo records",
    description:
      "Allow clearly marked sample records so you can try out scenarios without home sensors.",
    requiredForCore: false,
  },
};

export const SCENARIO_META: Record<
  ScenarioId,
  { label: string; shortLabel: string; description: string; highlight: string }
> = {
  normal_routine: {
    label: "Normal Day",
    shortLabel: "Normal day",
    description:
      "Follows their usual wake-up, tea, meals, and evening rest with no unusual changes.",
    highlight: "Calm good-morning note",
  },
  delayed_routine: {
    label: "Late Morning Start",
    shortLabel: "Late morning",
    description:
      "Woke up and visited the kitchen about 1 hour 45 minutes later than usual.",
    highlight: "One-day shift",
  },
  repeated_activity: {
    label: "Many Trips in a Row",
    shortLabel: "Repeated visits",
    description:
      "Six quick bathroom and hallway visits within 75 minutes — worth a kind check-in.",
    highlight: "Repeated pattern",
  },
  gradual_decline: {
    label: "Slow 15-Day Change",
    shortLabel: "15-day change",
    description:
      "Meals, kitchen visits, and walking slowly drop over 15 days while mornings start later.",
    highlight: "Worth a family call",
  },
  unexpected_inactivity: {
    label: "Long Quiet Period",
    shortLabel: "Long quiet spell",
    description:
      "A sample alert for a longer-than-usual quiet period during the daytime.",
    highlight: "Please check in",
  },
};

export const CONTEXT_TAG_LABELS: Record<ContextTag, string> = {
  long_shower: "Long bath or shower",
  meditation: "Prayer or quiet rest",
  visitors: "Guests at home",
  routine_change: "Planned change in day",
  travel: "Away from home",
  rest_day: "Rest day",
};

export const ALERT_CATEGORY_LABELS: Record<AlertCategory, string> = {
  critical_event: "Please check in",
  routine_deviation: "Different from usual",
  repeated_anomaly: "Repeated visits",
  long_term_trend: "15-day change",
  positive_check_in: "All well today",
};

export const SEVERITY_STYLES: Record<
  AlertSeverity,
  { bg: string; text: string; border: string; label: string }
> = {
  positive: {
    bg: "bg-[#E9EDE3]",
    text: "text-[#4E5B42]",
    border: "border-[#C7D1BA]",
    label: "Normal",
  },
  low: {
    bg: "bg-[#EFE6D5]",
    text: "text-[#5C4435]",
    border: "border-[#D8C2A0]",
    label: "Low",
  },
  medium: {
    bg: "bg-[#F6ECDA]",
    text: "text-[#785116]",
    border: "border-[#DFC798]",
    label: "Attention",
  },
  high: {
    bg: "bg-[#F3E2D9]",
    text: "text-[#7F3E28]",
    border: "border-[#DFB6A5]",
    label: "High",
  },
  critical: {
    bg: "bg-[#F1DDD4]",
    text: "text-[#782E1C]",
    border: "border-[#D7A28E]",
    label: "Urgent",
  },
};

export const LOTAR_LABELS: Record<LotarClassification, string> = {
  temporary_variation: "Normal day-to-day change",
  repeated_short_term_anomaly: "A few unusual days",
  persistent_behavioural_deviation: "Steady change over several days",
  potential_long_term_decline: "Gradual change — worth a family call",
};
