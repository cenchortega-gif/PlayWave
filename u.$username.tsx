import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Clapperboard, Grid3x3, Phone, Settings, Video } from "lucide-react";
import { useState } from "react";
import { getProfileByUsername, openConversation } from "@/lib/server/api";
import { startCall } from "@/lib/server/realtime";
import { AppShell } from "@/components/shell";
import { FollowButton } from "@/components/follow-button";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/u/$username")({ component: ProfilePage });

function ProfilePage() {
  const { username } = Route.useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"posts" | "watch">("posts");
  const profile = useQuery({
    queryKey: ["profile", username],
    queryFn: () => getProfileByUsername({ data: { username } }),
  });
  const messageMut = useMutation({
    mutationFn: () => openConversation({ data: { userId: profile.data!.profile!.userId } }),
    onSuccess: (res) => {
      if (res.id) void navigate({ to: "/messages/$threadId", params: { threadId: String(res.id) } });
    },
  });
  const callMut = useMutation({
    mutationFn: (kind: "voice" | "video") =>
      startCall({ data: { otherUserId: profile.data!.profile!.userId, kind } }),
    onSuccess: (res) => {
      if (res.id) void navigate({ to: "/call/$callId", params: { callId: String(res.id) } });
    },
  });

  const p = profile.data?.profile;
  if (profile.isPending) {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl p-6">
          <Skeleton className="h-24 w-24 rounded-full" />
        </div>
      </AppShell>
    );
  }
  if (!p) {
    return (
      <AppShell>
        <p className="p-8 text-sm text-muted">No one by that name.</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        {p.coverUrl ? (
          <img src={p.coverUrl} alt="" className="h-36 w-full object-cover lg:h-48" />
        ) : (
          <div className="h-24 bg-elevated" />
        )}
        <div className="px-4 pb-6">
          <div className="-mt-10 flex items-end justify-between gap-3">
            <MediaAvatar src={p.avatarUrl} name={p.displayName} size="xl" className="ring-4 ring-bg" />
            <div className="mb-1 flex gap-2">
              {p.isSelf ? (
                <Link to="/settings">
                  <Button variant="outline" size="sm">
                    <Settings className="size-4" />
                    Edit
                  </Button>
                </Link>
              ) : (
                <>
                  <FollowButton userId={p.userId} following={p.isFollowing} />
                  <Button type="button" variant="outline" size="sm" onClick={() => messageMut.mutate()}>
                    Chat
                  </Button>
                  <Button type="button" variant="outline" size="icon" aria-label="Voice call" onClick={() => callMut.mutate("voice")}>
                    <Phone className="size-4" />
                  </Button>
                  <Button type="button" variant="outline" size="icon" aria-label="Video call" onClick={() => callMut.mutate("video")}>
                    <Video className="size-4" />
                  </Button>
                </>
              )}
            </div>
          </div>
          <h1 className="mt-4 text-xl font-medium">{p.displayName}</h1>
          <p className="text-sm text-muted">@{p.username}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed">{p.bio}</p>
          <dl className="mt-4 flex gap-6 text-sm">
            <div>
              <dt className="sr-only">Posts</dt>
              <dd>
                <span className="font-medium tabular-nums">{formatCount(p.postCount)}</span>{" "}
                <span className="text-muted">posts</span>
              </dd>
            </div>
            <div>
              <dt className="sr-only">Followers</dt>
              <dd>
                <span className="font-medium tabular-nums">{formatCount(p.followerCount)}</span>{" "}
                <span className="text-muted">followers</span>
              </dd>
            </div>
            <div>
              <dt className="sr-only">Following</dt>
              <dd>
                <span className="font-medium tabular-nums">{formatCount(p.followingCount)}</span>{" "}
                <span className="text-muted">following</span>
              </dd>
            </div>
          </dl>
        </div>
        <div className="flex border-t border-border">
          <button
            type="button"
            onClick={() => setTab("posts")}
            className={cn(
              "flex h-12 flex-1 items-center justify-center gap-2 text-sm",
              tab === "posts" ? "border-b-2 border-fg text-fg" : "text-muted",
            )}
          >
            <Grid3x3 className="size-4" />
            Posts
          </button>
          <button
            type="button"
            onClick={() => setTab("watch")}
            className={cn(
              "flex h-12 flex-1 items-center justify-center gap-2 text-sm",
              tab === "watch" ? "border-b-2 border-fg text-fg" : "text-muted",
            )}
          >
            <Clapperboard className="size-4" />
            Watch
          </button>
        </div>
        {tab === "posts" ? (
          profile.data?.posts.length ? (
            <div className="grid grid-cols-3 gap-0.5">
              {profile.data.posts.map((post) => (
                <Link
                  key={post.id}
                  to="/p/$postId"
                  params={{ postId: String(post.id) }}
                  className="aspect-square overflow-hidden bg-surface"
                >
                  <img src={post.mediaUrls[0]} alt="" className="size-full object-cover" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="p-8 text-center text-sm text-muted">No posts yet.</p>
          )
        ) : profile.data?.videos.length ? (
          <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3">
            {profile.data.videos.map((v) => (
              <Link
                key={v.id}
                to="/watch/$videoId"
                params={{ videoId: String(v.id) }}
                className="relative aspect-video overflow-hidden bg-surface"
              >
                <img src={v.thumbnailUrl} alt="" className="size-full object-cover" />
                <span className="absolute bottom-2 left-2 right-2 line-clamp-1 text-xs font-medium">{v.title}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-muted">No films yet.</p>
        )}
      </div>
    </AppShell>
  );
}
