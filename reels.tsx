import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Compass,
  Heart,
  Home,
  MessageCircle,
  PlusSquare,
  Send,
  Share2,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  addComment,
  getComments,
  getVideos,
  recordWatch,
  toggleFollow,
  toggleLike,
  toggleVideoSave,
} from "@/lib/server/api";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCount, timeAgo, cn } from "@/lib/utils";
import type { VideoItem } from "@/lib/types";

export const Route = createFileRoute("/reels")({ component: ShortsPage });

function ShortsPage() {
  const videos = useQuery({ queryKey: ["videos"], queryFn: () => getVideos() });
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const [hidden, setHidden] = useState<number[]>([]);
  const [sound, setSound] = useState(false);
  const list = (videos.data ?? []).filter((video) => !hidden.includes(video.id));
  const shown = tab === "following" ? list.filter((video) => video.isFollowing) : list;

  return (
    <AppShell bare>
      <div className="relative mx-auto h-dvh max-w-[480px] bg-black">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center gap-6 pt-4 text-sm font-medium">
          <button
            type="button"
            className={cn("pointer-events-auto", tab === "following" ? "text-white" : "text-white/55")}
            onClick={() => setTab("following")}
          >
            Following
          </button>
          <button
            type="button"
            className={cn("pointer-events-auto", tab === "for-you" ? "text-white" : "text-white/55")}
            onClick={() => setTab("for-you")}
          >
            For You
          </button>
        </div>
        <div className="h-full snap-y snap-mandatory overflow-y-auto">
          {shown.length === 0 ? (
            <div className="grid h-full place-items-center px-8 text-center text-sm text-white/70">
              {videos.isPending
                ? "Loading shorts…"
                : tab === "following"
                  ? "Follow people and their shorts show up here."
                  : "No shorts yet."}
            </div>
          ) : (
            shown.map((video) => (
              <ShortSlide
                key={video.id}
                video={video}
                sound={sound}
                onToggleSound={() => setSound((value) => !value)}
                onHide={() => setHidden((ids) => [...ids, video.id])}
              />
            ))
          )}
        </div>
        <nav className="absolute inset-x-0 bottom-0 z-20 flex h-14 items-center justify-around bg-linear-to-t from-black/80 to-transparent text-white">
          <Link to="/" aria-label="Home"><Home className="size-6" /></Link>
          <Link to="/explore" aria-label="Explore"><Compass className="size-6" /></Link>
          <Link to="/create" aria-label="Create"><PlusSquare className="size-6" /></Link>
          <Link to="/messages" aria-label="Inbox"><Send className="size-6" /></Link>
          <Link to="/settings" aria-label="You"><UserRound className="size-6" /></Link>
        </nav>
      </div>
    </AppShell>
  );
}

