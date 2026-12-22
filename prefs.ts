import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { ensureOwnProfile, ensureSeeded } from "@/lib/server/seed";
import { loadPosts } from "@/lib/server/api";

export type AppSettings = {
  isPrivate: boolean;
  showActivity: boolean;
  allowComments: boolean;
  allowMessages: boolean;
  allowTags: boolean;
  notifyLikes: boolean;
  notifyComments: boolean;
  notifyFollows: boolean;
  notifyMessages: boolean;
  notifyLive: boolean;
  dailyMinutes: number;
};

export type ActivityItem = {
  id: string;
  action: "like" | "comment";
  targetType: "post" | "video";
  targetId: number;
  title: string;
  createdAt: string;
};

const DEFAULTS: AppSettings = {
  isPrivate: false,
  showActivity: true,
  allowComments: true,
  allowMessages: true,
  allowTags: true,
  notifyLikes: true,
  notifyComments: true,
  notifyFollows: true,
  notifyMessages: true,
  notifyLive: true,
  dailyMinutes: 60,
};

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function asNum(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true";
}

async function ready(userId: string) {
  const sql = await getSql();
  await ensureSeeded(sql);
  await ensureOwnProfile(sql, userId);
  return sql;
}

function mapSettings(row: Record<string, unknown> | undefined): AppSettings {
  if (!row) return DEFAULTS;
  return {
    isPrivate: asBool(row.is_private),
    showActivity: asBool(row.show_activity),
    allowComments: asBool(row.allow_comments),
    allowMessages: asBool(row.allow_messages),
    allowTags: asBool(row.allow_tags),
    notifyLikes: asBool(row.notify_likes),
    notifyComments: asBool(row.notify_comments),
    notifyFollows: asBool(row.notify_follows),
    notifyMessages: asBool(row.notify_messages),
    notifyLive: asBool(row.notify_live),
    dailyMinutes: asNum(row.daily_minutes) || 60,
  };
}

export const getSettings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    await sql`
      insert into user_settings (user_id) values (${context.userId})
      on conflict (user_id) do nothing
    `;
    const rows = await sql`select * from user_settings where user_id = ${context.userId} limit 1`;
    return mapSettings(rows[0] as Record<string, unknown> | undefined);
  });

const patch = z.object({
  isPrivate: z.boolean().optional(),
  showActivity: z.boolean().optional(),
  allowComments: z.boolean().optional(),
  allowMessages: z.boolean().optional(),
  allowTags: z.boolean().optional(),
  notifyLikes: z.boolean().optional(),
  notifyComments: z.boolean().optional(),
  notifyFollows: z.boolean().optional(),
  notifyMessages: z.boolean().optional(),
  notifyLive: z.boolean().optional(),
  dailyMinutes: z.number().int().min(15).max(240).optional(),
});

export const updateSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(patch)
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      insert into user_settings (user_id) values (${context.userId})
      on conflict (user_id) do nothing
    `;
    const current = mapSettings(
      (await sql`select * from user_settings where user_id = ${context.userId} limit 1`)[0] as
        | Record<string, unknown>
        | undefined,
    );
    const next = { ...current, ...data };
    await sql`
      update user_settings set
        is_private = ${next.isPrivate},
        show_activity = ${next.showActivity},
        allow_comments = ${next.allowComments},
        allow_messages = ${next.allowMessages},
        allow_tags = ${next.allowTags},
        notify_likes = ${next.notifyLikes},
        notify_comments = ${next.notifyComments},
        notify_follows = ${next.notifyFollows},
        notify_messages = ${next.notifyMessages},
        notify_live = ${next.notifyLive},
        daily_minutes = ${next.dailyMinutes}
      where user_id = ${context.userId}
    `;
    return next;
  });

export const getActivity = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const likes = await sql<{ target_type: string; target_id: number; created_at: unknown }>`
      select target_type, target_id, created_at from likes
      where user_id = ${context.userId}
      order by created_at desc
      limit 30
    `;
    const comments = await sql<{ target_type: string; target_id: number; body: string; created_at: unknown }>`
      select target_type, target_id, body, created_at from comments
      where user_id = ${context.userId}
      order by created_at desc
      limit 30
    `;
    const items: ActivityItem[] = [];
    for (const row of likes) {
      const targetType = row.target_type === "video" ? "video" : "post";
      const targetId = asNum(row.target_id);
      items.push({
        id: `like-${targetType}-${targetId}`,
        action: "like",
        targetType,
        targetId,
        title: await titleFor(sql, targetType, targetId),
        createdAt: iso(row.created_at),
      });
    }
    for (const row of comments) {
      const targetType = row.target_type === "video" ? "video" : "post";
      const targetId = asNum(row.target_id);
      items.push({
        id: `comment-${targetType}-${targetId}-${iso(row.created_at)}`,
        action: "comment",
        targetType,
        targetId,
        title: row.body,
        createdAt: iso(row.created_at),
      });
    }
    items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return items.slice(0, 40);
  });

async function titleFor(sql: Awaited<ReturnType<typeof ready>>, targetType: "post" | "video", id: number) {
  if (targetType === "video") {
    const rows = await sql<{ title: string }>`select title from videos where id = ${id} limit 1`;
    return rows[0]?.title ?? "a short";
  }
  const rows = await sql<{ caption: string }>`select caption from posts where id = ${id} limit 1`;
  const caption = rows[0]?.caption ?? "a post";
  return caption.length > 72 ? `${caption.slice(0, 72)}…` : caption;
}

export const getArchive = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    return loadPosts(sql, context.userId, { userId: context.userId, archivedOnly: true });
  });

export const setPostArchived = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ postId: z.number(), archived: z.boolean() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      update posts set archived = ${data.archived}
      where id = ${data.postId} and user_id = ${context.userId}
    `;
    return { ok: true };
  });
