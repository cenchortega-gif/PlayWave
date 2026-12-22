import { type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-border bg-elevated px-3 text-sm text-fg placeholder:text-subtle",
        "outline-none transition-shadow duration-150 focus:ring-2 focus:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-28 w-full rounded-xl border border-border bg-elevated px-3 py-2.5 text-sm text-fg placeholder:text-subtle",
        "outline-none transition-shadow duration-150 focus:ring-2 focus:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}
