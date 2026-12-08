import {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminAddUserToGroupCommand,
  AdminGetUserCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const REGION = process.env.AWS_REGION ?? "ap-south-1";
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const TABLE_NAME = process.env.TABLE_NAME ?? "carelink-dev-data";
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD;

if (!USER_POOL_ID || !DEMO_PASSWORD) {
  console.error("Missing COGNITO_USER_POOL_ID or DEMO_SEED_PASSWORD env var");
  process.exit(1);
}

const cognito = new CognitoIdentityProviderClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }), {
  marshallOptions: { removeUndefinedValues: true },
});

async function ensureUser(email: string, fullName: string, group: string): Promise<string> {
  try {
    const existing = await cognito.send(
      new AdminGetUserCommand({ UserPoolId: USER_POOL_ID, Username: email })
    );
    const subAttr = existing.UserAttributes?.find((a) => a.Name === "sub")?.Value;
    if (subAttr) return subAttr;
  } catch {
    // User does not exist; create below
  }

  const created = await cognito.send(
    new AdminCreateUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
        { Name: "name", Value: fullName },
      ],
      MessageAction: "SUPPRESS",
    })
  );

  await cognito.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
      Password: DEMO_PASSWORD,
      Permanent: true,
    })
  );

  await cognito.send(
    new AdminAddUserToGroupCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
      GroupName: group,
    })
  );

  const sub = created.User?.Attributes?.find((a) => a.Name === "sub")?.Value;
  if (!sub) throw new Error(`No sub returned for ${email}`);
  return sub;
}

