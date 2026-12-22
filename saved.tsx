import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getSaved, getSavedVideos } from "@/lib/server/api";
import { AppShell } from "@/components/shell";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/saved")({ component: SavedPage });

function SavedPage() {
  const saved = useQuery({ queryKey: ["saved"], queryFn: () => getSaved() });
  const shorts = useQuery({ queryKey: ["saved-videos"], queryFn: () => getSavedVideos() });

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="font-display text-3xl font-medium tracking-tight">Saved</h1>
        <p className="mt-1 text-sm text-muted">Posts and shorts you want to keep.</p>
        {saved.isPending ? (
          <div className="mt-6 grid grid-cols-3 gap-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square" />
            ))}
          </div>
        ) : saved.data?.length ? (
          <div className="mt-6 grid grid-cols-3 gap-1">
            {saved.data.map((p) => (
              <Link
                key={p.id}
                to="/p/$postId"
                params={{ postId: String(p.id) }}
                className="aspect-square overflow-hidden rounded-lg bg-surface"
              >
                <img src={p.mediaUrls[0]} alt="" className="size-full object-cover" />
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-muted">No posts saved yet.</p>
        )}
        <h2 className="mt-8 text-sm font-medium">Saved shorts</h2>
        {shorts.data?.length ? (
          <div className="mt-3 grid grid-cols-3 gap-1">
            {shorts.data.map((video) => (
              <Link
                key={video.id}
                to="/watch/$videoId"
                params={{ videoId: String(video.id) }}
                className="aspect-[3/4] overflow-hidden bg-surface"
              >
                <img src={video.thumbnailUrl} alt="" className="size-full object-cover" />
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Save a short from the bookmark on Shorts.</p>
        )}
      </div>
    </AppShell>
  );
}
