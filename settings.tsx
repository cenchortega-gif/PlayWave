import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  HelpCircle,
  Info,
  Lock,
  MessageCircle,
  Search,
  Shield,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { ensureMe, updateProfile } from "@/lib/server/api";
import { getActivity, getSettings, updateSettings, type ActivityItem, type AppSettings } from "@/lib/server/prefs";
import { AppShell } from "@/components/shell";
import { MediaAvatar } from "@/components/media-avatar";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { timeAgo, cn } from "@/lib/utils";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

type Screen = "home" | "account" | "privacy" | "interact" | "notifications" | "activity" | "time" | "about";

const HELP = [
  { q: "How do shorts work?", a: "Open Shorts, swipe up for the next clip, double-tap to like, and use the buttons for comments, saves, and sharing." },
  { q: "How do I post?", a: "Create lets you publish a photo from your camera roll. It shows on your profile and in the feed." },
  { q: "How do calls work?", a: "Open a chat or a profile and start a voice or video call. The other person gets an answer bar." },
  { q: "Who sees a private account?", a: "When private is on, new people need to follow you before they see your posts. People you already follow still can." },
];

function SettingsPage() {
  const [screen, setScreen] = useState<Screen>("home");
  const [query, setQuery] = useState("");
  const user = useCurrentUser();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () =>
      ensureMe({
        data: { displayName: user?.displayName, email: user?.primaryEmail, image: user?.profileImageUrl },
      }),
  });

  return (
    <AppShell>
      <div className="mx-auto min-h-[70dvh] max-w-lg">
        {screen === "home" ? (
          <HomeScreen
            name={me.data?.displayName ?? user?.displayName ?? "You"}
            username={me.data?.username}
            avatar={me.data?.avatarUrl}
            query={query}
            onQuery={setQuery}
            onOpen={setScreen}
          />
        ) : (
          <section>
            <header className="flex items-center gap-1 border-b border-border px-2 py-2">
              <button type="button" className="grid size-11 place-items-center" aria-label="Back" onClick={() => setScreen("home")}>
                <ChevronLeft className="size-5" />
              </button>
              <h1 className="text-base font-medium">
                {screen === "account" && "Edit profile"}
                {screen === "privacy" && "Account privacy"}
                {screen === "interact" && "How others interact"}
                {screen === "notifications" && "Notifications"}
                {screen === "activity" && "Your activity"}
                {screen === "time" && "Time spent"}
                {screen === "about" && "About"}
              </h1>
            </header>
            {screen === "account" ? <AccountScreen /> : null}
            {screen === "privacy" ? <PrivacyScreen /> : null}
            {screen === "interact" ? <InteractScreen /> : null}
            {screen === "notifications" ? <NotifyScreen /> : null}
            {screen === "activity" ? <ActivityScreen /> : null}
            {screen === "time" ? <TimeScreen /> : null}
            {screen === "about" ? <AboutScreen /> : null}
          </section>
        )}
      </div>
    </AppShell>
  );
}

