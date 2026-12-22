import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchAll } from "@/lib/server/api";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Input } from "@/components/ui/input";
import { formatCount } from "@/lib/utils";

export const Route = createFileRoute("/search")({ component: SearchPage });

function SearchPage() {
  const [q, setQ] = useState("");
  const results = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchAll({ data: { q } }),
    enabled: q.trim().length > 0,
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="font-display text-3xl font-medium tracking-tight">Search</h1>
        <Input
          className="mt-4"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="People, places, films"
          autoFocus
        />
        {!q.trim() ? (
          <p className="mt-8 text-sm text-muted">Try maya, ramen, ridge, or vinyl.</p>
        ) : results.isPending ? (
          <p className="mt-8 text-sm text-muted">Looking…</p>
        ) : (
          <div className="mt-6 space-y-8">
            {results.data?.profiles.length ? (
              <section>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle">People</h2>
                <ul className="space-y-3">
                  {results.data.profiles.map((p) => (
                    <li key={p.userId}>
                      <Link to="/u/$username" params={{ username: p.username }} className="flex items-center gap-3">
                        <MediaAvatar src={p.avatarUrl} name={p.displayName} />
                        <span>
                          <span className="block text-sm font-medium">{p.displayName}</span>
                          <span className="text-xs text-muted">
                            @{p.username} · {formatCount(p.followerCount)} followers
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {results.data?.videos.length ? (
              <section>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle">Watch</h2>
                <ul className="space-y-3">
                  {results.data.videos.map((v) => (
                    <li key={v.id}>
                      <Link to="/watch/$videoId" params={{ videoId: String(v.id) }} className="flex gap-3">
                        <img src={v.thumbnailUrl} alt="" className="h-16 w-24 rounded-lg object-cover" />
                        <span>
                          <span className="block text-sm font-medium">{v.title}</span>
                          <span className="text-xs text-muted">{v.displayName}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {results.data?.posts.length ? (
              <section>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle">Posts</h2>
                <div className="grid grid-cols-3 gap-1">
                  {results.data.posts.map((p) => (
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
              </section>
            ) : null}
            {results.data &&
            !results.data.profiles.length &&
            !results.data.posts.length &&
            !results.data.videos.length ? (
              <p className="text-sm text-muted">Nothing matched that.</p>
            ) : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
