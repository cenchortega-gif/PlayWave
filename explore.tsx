import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Play } from "lucide-react";
import { getFeed, getVideos } from "@/lib/server/api";
import { AppShell } from "@/components/shell";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/explore")({ component: ExplorePage });

function ExplorePage() {
  const feed = useQuery({ queryKey: ["feed"], queryFn: () => getFeed() });
  const videos = useQuery({ queryKey: ["videos"], queryFn: () => getVideos() });

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-1 py-2 lg:px-6 lg:py-6">
        <div className="mx-2 mb-3 grid gap-2 sm:grid-cols-2 lg:mx-0">
          <Link to="/reels" className="flex items-center justify-between rounded-2xl bg-elevated px-4 py-3">
            <span>
              <span className="block text-sm font-medium">Shorts</span>
              <span className="text-xs text-muted">Full-screen clips, likes, and comments</span>
            </span>
            <Play className="size-5 text-muted" />
          </Link>
          <Link to="/watch" className="flex items-center justify-between rounded-2xl bg-elevated px-4 py-3">
            <span>
              <span className="block text-sm font-medium">Watch</span>
              <span className="text-xs text-muted">Longer films from the people you follow</span>
            </span>
            <Clapperboard className="size-5 text-muted" />
          </Link>
        </div>
        {feed.isPending ? (
          <div className="grid grid-cols-3 gap-0.5">
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square rounded-none" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-0.5">
            {(videos.data ?? []).map((v) => (
              <Link
                key={`v-${v.id}`}
                to="/watch/$videoId"
                params={{ videoId: String(v.id) }}
                className="relative block aspect-square overflow-hidden bg-surface"
              >
                <img src={v.thumbnailUrl} alt="" className="size-full object-cover" />
                <Play className="absolute right-2 top-2 size-4 fill-fg text-fg" />
              </Link>
            ))}
            {(feed.data ?? []).map((p) => (
              <Link
                key={`p-${p.id}`}
                to="/p/$postId"
                params={{ postId: String(p.id) }}
                className="relative block aspect-square overflow-hidden bg-surface"
              >
                <img src={p.mediaUrls[0] ?? "/media/posts/village.jpg"} alt="" className="size-full object-cover" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
