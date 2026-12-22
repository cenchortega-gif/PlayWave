import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import { getCall, pollSignals, postSignal, setCallStatus } from "@/lib/server/realtime";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/call/$callId")({ component: CallPage });

function CallPage() {
  const { callId } = Route.useParams();
  const id = Number(callId);
  const user = useCurrentUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const call = useQuery({
    queryKey: ["call", id],
    queryFn: () => getCall({ data: { id } }),
    enabled: Number.isFinite(id),
    refetchInterval: 1500,
  });
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteOn, setRemoteOn] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const accept = useMutation({
    mutationFn: () => setCallStatus({ data: { id, status: "active" } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["call", id] }),
  });
  const hangup = useMutation({
    mutationFn: () => setCallStatus({ data: { id, status: "ended" } }),
    onSuccess: () => void navigate({ to: "/messages" }),
  });

  const session = call.data;
  const isCaller = session?.callerId === user?.id;
  const live = session?.status === "active";

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [live]);

  useEffect(() => {
    if (!session || session.status === "ended") return;
    if (session.status === "ringing" && !isCaller) return;
    let stopped = false;
    let pc: RTCPeerConnection | null = null;
    const room = `call:${session.id}`;
    let after = 0;
    const pending: RTCIceCandidateInit[] = [];
    const wantVideo = session.kind === "video";

    void (async () => {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: wantVideo });
      } catch {
        if (!stopped) setMediaError("Microphone or camera is blocked.");
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (localRef.current) localRef.current.srcObject = stream;
      pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      stream.getTracks().forEach((track) => pc!.addTrack(track, stream));
      if (!wantVideo) pc.addTransceiver("video", { direction: "recvonly" });
      pc.ontrack = (event) => {
        setRemoteOn(true);
        if (remoteRef.current) remoteRef.current.srcObject = event.streams[0] ?? null;
      };
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void postSignal({ data: { room, kind: "ice", payload: JSON.stringify(event.candidate) } });
        }
      };
      if (isCaller && session.status === "active") {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await postSignal({ data: { room, kind: "offer", payload: JSON.stringify(pc.localDescription) } });
      }
    })();

    const timer = window.setInterval(() => {
      void pollSignals({ data: { room, afterId: after } }).then(async (signals) => {
        if (!pc) return;
        for (const signal of signals) {
          after = signal.id;
          const payload = JSON.parse(signal.payload) as RTCSessionDescriptionInit | RTCIceCandidateInit;
          if (signal.kind === "offer" && "type" in payload) {
            await pc.setRemoteDescription(payload);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await postSignal({ data: { room, kind: "answer", payload: JSON.stringify(pc.localDescription) } });
            while (pending.length) {
              const candidate = pending.shift();
              if (candidate) await pc.addIceCandidate(candidate).catch(() => undefined);
            }
          } else if (signal.kind === "answer" && "type" in payload) {
            if (pc.signalingState !== "stable") await pc.setRemoteDescription(payload);
          } else if (signal.kind === "ice") {
            const candidate = payload as RTCIceCandidateInit;
            if (pc.remoteDescription) await pc.addIceCandidate(candidate).catch(() => undefined);
            else pending.push(candidate);
          }
        }
      });
    }, 700);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      pc?.close();
    };
  }, [session?.id, session?.status, isCaller, session?.kind]);

  useEffect(() => {
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }, [muted]);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = cameraOn;
    });
  }, [cameraOn]);

  if (!session) {
    return (
      <AppShell>
        <p className="p-8 text-sm text-muted">{call.isPending ? "Connecting…" : "That call is gone."}</p>
      </AppShell>
    );
  }

  const ringing = session.status === "ringing";
  const ended = session.status === "ended";
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <AppShell>
      <div className="relative mx-auto flex min-h-[calc(100dvh-8rem)] max-w-3xl flex-col bg-bg">
        <div className="relative grid min-h-[60dvh] flex-1 place-items-center overflow-hidden bg-surface">
          {session.kind === "video" ? (
            <video ref={remoteRef} className={cn("size-full object-cover", !remoteOn && "hidden")} autoPlay playsInline />
          ) : null}
          {!remoteOn ? (
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <MediaAvatar src={session.other.avatarUrl} name={session.other.displayName} size="xl" />
              <p className="text-lg font-medium">{session.other.displayName}</p>
              <p className="text-sm text-muted">
                {ended
                  ? "Call ended"
                  : ringing && isCaller
                    ? `Calling ${session.other.displayName}…`
                    : ringing
                      ? `Incoming ${session.kind} call`
                      : remoteOn
                        ? ""
                        : "Waiting for them to join"}
              </p>
              {live ? <p className="text-sm tabular-nums text-subtle">{mm}:{ss}</p> : null}
              {mediaError ? <p className="text-sm text-like">{mediaError}</p> : null}
            </div>
          ) : (
            <p className="absolute left-4 top-4 rounded-md bg-bg/70 px-2 py-1 text-sm tabular-nums">
              {mm}:{ss}
            </p>
          )}
          {session.kind === "video" ? (
            <video
              ref={localRef}
              className="absolute bottom-4 right-4 aspect-video w-32 rounded-xl bg-elevated object-cover sm:w-44"
              autoPlay
              muted
              playsInline
            />
          ) : (
            <video ref={localRef} className="hidden" autoPlay muted playsInline />
          )}
        </div>
        <div className="flex items-center justify-center gap-3 px-4 py-6">
          {ringing && !isCaller && !ended ? (
            <>
              <Button type="button" variant="danger" onClick={() => hangup.mutate()}>
                Decline
              </Button>
              <Button type="button" onClick={() => accept.mutate()}>
                Accept
              </Button>
            </>
          ) : (
            <>
              <Button type="button" size="icon" variant="subtle" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted((v) => !v)}>
                {muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </Button>
              {session.kind === "video" ? (
                <Button
                  type="button"
                  size="icon"
                  variant="subtle"
                  aria-label={cameraOn ? "Turn camera off" : "Turn camera on"}
                  onClick={() => setCameraOn((v) => !v)}
                >
                  {cameraOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
                </Button>
              ) : null}
              <Button type="button" variant="danger" onClick={() => hangup.mutate()} disabled={hangup.isPending}>
                <PhoneOff className="size-4" />
                {ended ? "Close" : "End"}
              </Button>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
