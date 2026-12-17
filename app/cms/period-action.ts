"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { can, currentActor } from "@/lib/access";
import { fail, type ActionResult } from "@/lib/cms/result";
import { savePeriodChoice } from "@/lib/cms/session-period";
import { periodOptions } from "@/lib/probis/periods";

/** Mengganti tampilan sesi ini tanpa mengubah periode aktif sistem. */
export async function chooseCmsPeriod(input: string): Promise<ActionResult> {
  try {
    const actor = await currentActor();
    if (!can.managePeriods(actor)) throw new Error("Anda tidak dapat mengganti periode.");
    const parsed = z.string().trim().min(1).max(40).safeParse(input);
    if (!parsed.success || !(await periodOptions()).periods.includes(parsed.data)) {
      throw new Error("Periode tidak ditemukan.");
    }
    const session = await auth();
    await savePeriodChoice(parsed.data, session?.user.sid);
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
