// Uji lokal NextAuth dengan tiruan PostgreSQL dan Resend. Tidak memuat .env atau membuka koneksi.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { can } from "../lib/permissions";
import { decisionSchema, registrationSchema } from "../lib/pengguna/registration-schema";
import { startRegistration, verifyRegistration, decideRegistration } from "../lib/pengguna/registration-repo";
import { notifyDecision } from "../lib/security/email-verification";
import { getDb } from "../lib/db";

const base = "http://localhost:3000";
Object.assign(process.env, {
  DATABASE_URL: "postgres://localhost/unused?sslmode=disable",
  AUTH_URL: base, AUTH_TRUST_HOST: "true", AUTH_SECRET: randomBytes(32).toString("hex"),
  EMAIL_FROM: "spbe@example.test", RESEND_API_KEY: "mock",
});
const password = randomBytes(16).toString("hex");
const account = {
  id: "test", email: "operator@example.test", name: "Operator", role: "operator_opd",
  password_hash: await bcrypt.hash(password, 12), email_verified_at: null as Date | null,
};
const input = registrationSchema.parse({
  email: account.email, name: account.name, phone: "081234567890", nip: "", jobTitle: "Analis",
  opdId: "aaaaaaaa-aaaa-4aaa-baaa-aaaaaaaaaaaa", password, confirm: password, role: "superadmin",
});
assert.ok(!("role" in input));
assert.equal(registrationSchema.safeParse({ ...input, confirm: "lain" }).success, false);
assert.equal(registrationSchema.safeParse({ ...input, password: "abc", confirm: "abc" }).success, false);
assert.equal(can.manageAccess({ role: "operator_opd", perms: ["users"] }), false);
assert.equal(can.manageAccess({ role: "superadmin", perms: ["users"] }), true);

let sessions = 0;
let deliveries = 0;
let code = "";
let hash = "";
let status = "";
let active = false;
let failDelivery = true;
let cooldown = false;
const db = getDb()!;
const query = async (sql: string, values: string[] = []) => {
  if (sql.includes("from users where email=")) return { rows: active ? [{ ...account }] : [] };
  if (sql.includes("insert into rate_limits")) {
    const sending = values[0].startsWith("signup:cooldown:");
    const hits = sending && cooldown ? 2 : 1;
    if (sending) cooldown = true;
    return { rows: [{ hits, retry: 1 }] };
  }
  if (sql.includes("delete from rate_limits") && values[0]?.startsWith("signup:cooldown:")) cooldown = false;
  if (sql.includes("select 1 from architecture_periods")) return { rowCount: Number(values[0] === "periode") };
  if (sql.includes("select 1 from (select o.id")) return { rowCount: Number(!active && status !== "submitted") };
  if (sql.includes("insert into account_requests")) {
    assert.ok(await bcrypt.compare(password, values[7]));
    hash = values[8];
    status = "unverified";
  } else if (sql.includes("returning status")) {
    if (status !== "unverified") return { rows: [] };
    if (values[1] === hash) status = "submitted";
    return { rows: [{ status }] };
  } else if (sql.includes("for update")) {
    return { rows: status === "submitted" ? [{ email: account.email }] : [] };
  } else if (sql.includes("insert into users")) {
    assert.equal(status, "submitted");
    assert.equal(values[1], "operator_opd");
    active = true;
  } else if (sql.includes("set status=$2")) {
    status = values[1];
  } else if (sql.includes("insert into sessions")) {
    assert.ok(active);
    sessions++;
  } else if (!/begin|rollback|commit|delete from (rate_limits|sessions|account_requests)|insert into auth_events|update users set last_login_at/.test(sql)) {
    throw new Error("Query tak terduga");
  }
  return { rowCount: 1 };
};
db.query = query as typeof db.query;
Object.assign(db, { connect: async () => ({ query, release() {} }) });

globalThis.fetch = async (url, init) => {
  assert.equal(url, "https://api.resend.com/emails");
  const mail = JSON.parse(String(init?.body));
  assert.deepEqual(mail.to, [account.email]);
  code = mail.text.match(/\b\d{6}\b/)?.[0] ?? "";
  deliveries++;
  return new Response(null, { status: failDelivery ? 503 : 200 });
};

const { handlers } = await import("../auth");
async function attempt(fields: Record<string, string> = {}) {
  const csrf = await handlers.GET(new NextRequest(base + "/api/auth/csrf"));
  const { csrfToken } = await csrf.json();
  const response = await handlers.POST(new NextRequest(base + "/api/auth/callback/credentials", {
    method: "POST",
    headers: { cookie: csrf.headers.getSetCookie().map((line) => line.split(";")[0]).join("; ") },
    body: new URLSearchParams({ csrfToken, email: account.email, password, period: "periode", ...fields }),
  }));
  const location = new URL(response.headers.get("location")!, base);
  if (response.headers.getSetCookie().some((line) => line.includes("spbe.sid="))) return "login";
  return location.searchParams.get("code");
}

assert.ok("error" in await startRegistration(input, "unknown"));
failDelivery = false;
const first = await startRegistration(input, "unknown");
assert.ok(first.id && hash && hash !== code);
assert.equal(decisionSchema.safeParse({ id: first.id, decision: "approve", role: "superadmin" }).success, false);
assert.equal(decisionSchema.safeParse({ id: first.id, decision: "reject", reason: " " }).success, false);
assert.ok("error" in await startRegistration(input, "unknown"));
assert.equal(await verifyRegistration(first.id, code === "000000" ? "999999" : "000000"), false);
const approve = (id: string) => decideRegistration({ id, decision: "approve", role: "operator_opd" }, "admin");
await assert.rejects(approve(first.id));
assert.equal(await verifyRegistration(first.id, code), true);
assert.equal(await verifyRegistration(first.id, code), false);
assert.equal(await attempt(), "credentials");
await decideRegistration({ id: first.id, decision: "reject", reason: "Perbaiki jabatan" }, "admin");
assert.equal(await attempt(), "credentials");
cooldown = false;
const second = await startRegistration(input, "unknown");
assert.ok(second.id && second.id !== first.id);
assert.ok(await verifyRegistration(second.id, code));
assert.equal(await approve(second.id), account.email);
await assert.rejects(approve(second.id));
assert.equal(sessions, 0);
await notifyDecision(account.email, null);
const beforeLogin = deliveries;
assert.equal(await attempt({ password: "salah" }), "credentials");
assert.equal(await attempt({ period: "invalid" }), "credentials");
assert.equal(await attempt(), "login");
assert.equal(await attempt(), "login");
assert.equal(sessions, 2);
assert.equal(deliveries, beforeLogin);
console.log("OK — OTP saat daftar, penolakan, pengajuan ulang, persetujuan, dan login tanpa OTP");
