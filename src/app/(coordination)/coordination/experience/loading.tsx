import { PageSkeleton } from "@/components/page-skeleton";

// Only on pages that never call notFound(): streaming fixes the HTTP status to 200.
export default function Loading() {
  return <PageSkeleton />;
}
