import { Link } from "@tanstack/react-router";
import { LogoMark, Wordmark } from "@/components/logo";
import { Button } from "@/components/ui/button";

export function Landing() {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-bg text-fg">
      <img
        src="/media/posts/village.jpg"
        alt=""
        className="absolute inset-0 size-full object-cover opacity-50"
      />
      <div className="absolute inset-0 bg-linear-to-t from-bg via-bg/70 to-bg/30" />
      <div className="relative mx-auto flex min-h-dvh max-w-lg flex-col justify-end px-6 pb-12 pt-10">
        <div className="mb-auto flex items-center gap-2">
          <LogoMark className="size-8" />
          <Wordmark />
        </div>
        <p className="font-display text-5xl font-medium leading-tight tracking-tight">
          See it.
          <br />
          Play it.
          <br />
          Share it.
        </p>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-muted">
          PlayWave is shorts, stills, live rooms, and longer films — one place to watch and post.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link to="/signup">
            <Button className="w-full" size="lg">
              Create account
            </Button>
          </Link>
          <Link to="/login">
            <Button className="w-full" size="lg" variant="outline">
              Sign in
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
