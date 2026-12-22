import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Radio, Users } from "lucide-react";
import { listLives, startLive } from "@/lib/server/realtime";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount } from "@/lib/utils";

export const Route = createFileRoute("/live/")({ component: LiveHome });

function LiveHome() {
  const navigate = useNavigate();
  const lives = useQuery({
    queryKey: ["lives"],
    queryFn: () => listLives(),
    refetchInterval: 5000,
  });
  const [title, setTitle] = useState("");
  const start = useMutation({
    mutationFn: () => startLive({ data: { title: title.trim() || "Live now" } }),
    onSuccess: (res) => {
      void navigate({ to: "/live/$sessionId", params: { sessionId: String(res.id) } });
    },
  });

  function onStart(e: FormEvent) {
    e.preventDefault();
    start.mutate();
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium tracking-tight">Live</h1>
            <p className="mt-1 text-sm text-muted">Watch a room, or open your camera and go live.</p>
          </div>
          <form onSubmit={onStart} className="flex w-full gap-2 sm:w-auto">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What are you sharing?"
              maxLength={80}
              className="sm:w-64"
            />
            <Button type="submit" disabled={start.isPending}>
              <Radio className="size-4" />
              Go live
            </Button>
          </form>
        </div>
        {lives.isPending ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="aspect-video" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lives.data?.map((live) => (
              <Link
                key={live.id}
                to="/live/$sessionId"
                params={{ sessionId: String(live.id) }}
                className="group block"
              >
                <span className="relative block overflow-hidden rounded-2xl bg-surface">
                  {live.thumbnailUrl ? (
                    <img src={live.thumbnailUrl} alt="" className="aspect-video w-full object-cover" />
                  ) : (
                    <span className="grid aspect-video place-items-center bg-elevated text-muted">Camera</span>
                  )}
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-like px-2 py-0.5 text-xs font-medium text-fg">
                    <span className="size-1.5 rounded-full bg-fg" />
                    Live
                  </span>
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-bg/80 px-1.5 py-0.5 text-xs tabular-nums">
                    <Users className="size-3" />
                    {formatCount(live.viewerCount)}
                  </span>
                </span>
                <span className="mt-3 flex gap-3">
                  <MediaAvatar src={live.avatarUrl} name={live.displayName} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{live.title}</span>
                    <span className="block text-xs text-muted">{live.displayName}</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
