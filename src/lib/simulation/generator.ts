import type {
  ActivityCategory,
  DeviceType,
  ScenarioId,
} from "@/lib/types";

/**
 * Deterministic seeded PRNG (Mulberry32) so identical resident+scenario+seed
 * ALWAYS produces reproducible synthetic events, baselines, anomalies, and LOTAR scores.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.round(randRange(rng, min, max));
}

export interface ResidentSimulationProfile {
  code: string;
  baseWakeMinute: number; // e.g., 405 = 06:45 AM
  weekendWakeOffsetMin: number; // e.g., +35 min on weekends
  baseSleepMinute: number; // e.g., 1335 = 10:15 PM
  breakfastOffsetMin: number;
  lunchMinute: number;
  teaMinute: number;
  dinnerMinute: number;
  baseBathroomVisits: number;
  baseMovementEvents: number;
  baseMedicationEvents: number;
  timezone: string;
}

export const RESIDENT_SIM_PROFILES: Record<string, ResidentSimulationProfile> = {
  "RES-01": {
    code: "RES-01",
    baseWakeMinute: 405, // 06:45 AM early bird
    weekendWakeOffsetMin: 30,
    baseSleepMinute: 1320, // 10:00 PM
    breakfastOffsetMin: 28,
    lunchMinute: 755, // 12:35 PM
    teaMinute: 960, // 4:00 PM
    dinnerMinute: 1140, // 7:00 PM
    baseBathroomVisits: 5,
    baseMovementEvents: 10,
    baseMedicationEvents: 2,
    timezone: "Asia/Kolkata",
  },
  "RES-02": {
    code: "RES-02",
    baseWakeMinute: 480, // 08:00 AM moderate routine
    weekendWakeOffsetMin: 25,
    baseSleepMinute: 1365, // 10:45 PM
    breakfastOffsetMin: 35,
    lunchMinute: 800, // 1:20 PM
    teaMinute: 1005, // 4:45 PM
    dinnerMinute: 1190, // 7:50 PM
    baseBathroomVisits: 6,
    baseMovementEvents: 9,
    baseMedicationEvents: 2,
    timezone: "Asia/Kolkata",
  },
  "RES-03": {
    code: "RES-03",
    baseWakeMinute: 555, // 09:15 AM late riser
    weekendWakeOffsetMin: 40,
    baseSleepMinute: 1410, // 11:30 PM
    breakfastOffsetMin: 40,
    lunchMinute: 855, // 2:15 PM
    teaMinute: 1050, // 5:30 PM
    dinnerMinute: 1230, // 8:30 PM
    baseBathroomVisits: 5,
    baseMovementEvents: 8,
    baseMedicationEvents: 1,
    timezone: "Asia/Kolkata",
  },
};

export interface SimulatedDeviceRef {
  id: string;
  deviceType: DeviceType;
  name: string;
  room: string;
}

export interface GeneratedSensorEventRow {
  eventId: string;
  residentId: string;
  deviceId: string | null;
  timestamp: Date;
  localDate: string;
  minuteOfDay: number;
  bucket5Min: number;
  eventType: string;
  activityCategory: ActivityCategory;
  sourceDevice: string;
  sourceType: DeviceType;
  room: string;
  durationSeconds: number;
  confidence: number;
  provenance: "simulated";
  consentScope: "routine_monitoring" | "medication_log";
  scenarioTag: ScenarioId;
  metadataJson: string;
}

function getTimezoneOffsetMinutes(localDate: string, timezone: string): number {
  try {
    const [y, m, d] = localDate.split("-").map(Number);
    const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(probe);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
    const tzUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
    return Math.round((tzUtc - probe.getTime()) / 60000);
  } catch {
    return 330; // fallback IST (+05:30)
  }
}

function makeUtcDateFromLocal(
  localDate: string,
  minuteOfDay: number,
  timezone = "Asia/Kolkata"
): Date {
  const [y, m, d] = localDate.split("-").map(Number);
  const clampedMin = Math.max(0, Math.min(1439, Math.round(minuteOfDay)));
  const hh = Math.floor(clampedMin / 60);
  const mm = clampedMin % 60;
  const offsetMin = getTimezoneOffsetMinutes(localDate, timezone);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - offsetMin * 60 * 1000;
  return new Date(utcMs);
}

function addDaysStr(anchorDate: string, deltaDays: number): string {
  const [y, m, d] = anchorDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function findDevice(
  devices: SimulatedDeviceRef[],
  type: DeviceType,
  preferredRoom?: string
): SimulatedDeviceRef | undefined {
  if (preferredRoom) {
    const exact = devices.find(
      (d) => d.deviceType === type && d.room === preferredRoom
    );
    if (exact) return exact;
  }
  return devices.find((d) => d.deviceType === type);
}

/**
 * Generates `totalDays` (default 30) ending on `endLocalDate` (default "2026-12-30").
 * All events are explicitly stamped `provenance: "simulated"`.
 */
