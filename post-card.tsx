import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Heart, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { toggleLike, toggleSave } from "@/lib/server/api";
import type { FeedPost } from "@/lib/types";
import { cn, formatCount, timeAgo } from "@/lib/utils";
import { MediaAvatar } from "@/components/media-avatar";

export function PostCard({ post }: { post: FeedPost }) {
  const queryClient = useQueryClient();
  const [burst, setBurst] = useState(false);
  const [slide, setSlide] = useState(0);
  const media = post.mediaUrls.length ? post.mediaUrls : ["/media/posts/village.jpg"];

  const likeMut = useMutation({
    mutationFn: () => toggleLike({ data: { targetType: "post", targetId: post.id } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["post", post.id] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["saved"] });
    },
  });
  const saveMut = useMutation({
    mutationFn: () => toggleSave({ data: { postId: post.id } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["post", post.id] });
      void queryClient.invalidateQueries({ queryKey: ["saved"] });
    },
  });

  const liked = likeMut.data?.liked ?? post.liked;
  const saved = saveMut.data?.saved ?? post.saved;
  const likes = post.likeCount + (liked === post.liked ? 0 : liked ? 1 : -1);

  function heart() {
    if (!liked) {
      setBurst(true);
      window.setTimeout(() => setBurst(false), 700);
    }
    likeMut.mutate();
  }

  return (
    <article className="border-b border-border pb-4">
      <header className="flex items-center gap-3 px-3 py-3">
        <Link to="/u/$username" params={{ username: post.username }}>
          <MediaAvatar src={post.avatarUrl} name={post.displayName} size="sm" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            to="/u/$username"
            params={{ username: post.username }}
            className="block truncate text-sm font-medium"
          >
            {post.username}
          </Link>
          {post.location ? <p className="truncate text-xs text-muted">{post.location}</p> : null}
        </div>
        <span className="text-xs text-subtle">{timeAgo(post.createdAt)}</span>
      </header>

      <div className="relative bg-surface">
        <button
          type="button"
          className="block w-full"
          onDoubleClick={(e) => {
            e.preventDefault();
            heart();
          }}
        >
          <img
            src={media[slide]}
            alt=""
            className="aspect-square w-full object-cover"
          />
        </button>
        {burst ? (
          <Heart className="pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 fill-fg text-fg drop-shadow-lg" />
        ) : null}
        {media.length > 1 ? (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1">
            {media.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Photo ${i + 1}`}
                onClick={() => setSlide(i)}
                className={cn("size-1.5 rounded-full", i === slide ? "bg-fg" : "bg-fg/40")}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex items-center px-2 pt-1">
        <IconBtn label={liked ? "Unlike" : "Like"} onClick={heart}>
          <Heart className={cn("size-6", liked && "fill-like text-like")} />
        </IconBtn>
        <Link to="/p/$postId" params={{ postId: String(post.id) }} aria-label="Comments" className="grid size-11 place-items-center">
          <MessageCircle className="size-6" />
        </Link>
        <IconBtn
          label="Share"
          onClick={async () => {
            const url = `${window.location.origin}/p/${post.id}`;
            await navigator.clipboard.writeText(url);
            toast("Link copied");
          }}
        >
          <Send className="size-6" />
        </IconBtn>
        <IconBtn label={saved ? "Unsave" : "Save"} onClick={() => saveMut.mutate()} className="ml-auto">
          <Bookmark className={cn("size-6", saved && "fill-fg")} />
        </IconBtn>
      </div>

      <div className="space-y-1 px-4">
        <p className="text-sm font-medium tabular-nums">{formatCount(Math.max(0, likes))} likes</p>
        <p className="text-sm leading-snug">
          <Link to="/u/$username" params={{ username: post.username }} className="font-medium">
            {post.username}
          </Link>{" "}
          <span className="text-fg/90">{post.caption}</span>
        </p>
        {post.commentCount > 0 ? (
          <Link to="/p/$postId" params={{ postId: String(post.id) }} className="block text-sm text-muted">
            View all {post.commentCount} comments
          </Link>
        ) : (
          <Link to="/p/$postId" params={{ postId: String(post.id) }} className="block text-sm text-muted">
            Add a comment
          </Link>
        )}
      </div>
    </article>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  className,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn("grid size-11 place-items-center", className)}>
      {children}
    </button>
  );
}
