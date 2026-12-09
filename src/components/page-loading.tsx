import { Skeleton } from "@/components/ui";

/**
 * Re-exported as `loading.tsx` from every route folder under (app).
 * It has to live in each page's own segment: a boundary in the shared layout is
 * already mounted during page-to-page navigation, so it wouldn't show.
 */
export default function PageLoading() {
  return <Skeleton />;
}
