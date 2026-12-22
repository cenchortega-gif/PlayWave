import { type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Bell,
  Clapperboard,
  Compass,
  Film,
  Home,
  Phone,
  PlusSquare,
  Radio,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUser, useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureMe, getNotifications } from "@/lib/server/api";
import { incomingCall, setCallStatus } from "@/lib/server/realtime";
import { cn } from "@/lib/utils";
import { LogoMark, Wordmark } from "@/components/logo";
import { MediaAvatar } from "@/components/media-avatar";
import { Skeleton } from "@/components/ui/skeleton";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/watch", label: "Watch", icon: Clapperboard },
  { to: "/live", label: "Live", icon: Radio },
  { to: "/reels", label: "Shorts", icon: Film },
  { to: "/messages", label: "Chats", icon: Send },
  { to: "/notifications", label: "Alerts", icon: Bell },
  { to: "/create", label: "Create", icon: PlusSquare },
] as const;

export function AppShell({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <ShellSkeleton />;
  if (!user) return <RedirectToSignIn />;
  return <AuthedShell bare={bare}>{children}</AuthedShell>;
}

function AuthedShell({ children, bare }: { children: ReactNode; bare?: boolean }) {
  const user = useCurrentUser();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () =>
      ensureMe({
        data: {
          displayName: user?.displayName,
          email: user?.primaryEmail,
          image: user?.profileImageUrl,
        },
      }),
  });
  const notices = useQuery({
    queryKey: ["notifications"],
    queryFn: () => getNotifications(),
  });
  const unread = notices.data?.filter((n) => !n.read).length ?? 0;
  const profileTo = me.data?.username ? `/u/${me.data.username}` : "/settings";

  if (me.isPending) return <ShellSkeleton />;
  if (bare) {
    return (
      <div className="h-dvh overflow-hidden bg-black text-white">
        <IncomingCall pathname={pathname} />
        {children}
      </div>
    );
  }
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border px-4 py-6 lg:flex">
        <Link to="/" className="mb-8 flex items-center gap-2.5 px-2">
          <LogoMark className="size-8" />
          <Wordmark />
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex h-12 items-center gap-3 rounded-2xl px-3 text-sm transition-colors duration-150",
                  active ? "bg-elevated text-fg" : "text-muted hover:bg-elevated hover:text-fg",
                )}
              >
                <span className="relative">
                  <Icon className="size-5" strokeWidth={active ? 2.2 : 1.7} />
                  {item.to === "/notifications" && unread > 0 ? (
                    <span className="absolute -right-1 -top-1 size-2 rounded-full bg-like" />
                  ) : null}
                </span>
                {item.label}
              </Link>
            );
          })}
          <Link
            to="/search"
            className={cn(
              "flex h-12 items-center gap-3 rounded-2xl px-3 text-sm transition-colors duration-150",
              pathname.startsWith("/search")
                ? "bg-elevated text-fg"
                : "text-muted hover:bg-elevated hover:text-fg",
            )}
          >
            <Search className="size-5" />
            Search
          </Link>
        </nav>
        <Link
          to={profileTo}
          className="mt-auto flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-elevated"
        >
          <MediaAvatar src={me.data?.avatarUrl ?? user?.profileImageUrl} name={me.data?.displayName ?? "You"} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">
              {me.data?.displayName ?? user?.displayName ?? "You"}
            </span>
            <span className="block truncate text-xs text-muted">
              {me.data ? `@${me.data.username}` : "Profile"}
            </span>
          </span>
        </Link>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-bg/90 px-3 backdrop-blur lg:hidden">
        <Link to="/" className="flex items-center gap-2">
          <LogoMark className="size-7" />
          <Wordmark className="text-xl" />
        </Link>
        <div className="flex items-center gap-1">
          <Link to="/live" className="grid size-11 place-items-center text-fg" aria-label="Live">
            <Radio className="size-5" />
          </Link>
          <Link to="/watch" className="grid size-11 place-items-center text-fg" aria-label="Watch">
            <Clapperboard className="size-5" />
          </Link>
          <Link to="/search" className="grid size-11 place-items-center text-fg" aria-label="Search">
            <Search className="size-5" />
          </Link>
          <Link to="/notifications" className="relative grid size-11 place-items-center text-fg" aria-label="Alerts">
            <Bell className="size-5" />
            {unread > 0 ? <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-like" /> : null}
          </Link>
          <Link to="/messages" className="grid size-11 place-items-center text-fg" aria-label="Chats">
            <Send className="size-5" />
          </Link>
        </div>
      </header>

      <main className="lg:pl-60">
        <IncomingCall pathname={pathname} />
        <div className="pb-20 lg:pb-0">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex h-16 items-center justify-around border-t border-border bg-bg/95 px-2 backdrop-blur lg:hidden">
        <Link to="/" className={tabClass(pathname === "/")} aria-label="Home">
          <Home className="size-6" strokeWidth={pathname === "/" ? 2.2 : 1.7} />
        </Link>
        <Link to="/explore" className={tabClass(pathname.startsWith("/explore"))} aria-label="Explore">
          <Compass className="size-6" strokeWidth={pathname.startsWith("/explore") ? 2.2 : 1.7} />
        </Link>
        <Link to="/create" className={tabClass(pathname.startsWith("/create"))} aria-label="Create">
          <PlusSquare className="size-6" strokeWidth={pathname.startsWith("/create") ? 2.2 : 1.7} />
        </Link>
        <Link to="/reels" className={tabClass(pathname.startsWith("/reels"))} aria-label="Shorts">
          <Film className="size-6" strokeWidth={pathname.startsWith("/reels") ? 2.2 : 1.7} />
        </Link>
        <Link to={profileTo} className={tabClass(pathname.startsWith("/u/"))} aria-label="Profile">
          {me.data?.avatarUrl ? (
            <MediaAvatar src={me.data.avatarUrl} name={me.data.displayName} size="xs" />
          ) : (
            <UserRound className="size-6" />
          )}
        </Link>
      </nav>
    </div>
  );
}

function tabClass(active: boolean) {
  return cn("grid size-12 place-items-center", active ? "text-fg" : "text-muted");
}

function IncomingCall({ pathname }: { pathname: string }) {
  const incoming = useQuery({
    queryKey: ["incoming-call"],
    queryFn: () => incomingCall(),
    refetchInterval: 2500,
  });
  const decline = useMutation({
    mutationFn: (id: number) => setCallStatus({ data: { id, status: "ended" } }),
  });
  const call = incoming.data;
  if (!call || pathname.startsWith(`/call/${call.id}`)) return null;
  return (
    <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-elevated px-4 py-3">
      <Phone className="size-4" />
      <p className="min-w-0 flex-1 truncate text-sm">
        <span className="font-medium">{call.other.displayName}</span> is calling · {call.kind}
      </p>
      <button
        type="button"
        className="text-sm text-muted"
        onClick={() => {
          decline.mutate(call.id);
          incoming.refetch();
        }}
      >
        Decline
      </button>
      <Link to="/call/$callId" params={{ callId: String(call.id) }} className="text-sm font-medium">
        Answer
      </Link>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh bg-bg p-6">
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 pt-24">
        <LogoMark className="size-12 text-muted" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  );
}
