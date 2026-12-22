import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Phone, Video } from "lucide-react";
import { getConversations, getMessages, sendMessage } from "@/lib/server/api";
import { startCall } from "@/lib/server/realtime";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/messages/$threadId")({ component: ThreadPage });

function ThreadPage() {
  const { threadId } = Route.useParams();
  const id = Number(threadId);
  const user = useCurrentUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const convos = useQuery({ queryKey: ["conversations"], queryFn: () => getConversations() });
  const messages = useQuery({
    queryKey: ["messages", id],
    queryFn: () => getMessages({ data: { conversationId: id } }),
    enabled: Number.isFinite(id),
    refetchInterval: 2500,
  });
  const [body, setBody] = useState("");
  const mut = useMutation({
    mutationFn: () => sendMessage({ data: { conversationId: id, body } }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["messages", id] });
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const convo = convos.data?.find((c) => c.id === id);
  const call = useMutation({
    mutationFn: (kind: "voice" | "video") =>
      startCall({
        data: { otherUserId: convo!.other.userId, kind, conversationId: id },
      }),
    onSuccess: (res) => {
      if (res.id) void navigate({ to: "/call/$callId", params: { callId: String(res.id) } });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (body.trim()) mut.mutate();
  }

  return (
    <AppShell>
      <div className="mx-auto flex h-[calc(100dvh-3.5rem-4rem)] max-w-lg flex-col lg:h-[100dvh]">
        <header className="flex items-center gap-2 border-b border-border px-2 py-2">
          <Link to="/messages" className="grid size-11 place-items-center" aria-label="Back">
            <ArrowLeft className="size-5" />
          </Link>
          {convo ? (
            <Link to="/u/$username" params={{ username: convo.other.username }} className="flex min-w-0 flex-1 items-center gap-2">
              <MediaAvatar src={convo.other.avatarUrl} name={convo.other.displayName} size="sm" />
              <span className="truncate text-sm font-medium">{convo.other.displayName}</span>
            </Link>
          ) : (
            <span className="flex-1 text-sm text-muted">Chat</span>
          )}
          <button
            type="button"
            aria-label="Voice call"
            className="grid size-11 place-items-center"
            disabled={!convo || call.isPending}
            onClick={() => call.mutate("voice")}
          >
            <Phone className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Video call"
            className="grid size-11 place-items-center"
            disabled={!convo || call.isPending}
            onClick={() => call.mutate("video")}
          >
            <Video className="size-5" />
          </button>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.data?.map((m) => {
            const mine = m.senderId === user?.id;
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <p
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed",
                    mine ? "rounded-br-md bg-accent text-accent-fg" : "rounded-bl-md bg-elevated",
                  )}
                >
                  {m.body}
                </p>
              </div>
            );
          })}
        </div>
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-3">
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message" maxLength={1000} />
          <Button type="submit" disabled={!body.trim() || mut.isPending}>
            Send
          </Button>
        </form>
      </div>
    </AppShell>
  );
}
