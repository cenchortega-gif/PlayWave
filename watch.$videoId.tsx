import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ThumbsUp } from "lucide-react";
import {
  addComment,
  getComments,
  getVideo,
  getVideos,
  recordWatch,
  toggleLike,
} from "@/lib/server/api";
import { AppShell } from "@/components/shell";
import { VideoCard } from "@/components/video-card";
import { MediaAvatar } from "@/components/media-avatar";
import { FollowButton } from "@/components/follow-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCount, timeAgo } from "@/lib/utils";

export const Route = createFileRoute("/watch/$videoId")({ component: WatchVideo });

function WatchVideo() {
  const { videoId } = Route.useParams();
  const id = Number(videoId);
  const queryClient = useQueryClient();
  const video = useQuery({
    queryKey: ["video", id],
    queryFn: () => getVideo({ data: { id } }),
    enabled: Number.isFinite(id),
  });
  const related = useQuery({ queryKey: ["videos"], queryFn: () => getVideos() });
  const comments = useQuery({
    queryKey: ["comments", "video", id],
    queryFn: () => getComments({ data: { targetType: "video", targetId: id } }),
    enabled: Number.isFinite(id),
  });
  const [body, setBody] = useState("");

  useEffect(() => {
    if (Number.isFinite(id)) void recordWatch({ data: { videoId: id } });
  }, [id]);

  const likeMut = useMutation({
    mutationFn: () => toggleLike({ data: { targetType: "video", targetId: id } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["video", id] });
      void queryClient.invalidateQueries({ queryKey: ["videos"] });
    },
  });
  const commentMut = useMutation({
    mutationFn: () => addComment({ data: { targetType: "video", targetId: id, body } }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["comments", "video", id] });
      void queryClient.invalidateQueries({ queryKey: ["video", id] });
    },
  });

  const v = video.data;
  if (video.isPending) {
    return (
      <AppShell>
        <div className="mx-auto max-w-6xl p-4">
          <Skeleton className="aspect-video w-full rounded-2xl" />
        </div>
      </AppShell>
    );
  }
  if (!v) {
    return (
      <AppShell>
        <p className="p-8 text-sm text-muted">That film is gone.</p>
      </AppShell>
    );
  }

  const liked = likeMut.data?.liked ?? v.liked;

  function onComment(e: FormEvent) {
    e.preventDefault();
    if (body.trim()) commentMut.mutate();
  }

  return (
    <AppShell>
      <div className="mx-auto grid max-w-6xl gap-8 px-0 py-0 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-6 lg:py-6">
        <div>
          <div className="bg-surface lg:overflow-hidden lg:rounded-2xl">
            <video
              key={v.id}
              src={v.videoUrl}
              poster={v.thumbnailUrl}
              className="aspect-video w-full bg-bg object-contain"
              controls
              autoPlay
              playsInline
            />
          </div>
          <div className="px-4 py-4">
            <h1 className="text-lg font-medium leading-snug">{v.title}</h1>
            <p className="mt-1 text-sm text-muted tabular-nums">
              {formatCount(v.views)} views · {timeAgo(v.createdAt)} · {v.category}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link to="/u/$username" params={{ username: v.username }} className="flex min-w-0 flex-1 items-center gap-3">
                <MediaAvatar src={v.avatarUrl} name={v.displayName} />
                <span>
                  <span className="block text-sm font-medium">{v.displayName}</span>
                  <span className="text-xs text-muted">@{v.username}</span>
                </span>
              </Link>
              <FollowButton userId={v.userId} following={v.isFollowing} />
              <Button type="button" variant={liked ? "subtle" : "outline"} size="sm" onClick={() => likeMut.mutate()}>
                <ThumbsUp className={cn("size-4", liked && "fill-fg")} />
                {formatCount(v.likeCount + (liked === v.liked ? 0 : liked ? 1 : -1))}
              </Button>
            </div>
            <p className="mt-4 rounded-2xl bg-elevated p-4 text-sm leading-relaxed text-muted">{v.description}</p>

            <h2 className="mt-8 text-sm font-medium">{formatCount(v.commentCount)} comments</h2>
            <form onSubmit={onComment} className="mt-3 flex gap-2">
              <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a comment" maxLength={500} />
              <Button type="submit" disabled={!body.trim() || commentMut.isPending}>
                Post
              </Button>
            </form>
            <ul className="mt-4 space-y-4">
              {comments.data?.map((c) => (
                <li key={c.id} className="flex gap-3">
                  <MediaAvatar src={c.avatarUrl} name={c.displayName} size="sm" />
                  <div>
                    <p className="text-sm">
                      <span className="font-medium">{c.username}</span>{" "}
                      <span className="text-subtle">{timeAgo(c.createdAt)}</span>
                    </p>
                    <p className="text-sm leading-relaxed">{c.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <aside className="space-y-4 px-4 pb-8 lg:px-0">
          <p className="text-xs font-medium uppercase tracking-wider text-subtle">Up next</p>
          {related.data
            ?.filter((item) => item.id !== v.id)
            .map((item) => (
              <VideoCard key={item.id} video={item} layout="row" />
            ))}
        </aside>
      </div>
    </AppShell>
  );
}