function ShortSlide({
  video,
  sound,
  onToggleSound,
  onHide,
}: {
  video: VideoItem;
  sound: boolean;
  onToggleSound: () => void;
  onHide: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const lastTap = useRef(0);
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<"comments" | "share" | "more" | null>(null);
  const [burst, setBurst] = useState(false);
  const [paused, setPaused] = useState(false);

  const likeMut = useMutation({
    mutationFn: () => toggleLike({ data: { targetType: "video", targetId: video.id } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["videos"] }),
  });
  const saveMut = useMutation({
    mutationFn: () => toggleVideoSave({ data: { videoId: video.id } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["videos"] }),
  });
  const followMut = useMutation({
    mutationFn: () => toggleFollow({ data: { userId: video.userId } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["videos"] }),
  });

  const liked = likeMut.data?.liked ?? video.liked;
  const saved = saveMut.data?.saved ?? video.saved;
  const following = followMut.data?.following ?? video.isFollowing;
  const likeCount = video.likeCount + (liked === video.liked ? 0 : liked ? 1 : -1);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio > 0.72) {
          el.muted = !sound;
          void el.play().catch(() => undefined);
          setPaused(false);
          void recordWatch({ data: { videoId: video.id } });
        } else {
          el.pause();
        }
      },
      { threshold: [0.72] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [sound, video.id, video.videoUrl]);

  useEffect(() => {
    if (ref.current) ref.current.muted = !sound;
  }, [sound]);

  function onStage() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      setBurst(true);
      window.setTimeout(() => setBurst(false), 650);
      if (!liked) likeMut.mutate();
      return;
    }
    lastTap.current = now;
    window.setTimeout(() => {
      if (lastTap.current !== now) return;
      const el = ref.current;
      if (!el) return;
      if (el.paused) {
        void el.play().catch(() => undefined);
        setPaused(false);
      } else {
        el.pause();
        setPaused(true);
      }
    }, 280);
  }

  return (
    <section className="relative h-dvh snap-start snap-always overflow-hidden bg-black">
      <video
        ref={ref}
        src={video.videoUrl}
        poster={video.thumbnailUrl}
        className="size-full object-cover"
        loop
        playsInline
        muted={!sound}
        onClick={onStage}
      />
      {burst ? (
        <Heart className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 fill-white text-white" />
      ) : null}
      {paused ? (
        <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm text-white/80">
          Paused
        </span>
      ) : null}
      <button
        type="button"
        className="absolute right-3 top-14 grid size-11 place-items-center text-white"
        aria-label={sound ? "Mute" : "Sound on"}
        onClick={onToggleSound}
      >
        {sound ? <Volume2 className="size-6" /> : <VolumeX className="size-6" />}
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-black/80 to-transparent" />
      <div className="absolute bottom-20 left-3 right-16">
        <div className="mb-2 flex items-center gap-2">
          <Link to="/u/$username" params={{ username: video.username }}>
            <MediaAvatar src={video.avatarUrl} name={video.displayName} size="sm" />
          </Link>
          <Link to="/u/$username" params={{ username: video.username }} className="text-sm font-medium text-white">
            {video.username}
          </Link>
          <button
            type="button"
            className="rounded-md border border-white/80 px-2 py-0.5 text-xs text-white"
            onClick={() => followMut.mutate()}
          >
            {following ? "Following" : "Follow"}
          </button>
        </div>
        <p className="text-sm font-medium text-white">{video.title}</p>
        <p className="mt-1 line-clamp-2 text-sm text-white/80">{video.description}</p>
      </div>
      <div className="absolute bottom-20 right-2 flex flex-col items-center gap-4 text-white">
        <Action icon={<Heart className={cn("size-7", liked && "fill-like text-like")} />} count={likeCount} label="Like" onClick={() => likeMut.mutate()} />
        <Action icon={<MessageCircle className="size-7" />} count={video.commentCount} label="Comments" onClick={() => setSheet("comments")} />
        <Action icon={<Bookmark className={cn("size-7", saved && "fill-white")} />} label="Save" onClick={() => saveMut.mutate()} />
        <Action icon={<Share2 className="size-7" />} label="Share" onClick={() => setSheet("share")} />
        <button type="button" className="text-xs text-white/80" onClick={() => setSheet("more")}>
          More
        </button>
      </div>
      {sheet ? (
        <Sheet title={sheet === "comments" ? "Comments" : sheet === "share" ? "Share" : "More"} onClose={() => setSheet(null)}>
          {sheet === "comments" ? <Comments videoId={video.id} onPosted={() => void queryClient.invalidateQueries({ queryKey: ["videos"] })} /> : null}
          {sheet === "share" ? (
            <div className="space-y-2 p-4">
              <Button
                className="w-full"
                onClick={() => {
                  const url = `${window.location.origin}/watch/${video.id}`;
                  void navigator.clipboard.writeText(url);
                  toast("Link copied");
                }}
              >
                Copy link
              </Button>
              <Link to="/messages" className="block">
                <Button variant="outline" className="w-full">Send in a chat</Button>
              </Link>
            </div>
          ) : null}
          {sheet === "more" ? (
            <div className="space-y-2 p-4">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  onHide();
                  toast("We'll show fewer shorts like this");
                }}
              >
                Not interested
              </Button>
              <Button variant="subtle" className="w-full" onClick={() => toast("Thanks. We'll review this short.")}>
                Report
              </Button>
              <Link to="/watch/$videoId" params={{ videoId: String(video.id) }} className="block">
                <Button variant="outline" className="w-full">Open in Watch</Button>
              </Link>
            </div>
          ) : null}
        </Sheet>
      ) : null}
    </section>
  );
}

function Action({
  icon,
  count,
  label,
  onClick,
}: {
  icon: ReactNode;
  count?: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="grid place-items-center" aria-label={label} onClick={onClick}>
      {icon}
      {count != null ? <span className="mt-1 text-xs tabular-nums">{formatCount(count)}</span> : null}
    </button>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 flex max-h-[72%] flex-col rounded-t-3xl bg-surface text-fg">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-medium">{title}</p>
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-9 place-items-center">
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}

function Comments({ videoId, onPosted }: { videoId: number; onPosted: () => void }) {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const comments = useQuery({
    queryKey: ["comments", "video", videoId],
    queryFn: () => getComments({ data: { targetType: "video", targetId: videoId } }),
  });
  const [body, setBody] = useState("");
  const mut = useMutation({
    mutationFn: () => addComment({ data: { targetType: "video", targetId: videoId, body } }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["comments", "video", videoId] });
      onPosted();
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (body.trim()) mut.mutate();
  }

  return (
    <div className="flex h-full min-h-48 flex-col">
      <ul className="flex-1 space-y-3 px-4 pb-3">
        {comments.data?.length ? (
          comments.data.map((comment) => (
            <li key={comment.id} className="flex gap-2 text-sm">
              <MediaAvatar src={comment.avatarUrl} name={comment.displayName} size="xs" />
              <span>
                <span className="font-medium">{comment.username}</span> {comment.body}
                <span className="mt-0.5 block text-xs text-muted">{timeAgo(comment.createdAt)}</span>
              </span>
            </li>
          ))
        ) : (
          <li className="text-sm text-muted">Be the first to comment.</li>
        )}
      </ul>
      <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-3">
        <Input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={user ? "Add a comment" : "Comment"}
          maxLength={500}
        />
        <Button type="submit" disabled={!body.trim() || mut.isPending}>
          Post
        </Button>
      </form>
    </div>
  );
}
