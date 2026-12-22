import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getFeed, getStories, getSuggestions, getVideos } from "@/lib/server/api";
import { listLives } from "@/lib/server/realtime";
import { Landing } from "@/components/landing";
import { AppShell } from "@/components/shell";
import { PostCard } from "@/components/post-card";
import { StoriesBar } from "@/components/stories-bar";
import { FollowButton } from "@/components/follow-button";
import { MediaAvatar } from "@/components/media-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount } from "@/lib/utils";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg">
        <Skeleton className="h-10 w-40" />
      </div>
    );
  }
  if (!user) return <Landing />;
  return (
    <AppShell>
      <Feed />
    </AppShell>
  );
}

function Feed() {
  const feed = useQuery({ queryKey: ["feed"], queryFn: () => getFeed() });
  const stories = useQuery({ queryKey: ["stories"], queryFn: () => getStories() });
  const suggestions = useQuery({ queryKey: ["suggestions"], queryFn: () => getSuggestions() });
  const videos = useQuery({ queryKey: ["videos"], queryFn: () => getVideos() });
  const lives = useQuery({ queryKey: ["lives"], queryFn: () => listLives() });

  return (
    <div className="mx-auto grid max-w-5xl lg:grid-cols-[minmax(0,540px)_280px] lg:justify-center lg:gap-12">
      <div>
        {stories.data ? <StoriesBar stories={stories.data} /> : <Skeleton className="mx-4 my-4 h-20" />}
        {lives.data && lives.data.length > 0 ? (
          <Link to="/live" className="flex items-center gap-3 border-b border-border px-4 py-3">
            <span className="size-2 rounded-full bg-like" />
            <span className="text-sm font-medium">{lives.data.length} live now</span>
            <span className="text-sm text-muted">{lives.data[0]?.title}</span>
          </Link>
        ) : null}
        {feed.isPending
          ? Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="border-b border-border p-4">
                <Skeleton className="mb-3 h-8 w-40" />
                <Skeleton className="aspect-square w-full" />
              </div>
            ))
          : feed.data?.map((post) => <PostCard key={post.id} post={post} />)}
      </div>
      <aside className="hidden py-8 lg:block">
        <p className="text-xs font-medium uppercase tracking-wider text-subtle">Suggested</p>
        <ul className="mt-4 space-y-4">
          {suggestions.data?.map((p) => (
            <li key={p.userId} className="flex items-center gap-3">
              <Link to="/u/$username" params={{ username: p.username }}>
                <MediaAvatar src={p.avatarUrl} name={p.displayName} size="sm" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link to="/u/$username" params={{ username: p.username }} className="block truncate text-sm font-medium">
                  {p.username}
                </Link>
                <p className="truncate text-xs text-muted">{formatCount(p.followerCount)} followers</p>
              </div>
              <FollowButton userId={p.userId} following={p.isFollowing} />
            </li>
          ))}
        </ul>
        <p className="mt-10 text-xs font-medium uppercase tracking-wider text-subtle">On Watch</p>
        <ul className="mt-4 space-y-4">
          {videos.data?.slice(0, 3).map((v) => (
            <li key={v.id}>
              <Link to="/watch/$videoId" params={{ videoId: String(v.id) }} className="flex gap-3">
                <img src={v.thumbnailUrl} alt="" className="h-16 w-24 rounded-lg object-cover" />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm font-medium leading-snug">{v.title}</span>
                  <span className="mt-1 block text-xs text-muted">{v.displayName}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
