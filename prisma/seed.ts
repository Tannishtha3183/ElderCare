import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth/crypto";
import { SENSOR_ADAPTER_REGISTRY } from "../src/lib/ingestion/adapters";
import { applyScenarioToResident } from "../src/lib/pipeline";
import { CONSENT_SCOPES, type DeviceType, type ScenarioId } from "../src/lib/types";
import { CONSENT_SCOPE_META } from "../src/lib/utils";

const DEVICE_BLUEPRINT: Array<{
  deviceType: DeviceType;
  name: string;
  room: string;
  batteryPct: number | null;
  dataQualityPct: number;
  isFutureAdapter: boolean;
}> = [
  {
    deviceType: "bed_pressure",
    name: "Bedroom Under-Mattress Pad",
    room: "Bedroom",
    batteryPct: null,
    dataQualityPct: 97,
    isFutureAdapter: false,
  },
  {
    deviceType: "pir_motion",
    name: "Hallway PIR Presence",
    room: "Hallway",
    batteryPct: 86,
    dataQualityPct: 98,
    isFutureAdapter: false,
  },
  {
    deviceType: "pir_motion",
    name: "Bathroom PIR Presence",
    room: "Bathroom",
    batteryPct: 79,
    dataQualityPct: 95,
    isFutureAdapter: false,
  },
  {
    deviceType: "pir_motion",
    name: "Living Room PIR Presence",
    room: "Living Room",
    batteryPct: 91,
    dataQualityPct: 99,
    isFutureAdapter: false,
  },
  {
    deviceType: "pir_motion",
    name: "Kitchen PIR Presence",
    room: "Kitchen",
    batteryPct: 84,
    dataQualityPct: 97,
    isFutureAdapter: false,
  },
  {
    deviceType: "fridge_contact",
    name: "Refrigerator Door Contact",
    room: "Kitchen",
    batteryPct: 73,
    dataQualityPct: 96,
    isFutureAdapter: false,
  },
  {
    deviceType: "smart_plug",
    name: "Kettle / Appliance Smart Plug",
    room: "Kitchen",
    batteryPct: null,
    dataQualityPct: 99,
    isFutureAdapter: false,
  },
  {
    deviceType: "door_contact",
    name: "Front Entry Contact Sensor",
    room: "Front Door",
    batteryPct: 88,
    dataQualityPct: 98,
    isFutureAdapter: false,
  },
  {
    deviceType: "medication_dispenser",
    name: "Explicit Medication Dispenser Log",
    room: "Kitchen",
    batteryPct: 94,
    dataQualityPct: 99,
    isFutureAdapter: false,
  },
  // Future optional hardware adapters (NOT connected — contract-ready)
  {
    deviceType: "lidar_room",
    name: "LiDAR Room Depth Adapter (Planned)",
    room: "Living Room",
    batteryPct: null,
    dataQualityPct: 0,
    isFutureAdapter: true,
  },
  {
    deviceType: "uwb_radar",
    name: "UWB / mmWave Radar Adapter (Planned)",
    room: "Bedroom",
    batteryPct: null,
    dataQualityPct: 0,
    isFutureAdapter: true,
  },
  {
    deviceType: "floor_vibration",
    name: "Floor Vibration Adapter (Planned)",
    room: "Hallway",
    batteryPct: null,
    dataQualityPct: 0,
    isFutureAdapter: true,
  },
];

