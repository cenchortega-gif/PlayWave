import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addComment, getComments, getPost } from "@/lib/server/api";
import { setPostArchived } from "@/lib/server/prefs";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { AppShell } from "@/components/shell";
import { PostCard } from "@/components/post-card";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { timeAgo } from "@/lib/utils";

export const Route = createFileRoute("/p/$postId")({ component: PostPage });

function PostPage() {
  const { postId } = Route.useParams();
  const id = Number(postId);
  const queryClient = useQueryClient();
  const user = useCurrentUser();
  const post = useQuery({
    queryKey: ["post", id],
    queryFn: () => getPost({ data: { id } }),
    enabled: Number.isFinite(id),
  });
  const comments = useQuery({
    queryKey: ["comments", "post", id],
    queryFn: () => getComments({ data: { targetType: "post", targetId: id } }),
    enabled: Number.isFinite(id),
  });
  const [body, setBody] = useState("");
  const mut = useMutation({
    mutationFn: () => addComment({ data: { targetType: "post", targetId: id, body } }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["comments", "post", id] });
      void queryClient.invalidateQueries({ queryKey: ["post", id] });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  const archive = useMutation({
    mutationFn: (archived: boolean) => setPostArchived({ data: { postId: id, archived } }),
    onSuccess: () => {
      toast("Moved to your archive");
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["archive"] });
      void queryClient.invalidateQueries({ queryKey: ["post", id] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (body.trim()) mut.mutate();
  }

  const mine = Boolean(user && post.data && post.data.userId === user.id);

  return (
    <AppShell>
      <div className="mx-auto max-w-lg">
        {post.isPending ? (
          <Skeleton className="m-4 aspect-square" />
        ) : post.data ? (
          <PostCard post={post.data} />
        ) : (
          <p className="p-8 text-sm text-muted">That post is gone.</p>
        )}
        {post.data ? (
          <div className="flex gap-2 px-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(window.location.href);
                toast("Link copied");
              }}
            >
              Share
            </Button>
            {mine ? (
              <Button type="button" variant="subtle" size="sm" onClick={() => archive.mutate(true)}>
                Archive
              </Button>
            ) : null}
          </div>
        ) : null}
        <ul className="space-y-4 px-4 py-4">
          {comments.data?.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Link to="/u/$username" params={{ username: c.username }}>
                <MediaAvatar src={c.avatarUrl} name={c.displayName} size="sm" />
              </Link>
              <div>
                <p className="text-sm leading-relaxed">
                  <Link to="/u/$username" params={{ username: c.username }} className="font-medium">
                    {c.username}
                  </Link>{" "}
                  {c.body}
                </p>
                <p className="text-xs text-subtle">{timeAgo(c.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-3">
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a comment" maxLength={500} />
          <Button type="submit" disabled={!body.trim() || mut.isPending}>
            Post
          </Button>
        </form>
      </div>
    </AppShell>
  );
}