export function generateSyntheticEventsForScenario(params: {
  residentId: string;
  residentCode: string;
  scenario: ScenarioId;
  seed: number;
  devices: SimulatedDeviceRef[];
  totalDays?: number;
  endLocalDate?: string;
  timezone?: string;
}): GeneratedSensorEventRow[] {
  const {
    residentId,
    residentCode,
    scenario,
    seed,
    devices,
    totalDays = 30,
    endLocalDate = "2026-12-30",
    timezone,
  } = params;

  const profile =
    RESIDENT_SIM_PROFILES[residentCode] ?? RESIDENT_SIM_PROFILES["RES-01"];
  const effectiveTimezone = timezone ?? profile.timezone;
  const scenarioOffset = {
    normal_routine: 11,
    delayed_routine: 23,
    repeated_activity: 37,
    gradual_decline: 53,
    unexpected_inactivity: 71,
  }[scenario];
  const rng = mulberry32(seed + scenarioOffset * 997);
  const rows: GeneratedSensorEventRow[] = [];
  let seq = 1;

  const pushEvent = (opts: {
    localDate: string;
    minuteOfDay: number;
    eventType: string;
    category: ActivityCategory;
    deviceType: DeviceType;
    room: string;
    durationSeconds: number;
    confidence?: number;
    consentScope?: "routine_monitoring" | "medication_log";
    note?: string;
  }) => {
    const dev = findDevice(devices, opts.deviceType, opts.room);
    const minClamped = Math.max(0, Math.min(1439, Math.round(opts.minuteOfDay)));
    const timestamp = makeUtcDateFromLocal(opts.localDate, minClamped, effectiveTimezone);
    rows.push({
      eventId: `SIM-${residentCode}-${scenario}-${opts.localDate}-${String(seq++).padStart(4, "0")}`,
      residentId,
      deviceId: dev?.id ?? null,
      timestamp,
      localDate: opts.localDate,
      minuteOfDay: minClamped,
      bucket5Min: Math.min(287, Math.floor(minClamped / 5)),
      eventType: opts.eventType,
      activityCategory: opts.category,
      sourceDevice: dev?.name ?? `${opts.room} ${opts.deviceType}`,
      sourceType: opts.deviceType,
      room: opts.room,
      durationSeconds: opts.durationSeconds,
      confidence: opts.confidence ?? Number(randRange(rng, 0.86, 0.98).toFixed(2)),
      provenance: "simulated",
      consentScope: opts.consentScope ?? "routine_monitoring",
      scenarioTag: scenario,
      metadataJson: JSON.stringify({
        simulated: true,
        scenario,
        note: opts.note ?? "Synthetic demonstration event",
      }),
    });
  };

  for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
    const localDate = addDaysStr(endLocalDate, dayIdx - (totalDays - 1));
    const [y, m, d] = localDate.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const isWeekend = dow === 0 || dow === 6;
    const isToday = dayIdx === totalDays - 1;
    const daysFromEnd = totalDays - 1 - dayIdx;

    // Progressive drift factor strictly for gradual_decline across the final 15 days
    const declineProgress =
      scenario === "gradual_decline" && daysFromEnd < 15
        ? (15 - daysFromEnd) / 15 // 0.067 .. 1.0
        : 0;

    let wakeMin =
      profile.baseWakeMinute +
      (isWeekend ? profile.weekendWakeOffsetMin : 0) +
      randInt(rng, -14, 14) +
      Math.round(declineProgress * 78);

    if (scenario === "delayed_routine" && isToday) {
      wakeMin += 108; // clear isolated delayed wake-up today
    }

    // Wake-up sequence
    pushEvent({
      localDate,
      minuteOfDay: wakeMin,
      eventType: "bed_exit",
      category: "wake_up",
      deviceType: "bed_pressure",
      room: "Bedroom",
      durationSeconds: 30,
      note:
        scenario === "delayed_routine" && isToday
          ? "Simulated delayed morning wake-up"
          : "Simulated bed exit / wake-up",
    });

    // Morning transition + bathroom visit
    pushEvent({
      localDate,
      minuteOfDay: wakeMin + randInt(rng, 4, 10),
      eventType: "hallway_motion",
      category: "room_transition",
      deviceType: "pir_motion",
      room: "Hallway",
      durationSeconds: 45,
    });
    pushEvent({
      localDate,
      minuteOfDay: wakeMin + randInt(rng, 8, 16),
      eventType: "bathroom_entry",
      category: "bathroom_visit",
      deviceType: "pir_motion",
      room: "Bathroom",
      durationSeconds: randInt(rng, 240, 540),
    });

    // Morning meals & kitchen activity (attenuated during gradual decline)
    const skipBreakfast = declineProgress > 0.6 && rng() < 0.7;
    if (!skipBreakfast) {
      const bfMin = wakeMin + profile.breakfastOffsetMin + randInt(rng, -8, 12);
      pushEvent({
        localDate,
        minuteOfDay: bfMin,
        eventType: "fridge_open",
        category: "refrigerator_interaction",
        deviceType: "fridge_contact",
        room: "Kitchen",
        durationSeconds: randInt(rng, 18, 45),
      });
      pushEvent({
        localDate,
        minuteOfDay: bfMin + 3,
        eventType: "kettle_power_on",
        category: "meal_preparation",
        deviceType: "smart_plug",
        room: "Kitchen",
        durationSeconds: randInt(rng, 180, 420),
      });
      pushEvent({
        localDate,
        minuteOfDay: bfMin + 6,
        eventType: "kitchen_presence",
        category: "kitchen_activity",
        deviceType: "pir_motion",
        room: "Kitchen",
        durationSeconds: randInt(rng, 480, 960),
      });
    }

    // Explicit smart medication dispenser event (separate consent scope!)
    if (profile.baseMedicationEvents >= 1 && !(declineProgress > 0.75 && rng() < 0.5)) {
      pushEvent({
        localDate,
        minuteOfDay: wakeMin + 55 + randInt(rng, -5, 10),
        eventType: "dispenser_compartment_opened",
        category: "medication_routine",
        deviceType: "medication_dispenser",
        room: "Kitchen",
        durationSeconds: 15,
        consentScope: "medication_log",
        note: "Simulated explicit dispenser compartment opening (does not verify ingestion)",
      });
    }

    // Midday lunch
    const skipLunch = declineProgress > 0.4 && rng() < declineProgress * 0.8;
    if (!skipLunch && !(scenario === "unexpected_inactivity" && isToday)) {
      const lunchMin = profile.lunchMinute + randInt(rng, -18, 18) + Math.round(declineProgress * 30);
      pushEvent({
        localDate,
        minuteOfDay: lunchMin,
        eventType: "fridge_open",
        category: "refrigerator_interaction",
        deviceType: "fridge_contact",
        room: "Kitchen",
        durationSeconds: randInt(rng, 22, 60),
      });
      pushEvent({
        localDate,
        minuteOfDay: lunchMin + 4,
        eventType: "appliance_power_on",
        category: "meal_preparation",
        deviceType: "smart_plug",
        room: "Kitchen",
        durationSeconds: randInt(rng, 300, 720),
      });
      pushEvent({
        localDate,
        minuteOfDay: lunchMin + 10,
        eventType: "kitchen_presence",
        category: "kitchen_activity",
        deviceType: "pir_motion",
        room: "Kitchen",
        durationSeconds: randInt(rng, 600, 1200),
      });
    }

    // Afternoon tea cue
    if (declineProgress < 0.55 && !(scenario === "unexpected_inactivity" && isToday)) {
      const teaMin = profile.teaMinute + randInt(rng, -15, 15);
      pushEvent({
        localDate,
        minuteOfDay: teaMin,
        eventType: "kettle_power_on",
        category: "kitchen_activity",
        deviceType: "smart_plug",
        room: "Kitchen",
        durationSeconds: 210,
      });
    }

    // Dinner
    const skipDinner = declineProgress > 0.55 && rng() < declineProgress * 0.7;
    if (!skipDinner && !(scenario === "unexpected_inactivity" && isToday)) {
      const dinMin = profile.dinnerMinute + randInt(rng, -20, 20) + Math.round(declineProgress * 25);
      pushEvent({
        localDate,
        minuteOfDay: dinMin,
        eventType: "fridge_open",
        category: "refrigerator_interaction",
        deviceType: "fridge_contact",
        room: "Kitchen",
        durationSeconds: randInt(rng, 25, 55),
      });
      pushEvent({
        localDate,
        minuteOfDay: dinMin + 5,
        eventType: "appliance_power_on",
        category: "meal_preparation",
        deviceType: "smart_plug",
        room: "Kitchen",
        durationSeconds: randInt(rng, 420, 960),
      });
      pushEvent({
        localDate,
        minuteOfDay: dinMin + 12,
        eventType: "kitchen_presence",
        category: "kitchen_activity",
        deviceType: "pir_motion",
        room: "Kitchen",
        durationSeconds: randInt(rng, 700, 1300),
      });
    }

    // Evening medication event
    if (profile.baseMedicationEvents >= 2 && !(scenario === "unexpected_inactivity" && isToday)) {
      pushEvent({
        localDate,
        minuteOfDay: profile.dinnerMinute + 35 + randInt(rng, -8, 12),
        eventType: "dispenser_compartment_opened",
        category: "medication_routine",
        deviceType: "medication_dispenser",
        room: "Kitchen",
        durationSeconds: 15,
        consentScope: "medication_log",
      });
    }

    // Front door brief outing on ~60% of normal days
    if (declineProgress < 0.3 && rng() < 0.6 && !(scenario === "unexpected_inactivity" && isToday)) {
      const outingMin = wakeMin + randInt(rng, 180, 260);
      pushEvent({
        localDate,
        minuteOfDay: outingMin,
        eventType: "door_opened",
        category: "room_transition",
        deviceType: "door_contact",
        room: "Front Door",
        durationSeconds: 18,
      });
    }

    // Daily movement events spread between wake and sleep
    let moveCount = Math.max(
      2,
      Math.round(profile.baseMovementEvents * (1 - declineProgress * 0.58)) +
        randInt(rng, -1, 2)
    );
    if (scenario === "unexpected_inactivity" && isToday) {
      moveCount = 2; // only morning before stillness
    }
    const spanStart = wakeMin + 45;
    const spanEnd =
      scenario === "unexpected_inactivity" && isToday
        ? Math.min(profile.baseSleepMinute - 60, wakeMin + 120)
        : profile.baseSleepMinute - 45;
    const step = Math.max(25, (spanEnd - spanStart) / Math.max(1, moveCount));
    for (let i = 0; i < moveCount; i++) {
      const mMin = Math.round(spanStart + i * step + randInt(rng, -12, 12));
      const room = i % 3 === 0 ? "Hallway" : "Living Room";
      pushEvent({
        localDate,
        minuteOfDay: mMin,
        eventType: i % 2 === 0 ? "living_room_presence" : "hallway_walk",
        category: i % 3 === 0 ? "room_transition" : "daily_movement",
        deviceType: "pir_motion",
        room,
        durationSeconds: randInt(rng, 90, 600),
      });
    }

    // Regular bathroom visits across the day
    const bathCount = Math.max(
      2,
      profile.baseBathroomVisits - 1 + randInt(rng, -1, 1)
    );
    for (let b = 0; b < bathCount; b++) {
      const bMin =
        wakeMin +
        110 +
        Math.round(((profile.baseSleepMinute - wakeMin - 180) / Math.max(1, bathCount)) * b) +
        randInt(rng, -15, 15);
      if (scenario === "unexpected_inactivity" && isToday && bMin > wakeMin + 120) {
        continue;
      }
      pushEvent({
        localDate,
        minuteOfDay: bMin,
        eventType: "bathroom_entry",
        category: "bathroom_visit",
        deviceType: "pir_motion",
        room: "Bathroom",
        durationSeconds: randInt(rng, 180, 480),
      });
    }

    // Repeated activity cluster strictly for `repeated_activity` scenario on today
    if (scenario === "repeated_activity" && isToday) {
      const clusterBase = wakeMin + 240; // ~midday
      const offsets = [0, 14, 28, 41, 56, 70];
      for (let k = 0; k < offsets.length; k++) {
        pushEvent({
          localDate,
          minuteOfDay: clusterBase + offsets[k],
          eventType: "bathroom_repeat_visit",
          category: "bathroom_visit",
          deviceType: "pir_motion",
          room: "Bathroom",
          durationSeconds: randInt(rng, 120, 260),
          note: "Simulated repeated activity cluster event",
        });
        if (k % 2 === 0) {
          pushEvent({
            localDate,
            minuteOfDay: clusterBase + offsets[k] + 2,
            eventType: "hallway_corroboration",
            category: "room_transition",
            deviceType: "pir_motion",
            room: "Hallway",
            durationSeconds: 30,
          });
        }
      }
    }

    // Explicit nighttime drift during gradual decline
    if (declineProgress > 0.45) {
      const nightCount = declineProgress > 0.75 ? 2 : 1;
      for (let n = 0; n < nightCount; n++) {
        pushEvent({
          localDate,
          minuteOfDay: 110 + n * 105 + randInt(rng, -15, 15),
          eventType: "nighttime_bathroom_visit",
          category: "bathroom_visit",
          deviceType: "pir_motion",
          room: "Bathroom",
          durationSeconds: randInt(rng, 180, 360),
        });
      }
    }

    // Explicit critical inactivity event for `unexpected_inactivity` scenario on today
    if (scenario === "unexpected_inactivity" && isToday) {
      pushEvent({
        localDate,
        minuteOfDay: wakeMin + 345, // ~5.7h after wake after >215 min of stillness
        eventType: "explicit_inactivity_threshold_breach",
        category: "inactivity_alert",
        deviceType: "bed_pressure",
        room: "Bedroom",
        durationSeconds: 215 * 60, // 215 min stillness
        confidence: 0.91,
        note: "EXPLICITLY SIMULATED critical inactivity event — human check-in required. Not an automatic fall/medical diagnosis.",
      });
    } else {
      // Sleep / bed entry event
      const sleepMin =
        profile.baseSleepMinute +
        randInt(rng, -16, 16) -
        Math.round(declineProgress * 22);
      pushEvent({
        localDate,
        minuteOfDay: sleepMin,
        eventType: "bed_entry_night",
        category: "sleep_rest",
        deviceType: "bed_pressure",
        room: "Bedroom",
        durationSeconds: 3600,
      });
    }
  }

  return rows;
}
