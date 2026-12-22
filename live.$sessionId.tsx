import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import {
  endLive,
  getLive,
  heartLive,
  joinLive,
  listLiveChat,
  pollSignals,
  postSignal,
  sendLiveChat,
} from "@/lib/server/realtime";
import { toggleFollow } from "@/lib/server/api";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount } from "@/lib/utils";

export const Route = createFileRoute("/live/$sessionId")({ component: LiveRoom });

function LiveRoom() {
  const { sessionId } = Route.useParams();
  const id = Number(sessionId);
  const user = useCurrentUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const live = useQuery({
    queryKey: ["live", id],
    queryFn: () => getLive({ data: { id } }),
    enabled: Number.isFinite(id),
    refetchInterval: 4000,
  });
  const chat = useQuery({
    queryKey: ["live-chat", id],
    queryFn: () => listLiveChat({ data: { id } }),
    enabled: Number.isFinite(id),
    refetchInterval: 2000,
  });
  const [body, setBody] = useState("");
  const [hearts, setHearts] = useState<{ id: number; x: number }[]>([]);
  const [camError, setCamError] = useState<string | null>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const pcs = useRef<Map<string, RTCPeerConnection>>(new Map());

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    void joinLive({ data: { id } });
  }, [id]);

  const session = live.data;
  const isHost = Boolean(session?.isHost && !session.playbackUrl);

  useEffect(() => {
    if (!isHost) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    const room = `live:${id}`;
    let after = 0;

    async function answer(fromUser: string, offer: RTCSessionDescriptionInit) {
      let pc = pcs.current.get(fromUser);
      if (!pc) {
        pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
        pcs.current.set(fromUser, pc);
        stream?.getTracks().forEach((track) => pc!.addTrack(track, stream!));
        pc.onicecandidate = (event) => {
          if (event.candidate) {
            void postSignal({
              data: { room, kind: "ice", payload: JSON.stringify({ to: fromUser, candidate: event.candidate }) },
            });
          }
        };
      }
      await pc.setRemoteDescription(offer);
      const answerDesc = await pc.createAnswer();
      await pc.setLocalDescription(answerDesc);
      await postSignal({
        data: { room, kind: "answer", payload: JSON.stringify({ to: fromUser, description: answerDesc }) },
      });
    }

    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        if (localRef.current) localRef.current.srcObject = stream;
      } catch {
        if (!stopped) setCamError("Camera is blocked. Allow it to go live.");
      }
    })();

    const timer = window.setInterval(() => {
      void pollSignals({ data: { room, afterId: after } }).then(async (signals) => {
        for (const signal of signals) {
          after = signal.id;
          const payload = JSON.parse(signal.payload) as {
            to?: string;
            description?: RTCSessionDescriptionInit;
            candidate?: RTCIceCandidateInit;
          };
          if (payload.to && payload.to !== user?.id) continue;
          if (signal.kind === "offer" && payload.description) {
            await answer(signal.fromUser, payload.description);
          } else if (signal.kind === "ice" && payload.candidate) {
            const pc = pcs.current.get(signal.fromUser);
            if (pc) await pc.addIceCandidate(payload.candidate).catch(() => undefined);
          }
        }
      });
    }, 800);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      pcs.current.forEach((pc) => pc.close());
      pcs.current.clear();
    };
  }, [isHost, id, user?.id]);

  useEffect(() => {
    if (!session || session.isHost || session.playbackUrl) return;
    let stopped = false;
    let pc: RTCPeerConnection | null = null;
    let stream: MediaStream | null = null;
    const room = `live:${id}`;
    let after = 0;
    const pending: RTCIceCandidateInit[] = [];

    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch {
        stream = new MediaStream();
      }
      if (stopped) return;
      pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      stream.getTracks().forEach((track) => pc!.addTrack(track, stream!));
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.ontrack = (event) => {
        if (remoteRef.current) remoteRef.current.srcObject = event.streams[0] ?? null;
      };
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void postSignal({
            data: { room, kind: "ice", payload: JSON.stringify({ to: session.hostId, candidate: event.candidate }) },
          });
        }
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await postSignal({
        data: { room, kind: "offer", payload: JSON.stringify({ to: session.hostId, description: offer }) },
      });
    })();

    const timer = window.setInterval(() => {
      void pollSignals({ data: { room, afterId: after } }).then(async (signals) => {
        if (!pc) return;
        for (const signal of signals) {
          after = signal.id;
          const payload = JSON.parse(signal.payload) as {
            to?: string;
            description?: RTCSessionDescriptionInit;
            candidate?: RTCIceCandidateInit;
          };
          if (payload.to && payload.to !== user?.id) continue;
          if (signal.kind === "answer" && payload.description) {
            await pc.setRemoteDescription(payload.description);
            while (pending.length) {
              const candidate = pending.shift();
              if (candidate) await pc.addIceCandidate(candidate).catch(() => undefined);
            }
          } else if (signal.kind === "ice" && payload.candidate) {
            if (pc.remoteDescription) await pc.addIceCandidate(payload.candidate).catch(() => undefined);
            else pending.push(payload.candidate);
          }
        }
      });
    }, 800);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      pc?.close();
    };
  }, [session?.id, session?.isHost, session?.playbackUrl, session?.hostId, id, user?.id]);

  const send = useMutation({
    mutationFn: () => sendLiveChat({ data: { id, body } }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["live-chat", id] });
    },
  });
  const heart = useMutation({
    mutationFn: () => heartLive({ data: { id } }),
    onSuccess: () => {
      const burst = { id: Date.now(), x: 30 + Math.round(Math.random() * 40) };
      setHearts((list) => [...list, burst]);
      window.setTimeout(() => setHearts((list) => list.filter((item) => item.id !== burst.id)), 1200);
      void queryClient.invalidateQueries({ queryKey: ["live", id] });
    },
  });
  const follow = useMutation({
    mutationFn: () => toggleFollow({ data: { userId: session!.hostId } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["live", id] }),
  });
  const stop = useMutation({
    mutationFn: () => endLive({ data: { id } }),
    onSuccess: () => void navigate({ to: "/live" }),
  });

  function onChat(e: FormEvent) {
    e.preventDefault();
    if (body.trim()) send.mutate();
  }

  if (live.isPending) {
    return (
      <AppShell>
        <Skeleton className="m-4 aspect-video" />
      </AppShell>
    );
  }
  if (!session) {
    return (
      <AppShell>
        <p className="p-8 text-sm text-muted">That live has ended.</p>
      </AppShell>
    );
  }

  const following = follow.data?.following ?? session.isFollowing;

  return (
    <AppShell>
      <div className="mx-auto grid max-w-6xl lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative bg-bg">
          {session.playbackUrl ? (
            <video
              src={session.playbackUrl}
              poster={session.thumbnailUrl ?? undefined}
              className="aspect-video w-full bg-bg object-cover"
              autoPlay
              loop
              muted
              playsInline
              controls
            />
          ) : session.isHost ? (
            <video ref={localRef} className="aspect-video w-full bg-elevated object-cover" autoPlay muted playsInline />
          ) : (
            <video ref={remoteRef} className="aspect-video w-full bg-elevated object-cover" autoPlay playsInline />
          )}
          {camError ? <p className="absolute inset-x-0 bottom-4 px-4 text-center text-sm text-muted">{camError}</p> : null}
          <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-like px-2 py-0.5 text-xs font-medium text-fg">
            Live
          </div>
          <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-bg/80 px-2 py-1 text-xs tabular-nums">
            <Users className="size-3" />
            {formatCount(session.viewerCount)}
          </div>
          <div className="pointer-events-none absolute bottom-16 right-6 h-40 w-16">
            {hearts.map((item) => (
              <Heart
                key={item.id}
                className="absolute bottom-0 size-6 fill-like text-like"
                style={{ left: item.x }}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 py-4">
            <Link to="/u/$username" params={{ username: session.username }} className="flex min-w-0 flex-1 items-center gap-3">
              <MediaAvatar src={session.avatarUrl} name={session.displayName} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{session.title}</span>
                <span className="block text-xs text-muted">{session.displayName}</span>
              </span>
            </Link>
            {session.isHost && !session.playbackUrl ? (
              <Button type="button" variant="danger" size="sm" onClick={() => stop.mutate()}>
                End
              </Button>
            ) : !session.isHost ? (
              <Button
                type="button"
                size="sm"
                variant={following ? "outline" : "default"}
                onClick={() => follow.mutate()}
              >
                {following ? "Following" : "Follow"}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(window.location.href);
                toast("Link copied");
              }}
            >
              <Share2 className="size-4" />
              Share
            </Button>
            <Button type="button" size="sm" variant="subtle" onClick={() => heart.mutate()}>
              <Heart className="size-4" />
              <span className="tabular-nums">{formatCount(session.hearts)}</span>
            </Button>
          </div>
        </div>
        <aside className="flex h-[50dvh] flex-col border-t border-border lg:h-[100dvh] lg:border-l lg:border-t-0">
          <p className="px-4 py-3 text-xs font-medium uppercase tracking-wider text-subtle">Live chat</p>
          <ul className="flex-1 space-y-3 overflow-y-auto px-4 pb-3">
            {chat.data?.map((line) => (
              <li key={line.id} className="text-sm leading-snug">
                <span className="font-medium">{line.username}</span> {line.body}
              </li>
            ))}
          </ul>
          <form onSubmit={onChat} className="flex gap-2 border-t border-border p-3">
            <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Say something" maxLength={240} />
            <Button type="submit" disabled={!body.trim() || send.isPending}>
              Send
            </Button>
          </form>
        </aside>
      </div>
    </AppShell>
  );
}
