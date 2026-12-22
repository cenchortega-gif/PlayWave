import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getArchive, setPostArchived } from "@/lib/server/prefs";
import { AppShell } from "@/components/shell";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/archive")({ component: ArchivePage });

function ArchivePage() {
  const queryClient = useQueryClient();
  const archive = useQuery({ queryKey: ["archive"], queryFn: () => getArchive() });
  const restore = useMutation({
    mutationFn: (postId: number) => setPostArchived({ data: { postId, archived: false } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["archive"] });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="font-display text-3xl font-medium tracking-tight">Archive</h1>
        <p className="mt-1 text-sm text-muted">Only you can see posts you moved here. Restore them any time.</p>
        {archive.isPending ? (
          <div className="mt-6 grid grid-cols-3 gap-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square" />
            ))}
          </div>
        ) : archive.data?.length ? (
          <ul className="mt-6 grid grid-cols-3 gap-1">
            {archive.data.map((post) => (
              <li key={post.id} className="relative">
                <Link to="/p/$postId" params={{ postId: String(post.id) }} className="block aspect-square overflow-hidden bg-surface">
                  <img src={post.mediaUrls[0]} alt="" className="size-full object-cover" />
                </Link>
                <button
                  type="button"
                  className="absolute bottom-2 right-2 rounded-md bg-bg/80 px-2 py-1 text-xs"
                  onClick={() => restore.mutate(post.id)}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 text-sm text-muted">Nothing archived. Open one of your posts and choose Archive.</p>
        )}
      </div>
    </AppShell>
  );
}
