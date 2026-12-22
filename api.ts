import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { ensureOwnProfile, ensureSeeded } from "@/lib/server/seed";
import type {
  ChatMessage,
  CommentItem,
  ConversationPreview,
  FeedPost,
  Notice,
  Profile,
  StoryGroup,
  VideoItem,
} from "@/lib/types";

async function ready(userId: string, hint?: Parameters<typeof ensureOwnProfile>[2]) {
  const sql = await getSql();
  await ensureSeeded(sql);
  await ensureOwnProfile(sql, userId, hint);
  return sql;
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true";
}

function asNum(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function parseMedia(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type ProfileRow = {
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  cover_url: string | null;
  is_creator: boolean | string;
  follower_bonus: number | string;
  created_at: unknown;
  follower_count: number | string;
  following_count: number | string;
  post_count: number | string;
  video_count: number | string;
  is_following: boolean | string;
};

function mapProfile(row: ProfileRow, me: string): Profile {
  return {
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: row.avatar_url,
    coverUrl: row.cover_url,
    isCreator: asBool(row.is_creator),
    followerBonus: asNum(row.follower_bonus),
    followerCount: asNum(row.follower_count) + asNum(row.follower_bonus),
    followingCount: asNum(row.following_count),
    postCount: asNum(row.post_count),
    videoCount: asNum(row.video_count),
    createdAt: iso(row.created_at),
    isFollowing: asBool(row.is_following),
    isSelf: row.user_id === me,
  };
}

async function loadProfile(sql: Sql, me: string, usernameOrId: string): Promise<Profile | null> {
  const rows = await sql<ProfileRow>`
    select
      p.user_id, p.username, p.display_name, p.bio, p.avatar_url, p.cover_url,
      p.is_creator, p.follower_bonus, p.created_at,
      (select count(*) from follows f where f.following_id = p.user_id) as follower_count,
      (select count(*) from follows f where f.follower_id = p.user_id) as following_count,
      (select count(*) from posts po where po.user_id = p.user_id) as post_count,
      (select count(*) from videos v where v.user_id = p.user_id) as video_count,
      exists(select 1 from follows f where f.follower_id = ${me} and f.following_id = p.user_id) as is_following
    from profiles p
    where p.username = ${usernameOrId} or p.user_id = ${usernameOrId}
    limit 1
  `;
  const row = rows[0];
  return row ? mapProfile(row, me) : null;
}

type PostRow = {
  id: number;
  user_id: string;
  kind: string;
  caption: string;
  media_json: string;
  location: string | null;
  created_at: unknown;
  username: string;
  display_name: string;
  avatar_url: string | null;
  like_count: number | string;
  comment_count: number | string;
  liked: boolean | string;
  saved: boolean | string;
};

function mapPost(row: PostRow): FeedPost {
  const kind = row.kind === "carousel" || row.kind === "reel" ? row.kind : "photo";
  return {
    id: asNum(row.id),
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    kind,
    caption: row.caption,
    mediaUrls: parseMedia(row.media_json),
    location: row.location,
    likeCount: asNum(row.like_count),
    commentCount: asNum(row.comment_count),
    liked: asBool(row.liked),
    saved: asBool(row.saved),
    createdAt: iso(row.created_at),
  };
}

export async function loadPosts(
  sql: Sql,
  me: string,
  opts: { userId?: string; savedOnly?: boolean; ids?: number[]; archivedOnly?: boolean } = {},
): Promise<FeedPost[]> {
  const archivedOnly = opts.archivedOnly ?? false;
  const rows = await sql<PostRow>`
    select
      p.id, p.user_id, p.kind, p.caption, p.media_json, p.location, p.created_at,
      pr.username, pr.display_name, pr.avatar_url,
      (select count(*) from likes l where l.target_type = 'post' and l.target_id = p.id) as like_count,
      (select count(*) from comments c where c.target_type = 'post' and c.target_id = p.id) as comment_count,
      exists(select 1 from likes l where l.user_id = ${me} and l.target_type = 'post' and l.target_id = p.id) as liked,
      exists(select 1 from saves s where s.user_id = ${me} and s.post_id = p.id) as saved
    from posts p
    join profiles pr on pr.user_id = p.user_id
    where
      (${opts.userId ?? null}::text is null or p.user_id = ${opts.userId ?? null})
      and (${opts.savedOnly ?? false} = false or exists(select 1 from saves s where s.user_id = ${me} and s.post_id = p.id))
      and (
        (${archivedOnly} = true and p.archived = true and p.user_id = ${me})
        or (${archivedOnly} = false and p.archived = false)
      )
    order by p.created_at desc
    limit 60
  `;
  return rows.map(mapPost);
}

type VideoRow = {
  id: number;
  user_id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  duration_seconds: number | string;
  views: number | string;
  category: string;
  created_at: unknown;
  username: string;
  display_name: string;
  avatar_url: string | null;
  like_count: number | string;
  comment_count: number | string;
  liked: boolean | string;
  saved: boolean | string;
  is_following: boolean | string;
};

function mapVideo(row: VideoRow): VideoItem {
  return {
    id: asNum(row.id),
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    title: row.title,
    description: row.description,
    videoUrl: row.video_url,
    thumbnailUrl: row.thumbnail_url,
    durationSeconds: asNum(row.duration_seconds),
    views: asNum(row.views),
    category: row.category,
    likeCount: asNum(row.like_count),
    commentCount: asNum(row.comment_count),
    liked: asBool(row.liked),
    saved: asBool(row.saved),
    isFollowing: asBool(row.is_following),
    createdAt: iso(row.created_at),
  };
}

async function loadVideos(sql: Sql, me: string, opts: { userId?: string; id?: number; savedOnly?: boolean } = {}): Promise<VideoItem[]> {
  const rows = await sql<VideoRow>`
    select
      v.id, v.user_id, v.title, v.description, v.video_url, v.thumbnail_url,
      v.duration_seconds, v.views, v.category, v.created_at,
      pr.username, pr.display_name, pr.avatar_url,
      (select count(*) from likes l where l.target_type = 'video' and l.target_id = v.id) as like_count,
      (select count(*) from comments c where c.target_type = 'video' and c.target_id = v.id) as comment_count,
      exists(select 1 from likes l where l.user_id = ${me} and l.target_type = 'video' and l.target_id = v.id) as liked,
      exists(select 1 from video_saves s where s.user_id = ${me} and s.video_id = v.id) as saved,
      exists(select 1 from follows f where f.follower_id = ${me} and f.following_id = v.user_id) as is_following
    from videos v
    join profiles pr on pr.user_id = v.user_id
    where
      (${opts.userId ?? null}::text is null or v.user_id = ${opts.userId ?? null})
      and (${opts.id ?? null}::int is null or v.id = ${opts.id ?? null})
      and (${opts.savedOnly ?? false} = false or exists(select 1 from video_saves s where s.user_id = ${me} and s.video_id = v.id))
    order by v.created_at desc
    limit 48
  `;
  return rows.map(mapVideo);
}

async function notify(
  sql: Sql,
  recipientId: string,
  actorId: string,
  kind: string,
  targetType?: string,
  targetId?: number,
) {
  if (recipientId === actorId) return;
  await sql`
    insert into notifications (user_id, actor_id, kind, target_type, target_id)
    values (${recipientId}, ${actorId}, ${kind}, ${targetType ?? null}, ${targetId ?? null})
  `;
}

export const ensureMe = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      displayName: z.string().nullable().optional(),
      email: z.string().nullable().optional(),
      image: z.string().nullable().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId, data);
    return loadProfile(sql, context.userId, context.userId);
  });