async function main() {
  const now = new Date().toISOString();

  // 1. Clinics
  const clinics = [
    {
      id: "clinic-alpha",
      name: "CareLink Alpha Clinic",
      city: "Mumbai",
      address: "101 Bandra West, Mumbai 400050",
      timezone: "Asia/Kolkata",
    },
    {
      id: "clinic-beta",
      name: "CareLink Beta Clinic",
      city: "Pune",
      address: "202 Koregaon Park, Pune 411001",
      timezone: "Asia/Kolkata",
    },
  ];

  for (const c of clinics) {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `CLINIC#${c.id}`,
          SK: "META",
          GSI1PK: `CITY#${c.city.toLowerCase()}`,
          GSI1SK: `CLINIC#${c.id}`,
          ...c,
          createdAt: now,
          version: 1,
        },
      })
    );
  }

  // 2. Users (Synthetic Demo Accounts)
  const platformAdminSub = await ensureUser(
    "platform.admin@carelink.demo",
    "Platform Admin (Demo)",
    "platform_admin"
  );
  const clinicAdminASub = await ensureUser(
    "admin.alpha@carelink.demo",
    "Alpha Clinic Admin (Demo)",
    "clinic_admin"
  );
  const clinicAdminBSub = await ensureUser(
    "admin.beta@carelink.demo",
    "Beta Clinic Admin (Demo)",
    "clinic_admin"
  );
  const doc1Sub = await ensureUser(
    "dr.meera@carelink.demo",
    "Dr. Meera Nair (Demo)",
    "doctor"
  );
  const doc2Sub = await ensureUser(
    "dr.arjun@carelink.demo",
    "Dr. Arjun Rao (Demo)",
    "doctor"
  );
  const doc3Sub = await ensureUser(
    "dr.kavya@carelink.demo",
    "Dr. Kavya Iyer (Demo)",
    "doctor"
  );
  const pat1Sub = await ensureUser(
    "patient.one@carelink.demo",
    "Aarav Demo Patient",
    "patient"
  );
  const pat2Sub = await ensureUser(
    "patient.two@carelink.demo",
    "Diya Demo Patient",
    "patient"
  );

  // Profiles
  const profiles = [
    { sub: platformAdminSub, email: "platform.admin@carelink.demo", fullName: "Platform Admin (Demo)", role: "platform_admin" },
    { sub: clinicAdminASub, email: "admin.alpha@carelink.demo", fullName: "Alpha Clinic Admin (Demo)", role: "clinic_admin" },
    { sub: clinicAdminBSub, email: "admin.beta@carelink.demo", fullName: "Beta Clinic Admin (Demo)", role: "clinic_admin" },
    { sub: doc1Sub, email: "dr.meera@carelink.demo", fullName: "Dr. Meera Nair (Demo)", role: "doctor" },
    { sub: doc2Sub, email: "dr.arjun@carelink.demo", fullName: "Dr. Arjun Rao (Demo)", role: "doctor" },
    { sub: doc3Sub, email: "dr.kavya@carelink.demo", fullName: "Dr. Kavya Iyer (Demo)", role: "doctor" },
    { sub: pat1Sub, email: "patient.one@carelink.demo", fullName: "Aarav Demo Patient", role: "patient" },
    { sub: pat2Sub, email: "patient.two@carelink.demo", fullName: "Diya Demo Patient", role: "patient" },
  ];

  for (const p of profiles) {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `USER#${p.sub}`,
          SK: "PROFILE",
          ...p,
          createdAt: now,
          updatedAt: now,
          version: 1,
        },
      })
    );
  }

  // Memberships
  const memberships = [
    { clinicId: "clinic-alpha", sub: clinicAdminASub, role: "clinic_admin" },
    { clinicId: "clinic-beta", sub: clinicAdminBSub, role: "clinic_admin" },
    { clinicId: "clinic-alpha", sub: doc1Sub, role: "doctor" },
    { clinicId: "clinic-alpha", sub: doc2Sub, role: "doctor" },
    { clinicId: "clinic-beta", sub: doc3Sub, role: "doctor" },
  ];

  for (const m of memberships) {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `CLINIC#${m.clinicId}`,
          SK: `MEMBER#${m.sub}`,
          GSI1PK: `USER#${m.sub}`,
          GSI1SK: `MEMBER#${m.clinicId}`,
          ...m,
          createdAt: now,
        },
      })
    );
  }

  // Doctors + Affiliations + Weekly Schedules
  const doctors = [
    {
      id: doc1Sub,
      fullName: "Dr. Meera Nair (Demo)",
      specialization: "General Medicine",
      city: "Mumbai",
      clinicId: "clinic-alpha",
      feeInr: 500,
      slotMinutes: 30,
      autoConfirm: true,
    },
    {
      id: doc2Sub,
      fullName: "Dr. Arjun Rao (Demo)",
      specialization: "Dermatology",
      city: "Mumbai",
      clinicId: "clinic-alpha",
      feeInr: 700,
      slotMinutes: 30,
      autoConfirm: false,
    },
    {
      id: doc3Sub,
      fullName: "Dr. Kavya Iyer (Demo)",
      specialization: "Pediatrics",
      city: "Pune",
      clinicId: "clinic-beta",
      feeInr: 600,
      slotMinutes: 30,
      autoConfirm: false,
    },
  ];

  const defaultWindows = [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    startTime: "09:00",
    endTime: "13:00",
  }));

  for (const d of doctors) {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `DOCTOR#${d.id}`,
          SK: "PROFILE",
          GSI2PK: `SPEC#${d.specialization.toLowerCase()}`,
          GSI2SK: `${d.fullName.toLowerCase()}#${d.id}`,
          id: d.id,
          fullName: d.fullName,
          specialization: d.specialization,
          city: d.city,
          clinicId: d.clinicId,
          feeInr: d.feeInr,
          autoConfirm: d.autoConfirm,
          verified: true,
          createdAt: now,
          version: 1,
        },
      })
    );

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `DOCTOR#${d.id}`,
          SK: `AFFIL#${d.clinicId}`,
          doctorId: d.id,
          clinicId: d.clinicId,
          feeInr: d.feeInr,
          slotMinutes: d.slotMinutes,
          autoConfirm: d.autoConfirm,
          timezone: "Asia/Kolkata",
        },
      })
    );

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `DOCTOR#${d.id}`,
          SK: `SCHED#${d.clinicId}`,
          doctorId: d.id,
          clinicId: d.clinicId,
          slotMinutes: d.slotMinutes,
          windows: defaultWindows,
          updatedAt: now,
        },
      })
    );
  }

  // Write local gitignored credentials file for demo use
  const outPath = join(process.cwd(), "..", ".env.seed.local");
  writeFileSync(
    outPath,
    [
      "# Synthetic Demo Accounts (gitignored)",
      `DEMO_PASSWORD=${DEMO_PASSWORD}`,
      `PLATFORM_ADMIN=platform.admin@carelink.demo`,
      `CLINIC_ADMIN_ALPHA=admin.alpha@carelink.demo`,
      `CLINIC_ADMIN_BETA=admin.beta@carelink.demo`,
      `DOCTOR_MEERA_AUTOCONFIRM=dr.meera@carelink.demo`,
      `DOCTOR_ARJUN=dr.arjun@carelink.demo`,
      `DOCTOR_KAVYA=dr.kavya@carelink.demo`,
      `PATIENT_ONE=patient.one@carelink.demo`,
      `PATIENT_TWO=patient.two@carelink.demo`,
    ].join("\n"),
    "utf-8"
  );

  console.log("Seed complete! Synthetic demo credentials written to .env.seed.local");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
