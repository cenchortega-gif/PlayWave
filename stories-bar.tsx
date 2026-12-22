import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { markStorySeen } from "@/lib/server/api";
import type { StoryGroup } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MediaAvatar } from "@/components/media-avatar";

export function StoriesBar({ stories }: { stories: StoryGroup[] }) {
  const [open, setOpen] = useState<StoryGroup | null>(null);
  const queryClient = useQueryClient();
  const seen = useMutation({
    mutationFn: (userId: string) => markStorySeen({ data: { userId } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["stories"] }),
  });

  return (
    <>
      <div className="hide-scrollbar flex gap-4 overflow-x-auto border-b border-border px-4 py-3">
        {stories.map((story) => (
          <button
            key={story.userId}
            type="button"
            className="flex w-16 shrink-0 flex-col items-center gap-1"
            onClick={() => {
              setOpen(story);
              seen.mutate(story.userId);
            }}
          >
            <span className={cn("rounded-full p-px", story.seen ? "story-ring-seen" : "story-ring")}>
              <span className="block rounded-full bg-bg p-0.5">
                <MediaAvatar src={story.avatarUrl} name={story.displayName} />
              </span>
            </span>
            <span className="w-full truncate text-center text-xs text-muted">{story.username}</span>
          </button>
        ))}
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 bg-bg">
          <button
            type="button"
            className="absolute inset-0"
            aria-label="Close story"
            onClick={() => setOpen(null)}
          />
          <img src={open.items[0]?.mediaUrl} alt="" className="pointer-events-none size-full object-cover" />
          <div className="absolute inset-x-0 top-0 z-10 bg-linear-to-b from-bg/70 to-transparent p-4 pt-8">
            <div className="flex items-center gap-3">
              <MediaAvatar src={open.avatarUrl} name={open.displayName} size="sm" />
              <span className="flex-1 text-sm font-medium">{open.username}</span>
              <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="grid size-11 place-items-center">
                <X className="size-6" />
              </button>
            </div>
            <div className="mt-3 h-0.5 overflow-hidden rounded-full bg-fg/25">
              <div className="h-full w-2/3 bg-fg" />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
