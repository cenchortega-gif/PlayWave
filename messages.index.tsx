import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getConversations } from "@/lib/server/api";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { timeAgo } from "@/lib/utils";

export const Route = createFileRoute("/messages/")({ component: MessagesPage });

function MessagesPage() {
  const convos = useQuery({ queryKey: ["conversations"], queryFn: () => getConversations() });

  return (
    <AppShell>
      <div className="mx-auto max-w-lg">
        <h1 className="px-4 py-5 font-display text-3xl font-medium tracking-tight">Chats</h1>
        <p className="px-4 pb-2 text-sm text-muted">Open a chat for messages, voice, or video.</p>
        {convos.isPending
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="mx-4 mb-3 h-16" />)
          : convos.data?.length
            ? convos.data.map((c) => (
                <Link
                  key={c.id}
                  to="/messages/$threadId"
                  params={{ threadId: String(c.id) }}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-elevated"
                >
                  <MediaAvatar src={c.other.avatarUrl} name={c.other.displayName} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium">{c.other.displayName}</span>
                      <span className="text-xs text-subtle">{timeAgo(c.lastAt)}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted">{c.lastBody}</span>
                  </span>
                </Link>
              ))
            : (
                <p className="px-4 text-sm text-muted">No threads yet. Visit a profile to say hello.</p>
              )}
      </div>
    </AppShell>
  );
}
