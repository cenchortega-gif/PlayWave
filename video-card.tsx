import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import type { VideoItem } from "@/lib/types";
import { formatCount, formatDuration } from "@/lib/utils";
import { MediaAvatar } from "@/components/media-avatar";

export function VideoCard({ video, layout = "grid" }: { video: VideoItem; layout?: "grid" | "row" }) {
  if (layout === "row") {
    return (
      <Link to="/watch/$videoId" params={{ videoId: String(video.id) }} className="flex gap-3">
        <span className="relative w-40 shrink-0 overflow-hidden rounded-xl bg-surface">
          <img src={video.thumbnailUrl} alt="" className="aspect-video w-full object-cover" />
          <span className="absolute bottom-1 right-1 rounded-md bg-bg/80 px-1.5 py-0.5 text-xs tabular-nums">
            {formatDuration(video.durationSeconds)}
          </span>
        </span>
        <span className="min-w-0 py-0.5">
          <span className="line-clamp-2 text-sm font-medium leading-snug">{video.title}</span>
          <span className="mt-1 block text-xs text-muted">{video.displayName}</span>
          <span className="block text-xs text-subtle tabular-nums">
            {formatCount(video.views)} views
          </span>
        </span>
      </Link>
    );
  }

  return (
    <Link to="/watch/$videoId" params={{ videoId: String(video.id) }} className="group block">
      <span className="relative block overflow-hidden rounded-2xl bg-surface">
        <img src={video.thumbnailUrl} alt="" className="aspect-video w-full object-cover" />
        <span className="absolute inset-0 grid place-items-center bg-bg/0 transition-colors duration-150 group-hover:bg-bg/20">
          <Play className="size-10 fill-fg text-fg opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
        </span>
        <span className="absolute bottom-2 right-2 rounded-md bg-bg/80 px-1.5 py-0.5 text-xs tabular-nums">
          {formatDuration(video.durationSeconds)}
        </span>
      </span>
      <span className="mt-3 flex gap-3">
        <MediaAvatar src={video.avatarUrl} name={video.displayName} size="sm" />
        <span className="min-w-0">
          <span className="line-clamp-2 text-sm font-medium leading-snug">{video.title}</span>
          <span className="mt-1 block text-xs text-muted">{video.displayName}</span>
          <span className="block text-xs text-subtle tabular-nums">
            {formatCount(video.views)} views · {video.category}
          </span>
        </span>
      </span>
    </Link>
  );
}
