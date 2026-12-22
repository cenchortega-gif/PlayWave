import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { ensureOwnProfile, ensureSeeded } from "@/lib/server/seed";
import type { CallSession, LiveChatLine, LiveSession } from "@/lib/types";

async function ready(userId: string) {
  const sql = await getSql();
  await ensureSeeded(sql);
  await ensureOwnProfile(sql, userId);
  await ensureLiveSeed(sql);
  return sql;
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function asNum(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

async function ensureLiveSeed(sql: Sql) {
  const existing = await sql`select 1 from live_sessions where host_id = 'seed-atlas' limit 1`;
  if (existing.length) return;
  await sql`
    insert into live_sessions (host_id, title, playback_url, thumbnail_url, viewer_bonus, hearts)
    values
      ('seed-atlas', 'Dawn on the ridge', '/media/videos/ridge.mp4', '/media/thumbs/ridge.jpg', 842, 1204),
      ('seed-maya', 'Walking the cliffs', '/media/videos/cliffs.mp4', '/media/thumbs/cliffs.jpg', 510, 640),
      ('seed-scout', 'Field day with Scout', '/media/videos/field.mp4', '/media/thumbs/field.jpg', 1206, 2301)
  `;
  await sql`
    insert into live_chat (session_id, user_id, body)
    select s.id, 'seed-leo', 'The light is unreal. Staying for this.'
    from live_sessions s where s.host_id = 'seed-atlas'
  `;
  await sql`
    insert into live_chat (session_id, user_id, body)
    select s.id, 'seed-nova', 'Quiet film. Exactly what I needed tonight.'
    from live_sessions s where s.host_id = 'seed-maya'
  `;
}

type LiveRow = {
  id: number;
  host_id: string;
  title: string;
  status: string;
  playback_url: string | null;
  thumbnail_url: string | null;
  viewer_bonus: number | string;
  hearts: number | string;
  started_at: unknown;
  username: string;
  display_name: string;
  avatar_url: string | null;
  viewers: number | string;
  is_following: boolean | string;
};

function mapLive(row: LiveRow, me: string): LiveSession {
  return {
    id: asNum(row.id),
    hostId: row.host_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    title: row.title,
    status: row.status,
    playbackUrl: row.playback_url,
    thumbnailUrl: row.thumbnail_url,
    viewerCount: asNum(row.viewer_bonus) + asNum(row.viewers),
    hearts: asNum(row.hearts),
    startedAt: iso(row.started_at),
    isHost: row.host_id === me,
    isFollowing: row.is_following === true || row.is_following === "t" || row.is_following === "true",
  };
}

export const listLives = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const rows = await sql<LiveRow>`
      select
        s.id, s.host_id, s.title, s.status, s.playback_url, s.thumbnail_url,
        s.viewer_bonus, s.hearts, s.started_at,
        pr.username, pr.display_name, pr.avatar_url,
        (select count(*) from live_viewers v where v.session_id = s.id) as viewers,
        exists(select 1 from follows f where f.follower_id = ${context.userId} and f.following_id = s.host_id) as is_following
      from live_sessions s
      join profiles pr on pr.user_id = s.host_id
      where s.status = 'live'
      order by s.started_at desc
      limit 20
    `;
    return rows.map((row) => mapLive(row, context.userId));
  });

export const getLive = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const rows = await sql<LiveRow>`
      select
        s.id, s.host_id, s.title, s.status, s.playback_url, s.thumbnail_url,
        s.viewer_bonus, s.hearts, s.started_at,
        pr.username, pr.display_name, pr.avatar_url,
        (select count(*) from live_viewers v where v.session_id = s.id) as viewers,
        exists(select 1 from follows f where f.follower_id = ${context.userId} and f.following_id = s.host_id) as is_following
      from live_sessions s
      join profiles pr on pr.user_id = s.host_id
      where s.id = ${data.id}
      limit 1
    `;
    return rows[0] ? mapLive(rows[0], context.userId) : null;
  });

export const startLive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ title: z.string().min(1).max(80) }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      update live_sessions set status = 'ended', ended_at = now()
      where host_id = ${context.userId} and status = 'live' and playback_url is null
    `;
    const rows = await sql<{ id: number }>`
      insert into live_sessions (host_id, title, thumbnail_url)
      values (${context.userId}, ${data.title.trim()}, ${null})
      returning id
    `;
    return { id: asNum(rows[0]!.id) };
  });

export const endLive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      update live_sessions set status = 'ended', ended_at = now()
      where id = ${data.id} and host_id = ${context.userId}
    `;
    return { ok: true };
  });