async function main() {
  const force = process.argv.includes("--force");
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && !force) {
    console.log("Database already seeded. Pass --force to reseed.");
    return;
  }

  console.log("Seeding ElderCare synthetic demonstration database...");

  // Clean existing rows when forcing
  if (force) {
    await prisma.auditLog.deleteMany();
    await prisma.invitation.deleteMany();
    await prisma.residentThresholdConfig.deleteMany();
    await prisma.deletionRequest.deleteMany();
    await prisma.reportRecord.deleteMany();
    await prisma.alert.deleteMany();
    await prisma.sensorEvent.deleteMany();
    await prisma.device.deleteMany();
    await prisma.consentSetting.deleteMany();
    await prisma.caregiverAssignment.deleteMany();
    await prisma.resident.deleteMany();
    await prisma.user.deleteMany();
    await prisma.systemConfig.deleteMany();
  }

  // 1. System Config singleton
  await prisma.systemConfig.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      robustZThreshold: 2.5,
      iqrMultiplier: 1.5,
      delayedWakeMinutes: 60,
      repeatedBurstWindowMin: 90,
      repeatedBurstMinCount: 4,
      lotarWindowDays: 15,
      minCorroborationSources: 2,
      aggregationIntervalMin: 5,
      showClinicalDisclaimer: true,
    },
    update: {},
  });

  // 2. Demo Users (synthetic local credentials — never real PII)
  const demoPass = hashPassword("ElderCareDemo!2026");
  const priya = await prisma.user.create({
    data: {
      email: "priya.caregiver@eldercare.demo",
      passwordHash: demoPass,
      name: "Priya Nair",
      role: "caregiver",
      title: "Primary Family Caregiver",
      phone: "+91-00000-10001",
      avatarInitials: "PN",
    },
  });

  const rohan = await prisma.user.create({
    data: {
      email: "rohan.family@eldercare.demo",
      passwordHash: demoPass,
      name: "Rohan Iyer",
      role: "caregiver",
      title: "Family Member",
      phone: "+91-00000-10002",
      avatarInitials: "RI",
    },
  });

  const drSharma = await prisma.user.create({
    data: {
      email: "dr.sharma@eldercare.demo",
      passwordHash: demoPass,
      name: "Dr. Ananya Sharma",
      role: "clinician",
      title: "Family Doctor",
      phone: "+91-00000-20001",
      avatarInitials: "AS",
    },
  });

  const lakshmiUser = await prisma.user.create({
    data: {
      email: "lakshmi.iyer@eldercare.demo",
      passwordHash: demoPass,
      name: "Lakshmi Iyer",
      role: "resident",
      title: "Older Adult",
      phone: "+91-00000-30001",
      avatarInitials: "LI",
    },
  });

  // Independent Household B primary caregiver (separate family)
  const sureshVerma = await prisma.user.create({
    data: {
      email: "suresh.verma@eldercare.demo",
      passwordHash: demoPass,
      name: "Suresh Verma",
      role: "caregiver",
      title: "Family Member (Home B)",
      phone: "+91-00000-40001",
      avatarInitials: "SV",
    },
  });

  // 4. Sample older adult profiles across separate homes
  const residentSpecs: Array<{
    code: string;
    householdId: string;
    name: string;
    age: number;
    pronouns: string;
    residenceType: string;
    notes: string;
    userId: string | null;
    scenario: ScenarioId;
    seed: number;
    baselinePref: Record<string, unknown>;
    consentsOverride?: Partial<Record<(typeof CONSENT_SCOPES)[number], boolean>>;
  }> = [
    {
      code: "RES-01",
      householdId: "household-iyer-kulkarni",
      name: "Lakshmi Iyer",
      age: 78,
      pronouns: "she/her",
      residenceType: "Ground-floor 2BHK home, Kochi",
      notes:
        "Early riser. Enjoys morning filter coffee, tending tulsi plants, afternoon rest, and quiet Sunday mornings.",
      userId: lakshmiUser.id,
      scenario: "normal_routine",
      seed: 202601,
      baselinePref: {
        preferredWakeWindow: "06:30 – 07:15",
        weekendWakeOffset: "+30 min",
        preferredSleepWindow: "21:45 – 22:30",
        quietHoursNote: "Afternoon rest 2:00 PM – 3:15 PM is normal.",
      },
    },
    {
      code: "RES-02",
      householdId: "household-iyer-kulkarni",
      name: "Rajesh Kulkarni",
      age: 83,
      pronouns: "he/him",
      residenceType: "Single-storey family home, Pune",
      notes:
        "Enjoys warm lunch and morning phone calls with family. Doctor sharing is turned off to show how privacy settings work.",
      userId: null,
      scenario: "delayed_routine",
      seed: 202602,
      baselinePref: {
        preferredWakeWindow: "07:45 – 08:25",
        weekendWakeOffset: "+25 min",
        preferredSleepWindow: "22:30 – 23:15",
        quietHoursNote: "Reads the newspaper in the living room after lunch.",
      },
      consentsOverride: {
        clinician_sharing: false,
      },
    },
    {
      code: "RES-03",
      householdId: "household-deshmukh",
      name: "Kamala Deshmukh",
      age: 74,
      pronouns: "she/her",
      residenceType: "Quiet courtyard home, Jaipur",
      notes:
        "Usually wakes past 9 AM and stays active in the evening. Shared with Dr. Ananya Sharma to show a 15-day routine change.",
      userId: null,
      scenario: "gradual_decline",
      seed: 202603,
      baselinePref: {
        preferredWakeWindow: "09:00 – 09:40",
        weekendWakeOffset: "+40 min",
        preferredSleepWindow: "23:15 – 23:55",
        quietHoursNote: "Dinner is usually after 8:15 PM.",
      },
    },
    {
      code: "RES-04",
      householdId: "household-verma",
      name: "Mohan Verma",
      age: 80,
      pronouns: "he/him",
      residenceType: "Garden home, Lucknow",
      notes:
        "Separate family home used to show that one household can never see another household's records.",
      userId: null,
      scenario: "repeated_activity",
      seed: 202604,
      baselinePref: {
        preferredWakeWindow: "07:15 – 08:00",
        weekendWakeOffset: "+20 min",
        preferredSleepWindow: "22:00 – 22:45",
        quietHoursNote: "Separate family home sample profile.",
      },
    },
  ];

  const createdResidents: Record<string, { id: string; code: string; name: string }> = {};

  for (const spec of residentSpecs) {
    const res = await prisma.resident.create({
      data: {
        householdId: spec.householdId,
        code: spec.code,
        userId: spec.userId,
        name: spec.name,
        age: spec.age,
        pronouns: spec.pronouns,
        timezone: "Asia/Kolkata",
        residenceType: spec.residenceType,
        notes: spec.notes,
        baselinePreferenceJson: JSON.stringify(spec.baselinePref),
        activeScenario: spec.scenario,
        activeContextJson: JSON.stringify([]),
        monitoringStatus: "active",
        dataRetentionDays: 90,
        simulationSeed: spec.seed,
      },
    });
    createdResidents[spec.code] = { id: res.id, code: res.code, name: res.name };

    // Isolated per-resident threshold config
    await prisma.residentThresholdConfig.create({
      data: { residentId: res.id },
    });

    // Consent settings for all 7 granular scopes
    for (const scope of CONSENT_SCOPES) {
      const granted = spec.consentsOverride?.[scope] ?? true;
      await prisma.consentSetting.create({
        data: {
          residentId: res.id,
          scope,
          granted,
          description: CONSENT_SCOPE_META[scope].description,
          updatedByUserId: spec.userId ?? priya.id,
        },
      });
    }

    // Sensor devices & future adapter stubs
    for (const d of DEVICE_BLUEPRINT) {
      const adapterSpec = SENSOR_ADAPTER_REGISTRY[d.deviceType];
      await prisma.device.create({
        data: {
          residentId: res.id,
          name: d.name,
          deviceType: d.deviceType,
          room: d.room,
          status: d.isFutureAdapter ? "planned_adapter" : "simulated",
          connectionState: d.isFutureAdapter ? "offline_planned" : "simulated_active",
          batteryPct: d.batteryPct,
          dataQualityPct: d.dataQualityPct,
          enabled: !d.isFutureAdapter,
          manufacturerSpec: `adapter:${d.deviceType}:v1`,
          capabilitiesJson: JSON.stringify({
            supportedCategories: adapterSpec.supportedCategories,
            limitations: adapterSpec.limitations,
            protocols: adapterSpec.protocolOptions,
            requiredConsentScope: adapterSpec.requiredConsentScope,
          }),
          isFutureAdapter: d.isFutureAdapter,
        },
      });
    }
  }

  // 4. Role & Relationship Assignments (proves RBAC + isolation!)
  // Priya (Primary Caregiver) is linked to Eleanor (RES-01) and Arthur (RES-02)
  await prisma.caregiverAssignment.createMany({
    data: [
      {
        userId: priya.id,
        residentId: createdResidents["RES-01"].id,
        relationship: "Daughter",
        accessRole: "primary_caregiver",
        canAcknowledgeAlerts: true,
        canEditSchedule: true,
      },
      {
        userId: priya.id,
        residentId: createdResidents["RES-02"].id,
        relationship: "Niece / Primary Contact",
        accessRole: "primary_caregiver",
        canAcknowledgeAlerts: true,
        canEditSchedule: true,
      },
      {
        userId: rohan.id,
        residentId: createdResidents["RES-01"].id,
        relationship: "Son",
        accessRole: "secondary_caregiver",
        canAcknowledgeAlerts: true,
        canEditSchedule: false,
        receivePositiveCheckIns: false,
      },
      // Dr. Chen (Clinician) is assigned to ALL three in DB,
      // but Arthur (RES-02) has clinician_sharing = false so RBAC blocks him cleanly!
      {
        userId: drSharma.id,
        residentId: createdResidents["RES-01"].id,
        relationship: "Family Doctor",
        accessRole: "clinician",
        canAcknowledgeAlerts: false,
        canEditSchedule: false,
        receivePositiveCheckIns: false,
      },
      {
        userId: drSharma.id,
        residentId: createdResidents["RES-02"].id,
        relationship: "Family Doctor",
        accessRole: "clinician",
        canAcknowledgeAlerts: false,
        canEditSchedule: false,
        receivePositiveCheckIns: false,
      },
      {
        userId: drSharma.id,
        residentId: createdResidents["RES-03"].id,
        relationship: "Family Doctor",
        accessRole: "clinician",
        canAcknowledgeAlerts: false,
        canEditSchedule: false,
        receivePositiveCheckIns: false,
      },
      {
        userId: priya.id,
        residentId: createdResidents["RES-03"].id,
        relationship: "Family Care Coordinator",
        accessRole: "primary_caregiver",
        canAcknowledgeAlerts: true,
        canEditSchedule: true,
      },
      {
        userId: sureshVerma.id,
        residentId: createdResidents["RES-04"].id,
        relationship: "Son",
        accessRole: "primary_caregiver",
        canAcknowledgeAlerts: true,
        canEditSchedule: true,
      },
    ],
  });

  // 5. Generate 30 days of synthetic events and run full AI pipeline for all 3 residents
  for (const spec of residentSpecs) {
    const id = createdResidents[spec.code].id;
    const result = await applyScenarioToResident(id, spec.scenario, {
      newSeed: spec.seed,
    });
    console.log(
      `  ✓ ${spec.code} (${spec.name}) [${spec.scenario}] → ${result?.summaries.length ?? 0} days, ${result?.anomalies.length ?? 0} anomalies, LOTAR: ${result?.lotar.classification ?? "n/a"}`
    );
  }

  // 6. Seed one sample clinician report for RES-03 and initial audit logs
  await prisma.reportRecord.create({
    data: {
      residentId: createdResidents["RES-03"].id,
      generatedByUserId: drSharma.id,
      reportType: "lotar_15_day",
      title: "15-Day Routine Summary - Kamala Deshmukh",
      periodStart: "2026-12-16",
      periodEnd: "2026-12-30",
      summaryJson: JSON.stringify({
        note: "Sample summary created with demo data. Generate a fresh report anytime for updated numbers.",
        nonDiagnostic: true,
      }),
    },
  });

    await prisma.auditLog.createMany({
    data: [
      {
        actorUserId: null,
        actorRole: "system",
        actorName: "ElderCare Setup",
        action: "SEED_SYNTHETIC_DEMO",
        resourceType: "system",
        outcome: "success",
        detailsJson: JSON.stringify({
          residentsSeeded: 4,
          households: 3,
          daysPerResident: 30,
          note: "All profiles and daily records are sample data.",
        }),
      },
      {
        actorUserId: null,
        actorRole: "resident",
        actorName: "Rajesh Kulkarni",
        action: "CONSENT_UPDATED",
        resourceType: "consent",
        residentId: createdResidents["RES-02"].id,
        outcome: "success",
        detailsJson: JSON.stringify({
          scope: "clinician_sharing",
          granted: false,
          reason: "Initial sample privacy preference (doctor sharing turned off).",
        }),
      },
    ],
  });

  console.log("ElderCare seed complete!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