function HomeScreen({
  name,
  username,
  avatar,
  query,
  onQuery,
  onOpen,
}: {
  name: string;
  username?: string;
  avatar?: string | null;
  query: string;
  onQuery: (value: string) => void;
  onOpen: (screen: Screen) => void;
}) {
  const groups: { label: string; rows: { icon: ReactNode; label: string; hint?: string; screen?: Screen; to?: "/saved" | "/archive" }[] }[] = [
    {
      label: "How you use PlayWave",
      rows: [
        { icon: <Bookmark className="size-5" />, label: "Saved", hint: "Posts and shorts", to: "/saved" },
        { icon: <Archive className="size-5" />, label: "Archive", hint: "Posts you hid", to: "/archive" },
        { icon: <Heart className="size-5" />, label: "Your activity", hint: "Likes and comments", screen: "activity" },
        { icon: <Bell className="size-5" />, label: "Notifications", screen: "notifications" },
        { icon: <Clock className="size-5" />, label: "Time spent", screen: "time" },
      ],
    },
    {
      label: "Who can see your content",
      rows: [{ icon: <Lock className="size-5" />, label: "Account privacy", screen: "privacy" }],
    },
    {
      label: "How others can interact with you",
      rows: [{ icon: <MessageCircle className="size-5" />, label: "Comments, tags, and messages", screen: "interact" }],
    },
    {
      label: "More info and support",
      rows: [
        { icon: <HelpCircle className="size-5" />, label: "Help", screen: "about" },
        { icon: <Info className="size-5" />, label: "About", screen: "about" },
      ],
    },
  ];
  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          rows: group.rows.filter((row) => !q || row.label.toLowerCase().includes(q) || group.label.toLowerCase().includes(q)),
        }))
        .filter((group) => group.rows.length),
    [q],
  );

  return (
    <div className="px-4 py-4">
      <h1 className="font-display text-3xl font-medium tracking-tight">Settings</h1>
      <label className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-surface px-3">
        <Search className="size-4 text-muted" />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search settings"
          className="h-11 w-full bg-transparent text-sm outline-none"
        />
      </label>
      <button type="button" onClick={() => onOpen("account")} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-surface px-3 py-3 text-left">
        <MediaAvatar src={avatar} name={name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block truncate text-xs text-muted">{username ? `@${username}` : "Edit profile"}</span>
        </span>
        <ChevronRight className="size-4 text-muted" />
      </button>
      {filtered.map((group) => (
        <section key={group.label} className="mt-6">
          <p className="px-1 text-xs font-medium uppercase tracking-wider text-subtle">{group.label}</p>
          <ul className="mt-2 overflow-hidden rounded-2xl border border-border">
            {group.rows.map((row) => (
              <li key={row.label} className="border-b border-border last:border-b-0">
                {row.to ? (
                  <Link to={row.to} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-elevated">
                    {row.icon}
                    <span className="flex-1">
                      <span className="block">{row.label}</span>
                      {row.hint ? <span className="text-xs text-muted">{row.hint}</span> : null}
                    </span>
                    <ChevronRight className="size-4 text-muted" />
                  </Link>
                ) : (
                  <button type="button" onClick={() => row.screen && onOpen(row.screen)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-elevated">
                    {row.icon}
                    <span className="flex-1">{row.label}</span>
                    <ChevronRight className="size-4 text-muted" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="mt-6">
        <p className="px-1 text-xs font-medium uppercase tracking-wider text-subtle">Login</p>
        <div className="mt-2 rounded-2xl border border-border p-4">
          <UserButton />
        </div>
      </section>
    </div>
  );
}

function AccountScreen() {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () =>
      ensureMe({
        data: { displayName: user?.displayName, email: user?.primaryEmail, image: user?.profileImageUrl },
      }),
  });
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");

  useEffect(() => {
    if (!me.data) return;
    setDisplayName(me.data.displayName);
    setUsername(me.data.username);
    setBio(me.data.bio);
  }, [me.data]);

  const mut = useMutation({
    mutationFn: () => updateProfile({ data: { displayName, username, bio } }),
    onSuccess: () => {
      toast("Profile updated");
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (err) => toast(err instanceof Error ? err.message : "Could not save"),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    mut.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 px-4 py-5">
      <div className="flex items-center gap-3">
        <MediaAvatar src={me.data?.avatarUrl} name={displayName || "You"} size="lg" />
        <div>
          <p className="text-sm font-medium">{user?.primaryEmail ?? "Your account"}</p>
          <p className="text-xs text-muted">Name, username, and bio show on your profile.</p>
        </div>
      </div>
      <Field label="Name"><Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} required /></Field>
      <Field label="Username"><Input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20} required /></Field>
      <Field label="Bio"><Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} /></Field>
      <Button type="submit" className="w-full" disabled={mut.isPending}>{mut.isPending ? "Saving…" : "Save profile"}</Button>
    </form>
  );
}

function usePrefs() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["settings"], queryFn: () => getSettings() });
  const mut = useMutation({
    mutationFn: (patch: Partial<AppSettings>) => updateSettings({ data: patch }),
    onSuccess: (next) => {
      queryClient.setQueryData(["settings"], next);
      toast("Saved");
    },
  });
  return { settings, save: (patch: Partial<AppSettings>) => mut.mutate(patch) };
}

function PrivacyScreen() {
  const { settings, save } = usePrefs();
  const s = settings.data;
  return (
    <div className="py-2">
      <Toggle label="Private account" on={Boolean(s?.isPrivate)} onClick={() => s && save({ isPrivate: !s.isPrivate })} />
      <Toggle label="Show activity status" on={Boolean(s?.showActivity)} onClick={() => s && save({ showActivity: !s.showActivity })} />
      <p className="px-4 py-3 text-xs leading-relaxed text-muted">
        A private account means new followers should be people you know. Activity status lets chats show that you are around.
      </p>
    </div>
  );
}

function InteractScreen() {
  const { settings, save } = usePrefs();
  const s = settings.data;
  return (
    <div className="py-2">
      <Toggle label="Allow comments" on={s?.allowComments !== false} onClick={() => s && save({ allowComments: !s.allowComments })} />
      <Toggle label="Allow tags" on={s?.allowTags !== false} onClick={() => s && save({ allowTags: !s.allowTags })} />
      <Toggle label="Allow messages" on={s?.allowMessages !== false} onClick={() => s && save({ allowMessages: !s.allowMessages })} />
      <p className="px-4 py-3 text-xs leading-relaxed text-muted">These choices are saved to your account and used as your preferences.</p>
    </div>
  );
}

function NotifyScreen() {
  const { settings, save } = usePrefs();
  const s = settings.data;
  return (
    <div className="py-2">
      <Toggle label="Likes" on={s?.notifyLikes !== false} onClick={() => s && save({ notifyLikes: !s.notifyLikes })} />
      <Toggle label="Comments" on={s?.notifyComments !== false} onClick={() => s && save({ notifyComments: !s.notifyComments })} />
      <Toggle label="New followers" on={s?.notifyFollows !== false} onClick={() => s && save({ notifyFollows: !s.notifyFollows })} />
      <Toggle label="Messages" on={s?.notifyMessages !== false} onClick={() => s && save({ notifyMessages: !s.notifyMessages })} />
      <Toggle label="Live rooms" on={s?.notifyLive !== false} onClick={() => s && save({ notifyLive: !s.notifyLive })} />
    </div>
  );
}

function ActivityScreen() {
  const activity = useQuery({ queryKey: ["activity"], queryFn: () => getActivity() });
  return (
    <ul>
      {activity.isPending ? <li className="px-4 py-6 text-sm text-muted">Loading your activity…</li> : null}
      {activity.data?.length === 0 ? <li className="px-4 py-6 text-sm text-muted">Likes and comments you leave will show up here.</li> : null}
      {activity.data?.map((item) => (
        <li key={item.id}>
          <ActivityLink item={item} />
        </li>
      ))}
    </ul>
  );
}

function ActivityLink({ item }: { item: ActivityItem }) {
  const inner = (
    <span className="block px-4 py-3 text-sm hover:bg-elevated">
      <span className="block">{item.action === "like" ? "You liked" : "You commented"} · {item.title}</span>
      <span className="text-xs text-muted">{timeAgo(item.createdAt)}</span>
    </span>
  );
  if (item.targetType === "video") {
    return (
      <Link to="/watch/$videoId" params={{ videoId: String(item.targetId) }}>
        {inner}
      </Link>
    );
  }
  return (
    <Link to="/p/$postId" params={{ postId: String(item.targetId) }}>
      {inner}
    </Link>
  );
}

function TimeScreen() {
  const { settings, save } = usePrefs();
  const [minutes, setMinutes] = useState(0);
  useEffect(() => {
    const started = Number(sessionStorage.getItem("pw-started") ?? "0");
    const origin = started || Date.now();
    if (!started) sessionStorage.setItem("pw-started", String(origin));
    const tick = () => setMinutes(Math.max(1, Math.round((Date.now() - origin) / 60000)));
    tick();
    const id = window.setInterval(tick, 15000);
    return () => window.clearInterval(id);
  }, []);
  const limit = settings.data?.dailyMinutes ?? 60;
  return (
    <div className="px-4 py-5">
      <p className="text-sm text-muted">Time on PlayWave this visit</p>
      <p className="mt-1 font-display text-4xl">{minutes} min</p>
      <p className="mt-6 text-xs font-medium uppercase tracking-wider text-subtle">Daily reminder</p>
      <div className="mt-2 flex gap-2">
        {[30, 60, 120].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => save({ dailyMinutes: value })}
            className={cn(
              "h-10 flex-1 rounded-xl border text-sm",
              limit === value ? "border-fg bg-elevated" : "border-border",
            )}
          >
            {value}m
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        PlayWave will keep this reminder at {limit} minutes. It is a preference, not a lock.
      </p>
    </div>
  );
}

function AboutScreen() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="px-4 py-5">
      <div className="flex items-center gap-3">
        <Shield className="size-5" />
        <div>
          <p className="text-sm font-medium">PlayWave</p>
          <p className="text-xs text-muted">Version 1.0 · Shorts, stills, live, and films</p>
        </div>
      </div>
      <ul className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border">
        {HELP.map((item, index) => (
          <li key={item.q}>
            <button type="button" className="w-full px-4 py-3 text-left text-sm" onClick={() => setOpen(open === index ? null : index)}>
              {item.q}
            </button>
            {open === index ? <p className="px-4 pb-3 text-sm leading-relaxed text-muted">{item.a}</p> : null}
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted">
        <UserRound className="size-3.5" /> Made for a family-friendly feed.
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-subtle">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left">
      <span className="text-sm">{label}</span>
      <span className={cn("relative h-6 w-11 rounded-full", on ? "bg-fg" : "bg-elevated")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-bg", on ? "left-5" : "left-0.5")} />
      </span>
    </button>
  );
}
