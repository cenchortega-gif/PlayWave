import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getVideos } from "@/lib/server/api";
import { AppShell } from "@/components/shell";
import { VideoCard } from "@/components/video-card";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/watch/")({ component: WatchHome });

function WatchHome() {
  const videos = useQuery({ queryKey: ["videos"], queryFn: () => getVideos() });
  const list = videos.data ?? [];
  const featured = list[0];
  const rest = list.slice(1);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6">
          <h1 className="font-display text-3xl font-medium tracking-tight">Watch</h1>
          <p className="mt-1 text-sm text-muted">Films from the people you follow — unhurried, full frame.</p>
        </div>
        {videos.isPending ? (
          <Skeleton className="aspect-video w-full rounded-2xl" />
        ) : featured ? (
          <VideoCard video={featured} />
        ) : (
          <p className="text-sm text-muted">No films yet.</p>
        )}
        <h2 className="mb-4 mt-10 text-sm font-medium uppercase tracking-wider text-subtle">Trending</h2>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((v) => (
            <VideoCard key={v.id} video={v} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