export const joinLive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      insert into live_viewers (session_id, user_id)
      values (${data.id}, ${context.userId})
      on conflict (session_id, user_id) do update set joined_at = now()
    `;
    return { ok: true };
  });

export const heartLive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`update live_sessions set hearts = hearts + 1 where id = ${data.id}`;
    return { ok: true };
  });

export const listLiveChat = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const rows = await sql<{
      id: number;
      user_id: string;
      body: string;
      created_at: unknown;
      username: string;
      display_name: string;
    }>`
      select c.id, c.user_id, c.body, c.created_at, pr.username, pr.display_name
      from live_chat c
      join profiles pr on pr.user_id = c.user_id
      where c.session_id = ${data.id}
      order by c.id asc
      limit 80
    `;
    return rows.map(
      (row): LiveChatLine => ({
        id: asNum(row.id),
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
        body: row.body,
        createdAt: iso(row.created_at),
      }),
    );
  });

export const sendLiveChat = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number(), body: z.string().min(1).max(240) }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const body = data.body.trim();
    if (!body) return { ok: false };
    await sql`
      insert into live_chat (session_id, user_id, body)
      values (${data.id}, ${context.userId}, ${body})
    `;
    return { ok: true };
  });

type CallRow = {
  id: number;
  caller_id: string;
  callee_id: string;
  kind: string;
  status: string;
  created_at: unknown;
  username: string;
  display_name: string;
  avatar_url: string | null;
  other_id: string;
};

function mapCall(row: CallRow): CallSession {
  const kind = row.kind === "voice" ? "voice" : "video";
  return {
    id: asNum(row.id),
    callerId: row.caller_id,
    calleeId: row.callee_id,
    kind,
    status: row.status,
    createdAt: iso(row.created_at),
    other: {
      userId: row.other_id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
    },
  };
}

export const startCall = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      otherUserId: z.string(),
      kind: z.enum(["voice", "video"]),
      conversationId: z.number().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    if (data.otherUserId === context.userId) return { id: null as number | null };
    const sql = await ready(context.userId);
    const rows = await sql<{ id: number }>`
      insert into calls (caller_id, callee_id, kind, conversation_id)
      values (${context.userId}, ${data.otherUserId}, ${data.kind}, ${data.conversationId ?? null})
      returning id
    `;
    const id = asNum(rows[0]!.id);
    if (data.conversationId) {
      const member = await sql`
        select 1 from conversation_members
        where conversation_id = ${data.conversationId} and user_id = ${context.userId}
        limit 1
      `;
      if (member.length) {
        const label = data.kind === "video" ? "Started a video call" : "Started a voice call";
        await sql`
          insert into messages (conversation_id, sender_id, body)
          values (${data.conversationId}, ${context.userId}, ${label})
        `;
      }
    }
    return { id };
  });

export const getCall = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const rows = await sql<CallRow>`
      select
        c.id, c.caller_id, c.callee_id, c.kind, c.status, c.created_at,
        case when c.caller_id = ${context.userId} then c.callee_id else c.caller_id end as other_id,
        pr.username, pr.display_name, pr.avatar_url
      from calls c
      join profiles pr on pr.user_id = case when c.caller_id = ${context.userId} then c.callee_id else c.caller_id end
      where c.id = ${data.id}
        and (c.caller_id = ${context.userId} or c.callee_id = ${context.userId})
      limit 1
    `;
    return rows[0] ? mapCall(rows[0]) : null;
  });

export const setCallStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.number(), status: z.enum(["active", "ended"]) }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    if (data.status === "active") {
      await sql`
        update calls set status = 'active'
        where id = ${data.id} and callee_id = ${context.userId} and status = 'ringing'
      `;
    } else {
      await sql`
        update calls set status = 'ended', ended_at = now()
        where id = ${data.id}
          and status <> 'ended'
          and (caller_id = ${context.userId} or callee_id = ${context.userId})
      `;
    }
    return { ok: true };
  });

export const incomingCall = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await ready(context.userId);
    const rows = await sql<CallRow>`
      select
        c.id, c.caller_id, c.callee_id, c.kind, c.status, c.created_at,
        c.caller_id as other_id,
        pr.username, pr.display_name, pr.avatar_url
      from calls c
      join profiles pr on pr.user_id = c.caller_id
      where c.callee_id = ${context.userId}
        and c.status = 'ringing'
        and c.created_at > now() - interval '2 minutes'
      order by c.created_at desc
      limit 1
    `;
    return rows[0] ? mapCall(rows[0]) : null;
  });

export const postSignal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      room: z.string().min(3).max(80),
      kind: z.enum(["offer", "answer", "ice"]),
      payload: z.string().min(2).max(12000),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    await sql`
      insert into rtc_signals (room, from_user, kind, payload)
      values (${data.room}, ${context.userId}, ${data.kind}, ${data.payload})
    `;
    return { ok: true };
  });

export const pollSignals = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ room: z.string(), afterId: z.number() }))
  .handler(async ({ context, data }) => {
    const sql = await ready(context.userId);
    const rows = await sql<{ id: number; from_user: string; kind: string; payload: string }>`
      select id, from_user, kind, payload
      from rtc_signals
      where room = ${data.room} and id > ${data.afterId} and from_user <> ${context.userId}
      order by id asc
      limit 40
    `;
    return rows.map((row) => ({
      id: asNum(row.id),
      fromUser: row.from_user,
      kind: row.kind as "offer" | "answer" | "ice",
      payload: row.payload,
    }));
  });