export const getFeed = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    return loadPosts(sql, context.userId);
  });

export const getStories = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const rows = await sql<{
      id: number;
      user_id: string;
      media_url: string;
      created_at: unknown;
      username: string;
      display_name: string;
      avatar_url: string | null;
      seen: boolean | string;
    }>`
      select
        s.id, s.user_id, s.media_url, s.created_at,
        pr.username, pr.display_name, pr.avatar_url,
        exists(select 1 from story_views sv where sv.user_id = ${context.userId} and sv.story_user_id = s.user_id) as seen
      from stories s
      join profiles pr on pr.user_id = s.user_id
      where s.expires_at > now()
      order by s.created_at desc
    `;
    const groups = new Map<string, StoryGroup>();
    for (const row of rows) {
      let group = groups.get(row.user_id);
      if (!group) {
        group = {
          userId: row.user_id,
          username: row.username,
          displayName: row.display_name,
          avatarUrl: row.avatar_url,
          seen: asBool(row.seen),
          items: [],
        };
        groups.set(row.user_id, group);
      }
      group.items.push({ id: asNum(row.id), mediaUrl: row.media_url, createdAt: iso(row.created_at) });
    }
    return [...groups.values()];
  });

export const markStorySeen = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ userId: z.string() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      insert into story_views (user_id, story_user_id)
      values (${context.userId}, ${data.userId})
      on conflict (user_id, story_user_id) do update set viewed_at = now()
    `;
    return { ok: true };
  });

export const getSuggestions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const rows = await sql<ProfileRow>`
      select
        p.user_id, p.username, p.display_name, p.bio, p.avatar_url, p.cover_url,
        p.is_creator, p.follower_bonus, p.created_at,
        (select count(*) from follows f where f.following_id = p.user_id) as follower_count,
        (select count(*) from follows f where f.follower_id = p.user_id) as following_count,
        (select count(*) from posts po where po.user_id = p.user_id) as post_count,
        (select count(*) from videos v where v.user_id = p.user_id) as video_count,
        exists(select 1 from follows f where f.follower_id = ${context.userId} and f.following_id = p.user_id) as is_following
      from profiles p
      where p.user_id <> ${context.userId}
        and not exists(select 1 from follows f where f.follower_id = ${context.userId} and f.following_id = p.user_id)
      order by p.follower_bonus desc
      limit 6
    `;
    return rows.map((row) => mapProfile(row, context.userId));
  });

export const getPost = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const posts = await sql<PostRow>`
      select
        p.id, p.user_id, p.kind, p.caption, p.media_json, p.location, p.created_at,
        pr.username, pr.display_name, pr.avatar_url,
        (select count(*) from likes l where l.target_type = 'post' and l.target_id = p.id) as like_count,
        (select count(*) from comments c where c.target_type = 'post' and c.target_id = p.id) as comment_count,
        exists(select 1 from likes l where l.user_id = ${context.userId} and l.target_type = 'post' and l.target_id = p.id) as liked,
        exists(select 1 from saves s where s.user_id = ${context.userId} and s.post_id = p.id) as saved
      from posts p
      join profiles pr on pr.user_id = p.user_id
      where p.id = ${data.id}
      limit 1
    `;
    return posts[0] ? mapPost(posts[0]) : null;
  });

export const getComments = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ targetType: z.enum(["post", "video"]), targetId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const rows = await sql<{
      id: number;
      user_id: string;
      body: string;
      created_at: unknown;
      username: string;
      display_name: string;
      avatar_url: string | null;
    }>`
      select c.id, c.user_id, c.body, c.created_at, pr.username, pr.display_name, pr.avatar_url
      from comments c
      join profiles pr on pr.user_id = c.user_id
      where c.target_type = ${data.targetType} and c.target_id = ${data.targetId}
      order by c.created_at asc
      limit 80
    `;
    return rows.map(
      (row): CommentItem => ({
        id: asNum(row.id),
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        body: row.body,
        createdAt: iso(row.created_at),
      }),
    );
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      targetType: z.enum(["post", "video"]),
      targetId: z.number(),
      body: z.string().min(1).max(500),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const body = data.body.trim();
    if (!body) return { ok: false };
    await sql`
      insert into comments (user_id, target_type, target_id, body)
      values (${context.userId}, ${data.targetType}, ${data.targetId}, ${body})
    `;
    if (data.targetType === "post") {
      const owner = await sql<{ user_id: string }>`select user_id from posts where id = ${data.targetId}`;
      if (owner[0]) await notify(sql, owner[0].user_id, context.userId, "comment", "post", data.targetId);
    } else {
      const owner = await sql<{ user_id: string }>`select user_id from videos where id = ${data.targetId}`;
      if (owner[0]) await notify(sql, owner[0].user_id, context.userId, "comment", "video", data.targetId);
    }
    return { ok: true };
  });

export const toggleLike = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ targetType: z.enum(["post", "video"]), targetId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const existing = await sql`
      select 1 from likes
      where user_id = ${context.userId} and target_type = ${data.targetType} and target_id = ${data.targetId}
      limit 1
    `;
    if (existing.length) {
      await sql`
        delete from likes
        where user_id = ${context.userId} and target_type = ${data.targetType} and target_id = ${data.targetId}
      `;
      return { liked: false };
    }
    await sql`
      insert into likes (user_id, target_type, target_id)
      values (${context.userId}, ${data.targetType}, ${data.targetId})
    `;
    if (data.targetType === "post") {
      const owner = await sql<{ user_id: string }>`select user_id from posts where id = ${data.targetId}`;
      if (owner[0]) await notify(sql, owner[0].user_id, context.userId, "like", "post", data.targetId);
    } else {
      const owner = await sql<{ user_id: string }>`select user_id from videos where id = ${data.targetId}`;
      if (owner[0]) await notify(sql, owner[0].user_id, context.userId, "like", "video", data.targetId);
    }
    return { liked: true };
  });

export const toggleSave = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ postId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const existing = await sql`
      select 1 from saves where user_id = ${context.userId} and post_id = ${data.postId} limit 1
    `;
    if (existing.length) {
      await sql`delete from saves where user_id = ${context.userId} and post_id = ${data.postId}`;
      return { saved: false };
    }
    await sql`insert into saves (user_id, post_id) values (${context.userId}, ${data.postId})`;
    return { saved: true };
  });

export const toggleVideoSave = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ videoId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const existing = await sql`
      select 1 from video_saves where user_id = ${context.userId} and video_id = ${data.videoId} limit 1
    `;
    if (existing.length) {
      await sql`delete from video_saves where user_id = ${context.userId} and video_id = ${data.videoId}`;
      return { saved: false };
    }
    await sql`insert into video_saves (user_id, video_id) values (${context.userId}, ${data.videoId})`;
    return { saved: true };
  });

export const toggleFollow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ userId: z.string() }))
  .handler(async ({ context, data }) => {
    if (data.userId === context.userId) return { following: false };
    const sql = await ready(context.userId);
    const existing = await sql`
      select 1 from follows where follower_id = ${context.userId} and following_id = ${data.userId} limit 1
    `;
    if (existing.length) {
      await sql`delete from follows where follower_id = ${context.userId} and following_id = ${data.userId}`;
      return { following: false };
    }
    await sql`insert into follows (follower_id, following_id) values (${context.userId}, ${data.userId})`;
    await notify(sql, data.userId, context.userId, "follow");
    return { following: true };
  });

export const createPost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      caption: z.string().max(2200),
      location: z.string().max(80).optional(),
      mediaUrls: z.array(z.string().min(1)).min(1).max(4),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const kind = data.mediaUrls.length > 1 ? "carousel" : "photo";
    const rows = await sql<{ id: number }>`
      insert into posts (user_id, kind, caption, media_json, location)
      values (
        ${context.userId},
        ${kind},
        ${data.caption.trim()},
        ${JSON.stringify(data.mediaUrls)},
        ${data.location?.trim() || null}
      )
      returning id
    `;
    return { id: rows[0]!.id };
  });

export const getProfileByUsername = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ username: z.string() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const profile = await loadProfile(sql, context.userId, data.username);
    if (!profile) return { profile: null, posts: [] as FeedPost[], videos: [] as VideoItem[] };
    const [posts, videos] = await Promise.all([
      loadPosts(sql, context.userId, { userId: profile.userId }),
      loadVideos(sql, context.userId, { userId: profile.userId }),
    ]);
    return { profile, posts, videos };
  });

export const getSaved = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    return loadPosts(sql, context.userId, { savedOnly: true });
  });

export const getSavedVideos = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    return loadVideos(sql, context.userId, { savedOnly: true });
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      displayName: z.string().min(1).max(40),
      bio: z.string().max(160),
      username: z.string().min(3).max(20),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const username = data.username.toLowerCase().replace(/[^a-z0-9._]/g, "");
    if (username.length < 3) throw new Error("Username is too short");
    const clash = await sql`
      select 1 from profiles where username = ${username} and user_id <> ${context.userId} limit 1
    `;
    if (clash.length) throw new Error("That username is taken");
    await sql`
      update profiles
      set display_name = ${data.displayName.trim()}, bio = ${data.bio.trim()}, username = ${username}
      where user_id = ${context.userId}
    `;
    return loadProfile(sql, context.userId, context.userId);
  });

export const searchAll = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ q: z.string() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const q = `%${data.q.trim().toLowerCase()}%`;
    if (data.q.trim().length < 1) return { profiles: [] as Profile[], posts: [] as FeedPost[], videos: [] as VideoItem[] };
    const profiles = await sql<ProfileRow>`
      select
        p.user_id, p.username, p.display_name, p.bio, p.avatar_url, p.cover_url,
        p.is_creator, p.follower_bonus, p.created_at,
        (select count(*) from follows f where f.following_id = p.user_id) as follower_count,
        (select count(*) from follows f where f.follower_id = p.user_id) as following_count,
        (select count(*) from posts po where po.user_id = p.user_id) as post_count,
        (select count(*) from videos v where v.user_id = p.user_id) as video_count,
        exists(select 1 from follows f where f.follower_id = ${context.userId} and f.following_id = p.user_id) as is_following
      from profiles p
      where lower(p.username) like ${q} or lower(p.display_name) like ${q}
      order by p.follower_bonus desc
      limit 12
    `;
    const posts = await sql<PostRow>`
      select
        p.id, p.user_id, p.kind, p.caption, p.media_json, p.location, p.created_at,
        pr.username, pr.display_name, pr.avatar_url,
        (select count(*) from likes l where l.target_type = 'post' and l.target_id = p.id) as like_count,
        (select count(*) from comments c where c.target_type = 'post' and c.target_id = p.id) as comment_count,
        exists(select 1 from likes l where l.user_id = ${context.userId} and l.target_type = 'post' and l.target_id = p.id) as liked,
        exists(select 1 from saves s where s.user_id = ${context.userId} and s.post_id = p.id) as saved
      from posts p
      join profiles pr on pr.user_id = p.user_id
      where (lower(p.caption) like ${q} or lower(coalesce(p.location, '')) like ${q})
        and p.archived = false
      order by p.created_at desc
      limit 20
    `;
    const videos = await sql<VideoRow>`
      select
        v.id, v.user_id, v.title, v.description, v.video_url, v.thumbnail_url,
        v.duration_seconds, v.views, v.category, v.created_at,
        pr.username, pr.display_name, pr.avatar_url,
        (select count(*) from likes l where l.target_type = 'video' and l.target_id = v.id) as like_count,
        (select count(*) from comments c where c.target_type = 'video' and c.target_id = v.id) as comment_count,
        exists(select 1 from likes l where l.user_id = ${context.userId} and l.target_type = 'video' and l.target_id = v.id) as liked,
        exists(select 1 from video_saves s where s.user_id = ${context.userId} and s.video_id = v.id) as saved,
        exists(select 1 from follows f where f.follower_id = ${context.userId} and f.following_id = v.user_id) as is_following
      from videos v
      join profiles pr on pr.user_id = v.user_id
      where lower(v.title) like ${q} or lower(v.description) like ${q} or lower(v.category) like ${q}
      order by v.views desc
      limit 12
    `;
    return {
      profiles: profiles.map((row) => mapProfile(row, context.userId)),
      posts: posts.map(mapPost),
      videos: videos.map(mapVideo),
    };
  });

export const getVideos = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    return loadVideos(sql, context.userId);
  });

export const getVideo = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const list = await loadVideos(sql, context.userId, { id: data.id });
    return list[0] ?? null;
  });

export const recordWatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ videoId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const inserted = await sql<{ user_id: string }>`
      insert into watch_history (user_id, video_id)
      values (${context.userId}, ${data.videoId})
      on conflict (user_id, video_id) do nothing
      returning user_id
    `;
    if (inserted.length) {
      await sql`update videos set views = views + 1 where id = ${data.videoId}`;
    } else {
      await sql`
        update watch_history set watched_at = now()
        where user_id = ${context.userId} and video_id = ${data.videoId}
      `;
    }
    return { ok: true };
  });

export const getConversations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const rows = await sql<{
      id: number;
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      last_body: string | null;
      last_at: unknown;
    }>`
      select
        c.id,
        pr.user_id, pr.username, pr.display_name, pr.avatar_url,
        (select m.body from messages m where m.conversation_id = c.id order by m.created_at desc limit 1) as last_body,
        (select m.created_at from messages m where m.conversation_id = c.id order by m.created_at desc limit 1) as last_at
      from conversations c
      join conversation_members mine on mine.conversation_id = c.id and mine.user_id = ${context.userId}
      join conversation_members other on other.conversation_id = c.id and other.user_id <> ${context.userId}
      join profiles pr on pr.user_id = other.user_id
      order by last_at desc nulls last
    `;
    return rows.map(
      (row): ConversationPreview => ({
        id: asNum(row.id),
        other: {
          userId: row.user_id,
          username: row.username,
          displayName: row.display_name,
          avatarUrl: row.avatar_url,
        },
        lastBody: row.last_body ?? "Say hello",
        lastAt: iso(row.last_at ?? new Date()),
      }),
    );
  });

export const getMessages = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ conversationId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const member = await sql`
      select 1 from conversation_members
      where conversation_id = ${data.conversationId} and user_id = ${context.userId}
      limit 1
    `;
    if (!member.length) return [] as ChatMessage[];
    const rows = await sql<{
      id: number;
      conversation_id: number;
      sender_id: string;
      body: string;
      created_at: unknown;
    }>`
      select id, conversation_id, sender_id, body, created_at
      from messages
      where conversation_id = ${data.conversationId}
      order by created_at asc
      limit 200
    `;
    return rows.map(
      (row): ChatMessage => ({
        id: asNum(row.id),
        conversationId: asNum(row.conversation_id),
        senderId: row.sender_id,
        body: row.body,
        createdAt: iso(row.created_at),
      }),
    );
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ conversationId: z.number(), body: z.string().min(1).max(1000) }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const member = await sql`
      select 1 from conversation_members
      where conversation_id = ${data.conversationId} and user_id = ${context.userId}
      limit 1
    `;
    if (!member.length) return { ok: false };
    const body = data.body.trim();
    if (!body) return { ok: false };
    await sql`
      insert into messages (conversation_id, sender_id, body)
      values (${data.conversationId}, ${context.userId}, ${body})
    `;
    const other = await sql<{ user_id: string }>`
      select user_id from conversation_members
      where conversation_id = ${data.conversationId} and user_id <> ${context.userId}
    `;
    if (other[0]) await notify(sql, other[0].user_id, context.userId, "message", "conversation", data.conversationId);
    return { ok: true };
  });

export const openConversation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ userId: z.string() }))
  .handler(async ({ context, data }) => {
    if (data.userId === context.userId) return { id: null as number | null };
    const sql = await ready(context.userId);
    const found = await sql<{ id: number }>`
      select cm.conversation_id as id
      from conversation_members cm
      join conversation_members cm2 on cm2.conversation_id = cm.conversation_id
      where cm.user_id = ${context.userId} and cm2.user_id = ${data.userId}
      limit 1
    `;
    if (found[0]) return { id: asNum(found[0].id) };
    const conv = await sql<{ id: number }>`insert into conversations default values returning id`;
    const id = conv[0]!.id;
    await sql`insert into conversation_members (conversation_id, user_id) values (${id}, ${context.userId})`;
    await sql`insert into conversation_members (conversation_id, user_id) values (${id}, ${data.userId})`;
    return { id };
  });

export const getNotifications = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const rows = await sql<{
      id: number;
      kind: string;
      actor_id: string;
      target_type: string | null;
      target_id: number | null;
      read: boolean | string;
      created_at: unknown;
      username: string;
      display_name: string;
      avatar_url: string | null;
    }>`
      select
        n.id, n.kind, n.actor_id, n.target_type, n.target_id, n.read, n.created_at,
        pr.username, pr.display_name, pr.avatar_url
      from notifications n
      join profiles pr on pr.user_id = n.actor_id
      where n.user_id = ${context.userId}
      order by n.created_at desc
      limit 40
    `;
    return rows.map(
      (row): Notice => ({
        id: asNum(row.id),
        kind: row.kind,
        actorId: row.actor_id,
        actorUsername: row.username,
        actorDisplayName: row.display_name,
        actorAvatarUrl: row.avatar_url,
        targetType: row.target_type,
        targetId: row.target_id == null ? null : asNum(row.target_id),
        read: asBool(row.read),
        createdAt: iso(row.created_at),
      }),
    );
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    await sql`update notifications set read = true where user_id = ${context.userId} and read = false`;
    return { ok: true };
  });

