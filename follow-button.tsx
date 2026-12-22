import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toggleFollow } from "@/lib/server/api";
import { Button } from "@/components/ui/button";

export function FollowButton({
  userId,
  following,
  isSelf,
}: {
  userId: string;
  following: boolean;
  isSelf?: boolean;
}) {
  const queryClient = useQueryClient();
  const mut = useMutation({
    mutationFn: () => toggleFollow({ data: { userId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries();
    },
  });
  if (isSelf) return null;
  const on = mut.data?.following ?? following;
  return (
    <Button
      type="button"
      size="sm"
      variant={on ? "outline" : "default"}
      onClick={() => mut.mutate()}
      disabled={mut.isPending}
    >
      {on ? "Following" : "Follow"}
    </Button>
  );
}
