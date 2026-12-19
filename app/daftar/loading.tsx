import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div className="grid min-h-svh place-items-center p-5" role="status" aria-label="Memuat formulir pendaftaran">
    <Skeleton className="h-[65svh] w-full max-w-xl rounded-2xl" />
  </div>;
}
