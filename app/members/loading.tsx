import { PageSkeleton } from "@/components/PageSkeleton";

// Shown instantly on navigation while the page's data loads.
export default function Loading() {
  return <PageSkeleton title="Members" />;
}
