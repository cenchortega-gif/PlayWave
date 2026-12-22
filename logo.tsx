import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("text-fg", className)} aria-hidden="true">
      <path
        d="M3.5 21.5c3.2 3.4 5.2 3.2 7.6-.2 2.2-3.1 4.2-3.1 6.4 0 2.4 3.4 4.4 3.6 7.6.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="M11.2 6.8v10.2l8.4-5.1-8.4-5.1z" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-2xl font-medium tracking-tight text-fg", className)}>
      PlayWave
    </span>
  );
}
