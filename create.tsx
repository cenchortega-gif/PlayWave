import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { createPost } from "@/lib/server/api";
import { fileToDataUrl } from "@/lib/image";
import { AppShell } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/create")({ component: CreatePage });

const ROLL = [
  "/media/posts/village.jpg",
  "/media/posts/lanterns.jpg",
  "/media/avatars/atlas.jpg",
  "/media/avatars/scout.jpg",
  "/media/avatars/leo.jpg",
  "/media/avatars/harbor.jpg",
  "/media/avatars/nova.jpg",
  "/media/avatars/court.jpg",
  "/media/avatars/maya.jpg",
  "/media/avatars/pixel.jpg",
];

function CreatePage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>([ROLL[0]!]);
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      createPost({
        data: { caption, location, mediaUrls: selected },
      }),
    onSuccess: (res) => {
      toast("Posted");
      void navigate({ to: "/p/$postId", params: { postId: String(res.id) } });
    },
    onError: () => toast("Could not post that"),
  });

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const url = await fileToDataUrl(file);
      setSelected((prev) => [...prev, url].slice(0, 4));
    } catch {
      toast("Could not read that photo");
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected.length) return;
    mut.mutate();
  }

  function toggle(src: string) {
    setSelected((prev) => {
      if (prev.includes(src)) return prev.filter((s) => s !== src);
      if (prev.length >= 4) return prev;
      return [...prev, src];
    });
  }

  return (
    <AppShell>
      <form onSubmit={onSubmit} className="mx-auto max-w-lg px-4 py-6">
        <h1 className="font-display text-3xl font-medium tracking-tight">New post</h1>
        <p className="mt-1 text-sm text-muted">Pick from the roll or add a photo from your device.</p>

        <div className="mt-6 grid grid-cols-3 gap-1.5">
          {ROLL.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => toggle(src)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-xl",
                selected.includes(src) && "ring-2 ring-ring ring-offset-2 ring-offset-bg",
              )}
            >
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>

        <label className="mt-4 flex h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-border-strong text-sm text-muted">
          Add from device
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </label>

        {selected.length ? (
          <div className="mt-4 flex gap-2 overflow-x-auto">
            {selected.map((src) => (
              <img key={src.slice(0, 40)} src={src} alt="" className="h-20 w-16 rounded-lg object-cover" />
            ))}
          </div>
        ) : null}

        <Textarea
          className="mt-6"
          placeholder="Write a caption"
          value={caption}
          maxLength={2200}
          onChange={(e) => setCaption(e.target.value)}
        />
        <Input
          className="mt-3"
          placeholder="Location"
          value={location}
          maxLength={80}
          onChange={(e) => setLocation(e.target.value)}
        />
        <Button type="submit" className="mt-6 w-full" disabled={!selected.length || mut.isPending}>
          {mut.isPending ? "Sharing…" : "Share"}
        </Button>
      </form>
    </AppShell>
  );
}
