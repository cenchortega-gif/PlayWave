import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getNotifications, markNotificationsRead } from "@/lib/server/api";
import type { Notice } from "@/lib/types";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { timeAgo } from "@/lib/utils";

export const Route = createFileRoute("/notifications")({ component: NotificationsPage });

function label(kind: string) {
  if (kind === "like") return "liked your post";
  if (kind === "comment") return "commented";
  if (kind === "follow") return "started following you";
  if (kind === "message") return "sent you a message";
  if (kind === "welcome") return "welcomed you to PlayWave";
  return "sent a note";
}

function NoticeTo({ n, children }: { n: Notice; children: ReactNode }) {
  if (n.kind === "message" && n.targetId) {
    return (
      <Link to="/messages/$threadId" params={{ threadId: String(n.targetId) }} className="flex items-center gap-3 px-4 py-3 hover:bg-elevated">
        {children}
      </Link>
    );
  }
  if (n.targetType === "post" && n.targetId) {
    return (
      <Link to="/p/$postId" params={{ postId: String(n.targetId) }} className="flex items-center gap-3 px-4 py-3 hover:bg-elevated">
        {children}
      </Link>
    );
  }
  if (n.targetType === "video" && n.targetId) {
    return (
      <Link to="/watch/$videoId" params={{ videoId: String(n.targetId) }} className="flex items-center gap-3 px-4 py-3 hover:bg-elevated">
        {children}
      </Link>
    );
  }
  return (
    <Link to="/u/$username" params={{ username: n.actorUsername }} className="flex items-center gap-3 px-4 py-3 hover:bg-elevated">
      {children}
    </Link>
  );
}

function NotificationsPage() {
  const notices = useQuery({ queryKey: ["notifications"], queryFn: () => getNotifications() });

  useEffect(() => {
    void markNotificationsRead().then(() => notices.refetch());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AppShell>
      <div className="mx-auto max-w-lg">
        <h1 className="px-4 py-5 font-display text-3xl font-medium tracking-tight">Alerts</h1>
        {notices.isPending
          ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="mx-4 mb-3 h-14" />)
          : notices.data?.length
            ? notices.data.map((n) => (
                <NoticeTo key={n.id} n={n}>
                  <MediaAvatar src={n.actorAvatarUrl} name={n.actorDisplayName} />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{n.actorUsername}</span> {label(n.kind)}
                  </span>
                  <span className="text-xs text-subtle">{timeAgo(n.createdAt)}</span>
                </NoticeTo>
              ))
            : (
                <p className="px-4 text-sm text-muted">You are all caught up.</p>
              )}
      </div>
    </AppShell>
  );
}
