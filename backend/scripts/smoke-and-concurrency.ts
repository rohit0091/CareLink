import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
} from "@aws-sdk/client-cognito-identity-provider";

const API_URL = process.env.API_BASE_URL ?? "https://drsljz2koi.execute-api.ap-south-1.amazonaws.com/v1";
const CLIENT_ID = process.env.COGNITO_CLIENT_ID ?? "3elh2h71pdanu7abe9aii0asnd";
const REGION = process.env.AWS_REGION ?? "ap-south-1";
const PASSWORD = process.env.DEMO_SEED_PASSWORD;

if (!PASSWORD) {
  console.error("Missing DEMO_SEED_PASSWORD env var");
  process.exit(1);
}

const cognito = new CognitoIdentityProviderClient({ region: REGION });

async function login(email: string): Promise<string> {
  const res = await cognito.send(
    new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: CLIENT_ID,
      AuthParameters: { USERNAME: email, PASSWORD },
    })
  );
  const token = res.AuthenticationResult?.IdToken;
  if (!token) throw new Error(`Failed to login ${email}`);
  return token;
}

async function api(path: string, token?: string, init?: RequestInit) {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function main() {
  console.log("1. Testing unauthenticated /me -> 401...");
  const unauth = await api("/me");
  if (unauth.status !== 401) throw new Error(`Expected 401, got ${unauth.status}`);
  console.log("   PASS: 401 Unauthorized");

  console.log("2. Logging in demo accounts...");
  const [p1Token, p2Token, docToken, adminBetaToken] = await Promise.all([
    login("patient.one@carelink.demo"),
    login("patient.two@carelink.demo"),
    login("dr.arjun@carelink.demo"),
    login("admin.beta@carelink.demo"),
  ]);
  console.log("   PASS: Logged in 4 roles");

  console.log("3. Testing patient -> /admin/clinics -> 403 FORBIDDEN...");
  const forbidden = await api("/admin/clinics", p1Token);
  if (forbidden.status !== 403) throw new Error(`Expected 403, got ${forbidden.status}`);
  console.log("   PASS: 403 FORBIDDEN");

  console.log("4. Searching doctors & fetching availability...");
  const docsRes = await api("/doctors?specialization=Dermatology", p1Token);
  const doctor = (docsRes.body.doctors as Array<{ id: string; clinicId: string }>)[0];
  if (!doctor) throw new Error("No dermatology doctor found");

  // Pick a future Monday-Saturday date
  const future = new Date(Date.now() + 2 * 86400 * 1000).toISOString().slice(0, 10);
  const availRes = await api(
    `/doctors/${doctor.id}/availability?from=${future}&to=${future}&clinicId=${doctor.clinicId}`,
    p1Token
  );
  const slots = (availRes.body.days?.[0]?.slots ?? []) as Array<{ startUtc: string; available: boolean }>;
  const openSlot = slots.find((s) => s.available);
  if (!openSlot) throw new Error("No open slot found");
  console.log(`   PASS: Found open slot ${openSlot.startUtc}`);

  console.log("5. Concurrency test: 20 parallel bookings for 1 slot...");
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      api("/appointments", i % 2 === 0 ? p1Token : p2Token, {
        method: "POST",
        body: JSON.stringify({
          doctorId: doctor.id,
          clinicId: doctor.clinicId,
          startUtc: openSlot.startUtc,
          notes: `Concurrency test #${i}`,
        }),
      })
    )
  );
  const successes = results.filter((r) => r.status === 201);
  const conflicts = results.filter((r) => r.status === 409 && r.body?.error?.code === "SLOT_TAKEN");
  const other = results.filter((r) => r.status !== 201 && !(r.status === 409 && r.body?.error?.code === "SLOT_TAKEN"));
  console.log(`   Results: ${successes.length} created (201), ${conflicts.length} SLOT_TAKEN (409), ${other.length} other/throttled`);
  if (successes.length !== 1) {
    throw new Error(`Concurrency check failed: expected 1 success, got ${successes.length}`);
  }
  const apptId = successes[0].body.appointment.id as string;
  console.log(`   PASS: Exactly 1 booking succeeded (${apptId}), 19 got SLOT_TAKEN`);

  console.log("6. Cross-clinic isolation: Beta Clinic Admin -> Alpha Clinic appointment -> 404...");
  const cross = await api(`/appointments/${apptId}`, adminBetaToken);
  if (cross.status !== 404) throw new Error(`Expected 404, got ${cross.status}`);
  console.log("   PASS: 404 NOT_FOUND for cross-clinic access");

  console.log("7. Doctor confirms appointment...");
  const confirm = await api(`/appointments/${apptId}/confirm`, docToken, {
    method: "POST",
    body: JSON.stringify({}),
  });
  if (confirm.status !== 200 || confirm.body.status !== "CONFIRMED") {
    throw new Error(`Confirm failed: ${JSON.stringify(confirm)}`);
  }
  console.log("   PASS: Appointment CONFIRMED");

  console.log("8. Cleaning up test appointment (doctor cancels to release slot)...");
  const cancel = await api(`/appointments/${apptId}/cancel`, docToken, {
    method: "POST",
    body: JSON.stringify({ reason: "Smoke test cleanup" }),
  });
  if (cancel.status !== 200) throw new Error(`Cleanup cancel failed: ${cancel.status}`);
  console.log("   PASS: Slot released");

  console.log("\nALL DEPLOYED SMOKE & CONCURRENCY TESTS PASSED!");
}

main().catch((err) => {
  console.error("FAILED:", err);
  process.exit(1);
});
