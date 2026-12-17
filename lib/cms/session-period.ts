import { sessionHash, SESSION_MAX_AGE_SEC } from "@/lib/security/session";
import { cookies } from "next/headers";

const key = "spbe.cms-period";
const prefix = (sid?: string) => sessionHash("cms-period:" + (sid ?? "demo")) + ".";

/** Preferensi tampilan terikat ke satu sesi. Hak akses tetap berasal dari actor di server. */
export async function readPeriodChoice(sid?: string) {
  const value = (await cookies()).get(key)?.value;
  const session = prefix(sid);
  return value?.startsWith(session) ? value.slice(session.length) : undefined;
}

export async function clearPeriodChoice() {
  (await cookies()).delete(key);
}

export async function savePeriodChoice(period: string, sid?: string) {
  (await cookies()).set(key, prefix(sid) + period, {
    maxAge: SESSION_MAX_AGE_SEC,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP !== "true",
    path: "/",
  });
}
