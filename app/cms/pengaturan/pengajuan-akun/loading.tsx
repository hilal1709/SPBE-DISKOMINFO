import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div role="status" aria-label="Memuat pengajuan" className="grid gap-4">
    <Skeleton className="h-9 w-64 max-w-full" />
    <Skeleton className="h-72 w-full" />
  </div>;
}
