import { opdBook } from "@/lib/opd/directory";
import { OpdProvider } from "@/components/opd/opd-context";
import { opdDirectorySafe } from "@/lib/opd/repo";

/** Memasang direktori Perangkat Daerah (per periode) untuk komponen klien di bawahnya. */
export async function OpdScope({ children, period }: { period?: string | null; children: React.ReactNode }) {
  const directory = await opdDirectorySafe();
  const scoped = period ? { base: opdBook(directory).all(period), byPeriod: {} } : directory;
  return <OpdProvider directory={scoped}>{children}</OpdProvider>;
}
