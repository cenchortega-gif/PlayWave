import type { Sql } from "@/lib/db";

const SEED_ID = "seed-maya";

export async function ensureSeeded(sql: Sql): Promise<void> {
  const g = globalThis as typeof globalThis & { __snapgramSeed__?: Promise<void> };
  if (!g.__snapgramSeed__) {
    g.__snapgramSeed__ = seed(sql).catch((err) => {
      g.__snapgramSeed__ = undefined;
      throw err;
    });
  }
  await g.__snapgramSeed__;
  await ensureExtras(sql);
}

async function seed(sql: Sql): Promise<void> {
  const existing = await sql`select 1 from profiles where user_id = ${SEED_ID} limit 1`;
  if (existing.length) return;

  await sql`
    insert into profiles (user_id, username, display_name, bio, avatar_url, cover_url, is_creator, follower_bonus)
    values
      ('seed-maya', 'maya.lens', 'Maya Chen', 'Travel stills. Film when the light is slow. Currently between trains.', '/media/avatars/maya.jpg', '/media/posts/village.jpg', true, 128400),
      ('seed-leo', 'leoeats', 'Leo Park', 'Bowls after midnight. Recipes that take longer than the meal.', '/media/avatars/leo.jpg', '/media/posts/lanterns.jpg', true, 89210),
      ('seed-nova', 'novawaves', 'Nova Waves', 'Records, rooms, and the space between tracks.', '/media/avatars/nova.jpg', '/media/avatars/nova.jpg', true, 64102),
      ('seed-atlas', 'atlaswild', 'Atlas Wild', 'Ridgelines, weather, and walking until the map goes quiet.', '/media/avatars/atlas.jpg', '/media/avatars/atlas.jpg', true, 210440),
      ('seed-pixel', 'pixelstudio', 'Pixel Studio', 'Quiet brands. Paper, ink, and the first sketch.', '/media/avatars/pixel.jpg', '/media/avatars/pixel.jpg', true, 33480),
      ('seed-scout', 'scoutandco', 'Scout & Co', 'Field notes with a golden retriever. We stay until the light leaves.', '/media/avatars/scout.jpg', '/media/avatars/scout.jpg', true, 156900),
      ('seed-court', 'courtside', 'Court Side', 'Empty gyms. The hour before anyone else shows up.', '/media/avatars/court.jpg', '/media/avatars/court.jpg', true, 77820),
      ('seed-harbor', 'harborkitchen', 'Harbor Kitchen', 'Daily loaves. Flour on the linen, always.', '/media/avatars/harbor.jpg', '/media/avatars/harbor.jpg', true, 45230)
  `;

  await sql`
    insert into posts (user_id, kind, caption, media_json, location, created_at) values
      ('seed-maya', 'photo', 'Blue hour in the Cinque. Handheld. No lights but the windows.', ${JSON.stringify(["/media/posts/village.jpg"])}, 'Riomaggiore', now() - interval '2 hours'),
      ('seed-leo', 'photo', 'Night market, second rain of the week. Everything tasted like steam and lime.', ${JSON.stringify(["/media/posts/lanterns.jpg"])}, 'Taipei', now() - interval '5 hours'),
      ('seed-atlas', 'photo', 'Ridge before the weather turned. We waited for the peach light and it showed up.', ${JSON.stringify(["/media/avatars/atlas.jpg"])}, 'North Cascades', now() - interval '8 hours'),
      ('seed-scout', 'photo', 'Scout found a field. We stayed until the light left.', ${JSON.stringify(["/media/avatars/scout.jpg"])}, 'Sonoma', now() - interval '11 hours'),
      ('seed-leo', 'photo', 'Tonkotsu at 1am. The broth took 14 hours. Worth every one.', ${JSON.stringify(["/media/avatars/leo.jpg"])}, 'Los Angeles', now() - interval '14 hours'),
      ('seed-harbor', 'photo', 'Loaf 214. The crumb finally opened. Starter is named Bramble.', ${JSON.stringify(["/media/avatars/harbor.jpg"])}, 'Portland', now() - interval '18 hours'),
      ('seed-nova', 'photo', 'First press. Play it loud and leave the window cracked.', ${JSON.stringify(["/media/avatars/nova.jpg"])}, 'Brooklyn', now() - interval '1 day'),
      ('seed-court', 'photo', 'Empty gym. Best hour of the day. Hardwood still cold.', ${JSON.stringify(["/media/avatars/court.jpg"])}, 'Chicago', now() - interval '1 day 4 hours'),
      ('seed-maya', 'photo', 'This week''s companion. Portra 400 and a slow walk.', ${JSON.stringify(["/media/avatars/maya.jpg"])}, 'Lisbon', now() - interval '2 days'),
      ('seed-pixel', 'photo', 'Palette for a quiet brand. Paper first, screens later.', ${JSON.stringify(["/media/avatars/pixel.jpg"])}, 'Copenhagen', now() - interval '2 days 6 hours')
  `;

  await sql`
    insert into videos (user_id, title, description, video_url, thumbnail_url, duration_seconds, views, category, created_at) values
      ('seed-atlas', 'Dawn on the ridge', 'A quiet drift over the North Cascades at first light. No talking. Just weather.', '/media/videos/ridge.mp4', '/media/thumbs/ridge.jpg', 6, 482310, 'Travel', now() - interval '6 hours'),
      ('seed-maya', 'Walking the cliffs', 'Blue hour along the Cinque. Handheld, unhurried, windows coming on one by one.', '/media/videos/cliffs.mp4', '/media/thumbs/cliffs.jpg', 6, 219004, 'Travel', now() - interval '12 hours'),
      ('seed-leo', '14-hour broth', 'Steam, a dark bowl, and the kind of patience cooking teaches you.', '/media/videos/broth.mp4', '/media/thumbs/broth.jpg', 6, 91022, 'Food', now() - interval '1 day'),
      ('seed-scout', 'Field day', 'Scout does not believe in staying on the path. Golden hour agrees.', '/media/videos/field.mp4', '/media/thumbs/field.jpg', 6, 330441, 'Pets', now() - interval '1 day 8 hours'),
      ('seed-nova', 'First press', 'A record turning in a warm room. Leave the window cracked.', '/media/videos/vinyl.mp4', '/media/thumbs/vinyl.jpg', 6, 67420, 'Music', now() - interval '2 days')
  `;

  await sql`
    insert into stories (user_id, media_url, created_at, expires_at) values
      ('seed-maya', '/media/posts/village.jpg', now() - interval '3 hours', now() + interval '7 days'),
      ('seed-leo', '/media/posts/lanterns.jpg', now() - interval '4 hours', now() + interval '7 days'),
      ('seed-atlas', '/media/avatars/atlas.jpg', now() - interval '5 hours', now() + interval '7 days'),
      ('seed-scout', '/media/avatars/scout.jpg', now() - interval '6 hours', now() + interval '7 days'),
      ('seed-nova', '/media/avatars/nova.jpg', now() - interval '7 hours', now() + interval '7 days'),
      ('seed-harbor', '/media/avatars/harbor.jpg', now() - interval '8 hours', now() + interval '7 days'),
      ('seed-court', '/media/avatars/court.jpg', now() - interval '9 hours', now() + interval '7 days'),
      ('seed-pixel', '/media/avatars/pixel.jpg', now() - interval '10 hours', now() + interval '7 days')
  `;

  await sql`
    insert into follows (follower_id, following_id)
    select a.user_id, b.user_id
    from profiles a
    cross join profiles b
    where a.user_id like 'seed-%'
      and b.user_id like 'seed-%'
      and a.user_id <> b.user_id
    on conflict do nothing
  `;

  await sql`
    insert into likes (user_id, target_type, target_id)
    select pr.user_id, 'post', p.id
    from profiles pr
    cross join posts p
    where pr.user_id like 'seed-%'
      and pr.user_id <> p.user_id
    on conflict do nothing
  `;

  await sql`
    insert into likes (user_id, target_type, target_id)
    select pr.user_id, 'video', v.id
    from profiles pr
    cross join videos v
    where pr.user_id like 'seed-%'
      and pr.user_id <> v.user_id
    on conflict do nothing
  `;

  await sql`
    insert into comments (user_id, target_type, target_id, body, created_at) values
      ('seed-atlas', 'post', 1, 'The windows are doing all the work. Beautiful.', now() - interval '90 minutes'),
      ('seed-nova', 'post', 1, 'Saving this for the next slow trip.', now() - interval '70 minutes'),
      ('seed-maya', 'post', 2, 'Rain on lanterns is a whole mood.', now() - interval '4 hours'),
      ('seed-harbor', 'post', 5, 'Fourteen hours is the correct amount of care.', now() - interval '10 hours'),
      ('seed-pixel', 'post', 6, 'That crumb is architecture.', now() - interval '12 hours'),
      ('seed-leo', 'post', 4, 'Scout is living correctly.', now() - interval '9 hours'),
      ('seed-court', 'video', 1, 'No talking was the right call. Just weather.', now() - interval '4 hours'),
      ('seed-maya', 'video', 1, 'Peach light on snow — I felt that from here.', now() - interval '3 hours'),
      ('seed-scout', 'video', 2, 'Walking this with a camera would be a gift.', now() - interval '8 hours')
  `;
}

async function ensureExtras(sql: Sql): Promise<void> {
  await sql`
    update profiles set bio = 'New to PlayWave.'
    where bio = 'New to Snapgram.'
  `;

  const extraPosts = await sql`select 1 from posts where caption like 'Window light on the stair%' limit 1`;
  if (!extraPosts.length) {
    await sql`
      insert into posts (user_id, kind, caption, media_json, location, created_at) values
        ('seed-maya', 'photo', 'Window light on the stair. I waited for a person and the stair was enough.', ${JSON.stringify(["/media/posts/village.jpg"])}, 'Riomaggiore', now() - interval '3 hours'),
        ('seed-leo', 'photo', 'Second bowl, quieter hour. The lime is the whole point.', ${JSON.stringify(["/media/posts/lanterns.jpg"])}, 'Taipei', now() - interval '7 hours'),
        ('seed-atlas', 'photo', 'Cloud sat on the ridge and then changed its mind.', ${JSON.stringify(["/media/thumbs/ridge.jpg"])}, 'North Cascades', now() - interval '9 hours'),
        ('seed-scout', 'photo', 'The path was a suggestion. Scout filed a different plan.', ${JSON.stringify(["/media/thumbs/field.jpg"])}, 'Sonoma', now() - interval '15 hours'),
        ('seed-nova', 'photo', 'Needle down. Room warm. Nothing else on the list.', ${JSON.stringify(["/media/thumbs/vinyl.jpg"])}, 'Brooklyn', now() - interval '20 hours'),
        ('seed-harbor', 'photo', 'Scoring the loaf. The ear finally opened on the second bake.', ${JSON.stringify(["/media/avatars/harbor.jpg"])}, 'Portland', now() - interval '26 hours'),
        ('seed-court', 'photo', 'Shoes by the door. Floor still cold. That is the whole story.', ${JSON.stringify(["/media/avatars/court.jpg"])}, 'Chicago', now() - interval '30 hours'),
        ('seed-pixel', 'photo', 'Three grays and one warm paper. That is the system.', ${JSON.stringify(["/media/avatars/pixel.jpg"])}, 'Copenhagen', now() - interval '36 hours')
    `;
  }

  const extraShorts = await sql`select 1 from videos where category = 'Shorts' limit 1`;
  if (!extraShorts.length) {
    await sql`
      insert into videos (user_id, title, description, video_url, thumbnail_url, duration_seconds, views, category, created_at) values
        ('seed-atlas', 'Peach light, no talking', 'Six seconds of weather and nothing else.', '/media/videos/ridge.mp4', '/media/thumbs/ridge.jpg', 6, 188420, 'Shorts', now() - interval '1 hour'),
        ('seed-maya', 'Windows coming on', 'Blue hour, one window at a time.', '/media/videos/cliffs.mp4', '/media/thumbs/cliffs.jpg', 6, 96410, 'Shorts', now() - interval '3 hours'),
        ('seed-leo', 'Steam and lime', 'The bowl, the steam, the quiet after service.', '/media/videos/broth.mp4', '/media/thumbs/broth.jpg', 6, 54002, 'Shorts', now() - interval '5 hours'),
        ('seed-scout', 'Off the path', 'Golden hour and a dog who does not do sidewalks.', '/media/videos/field.mp4', '/media/thumbs/field.jpg', 6, 240118, 'Shorts', now() - interval '9 hours'),
        ('seed-nova', 'Leave the window cracked', 'A record, a warm room, six seconds.', '/media/videos/vinyl.mp4', '/media/thumbs/vinyl.jpg', 6, 41090, 'Shorts', now() - interval '14 hours'),
        ('seed-court', 'Cold floor, early hour', 'Empty gym. The best kind of quiet.', '/media/videos/field.mp4', '/media/avatars/court.jpg', 6, 33010, 'Shorts', now() - interval '18 hours'),
        ('seed-harbor', 'The ear of the loaf', 'A bake that finally opened.', '/media/videos/broth.mp4', '/media/avatars/harbor.jpg', 6, 22140, 'Shorts', now() - interval '22 hours'),
        ('seed-pixel', 'Paper first', 'A still system, then a little motion.', '/media/videos/vinyl.mp4', '/media/avatars/pixel.jpg', 6, 15880, 'Shorts', now() - interval '28 hours')
    `;
    await sql`
      insert into comments (user_id, target_type, target_id, body, created_at)
      select 'seed-nova', 'video', v.id, 'This is the one I replay.', now() - interval '40 minutes'
      from videos v where v.title = 'Peach light, no talking'
    `;
    await sql`
      insert into comments (user_id, target_type, target_id, body, created_at)
      select 'seed-atlas', 'video', v.id, 'The windows are doing the talking.', now() - interval '2 hours'
      from videos v where v.title = 'Windows coming on'
    `;
    await sql`
      insert into comments (user_id, target_type, target_id, body, created_at)
      select 'seed-harbor', 'video', v.id, 'I can hear the quiet from here.', now() - interval '4 hours'
      from videos v where v.title = 'Steam and lime'
    `;
    await sql`
      insert into likes (user_id, target_type, target_id)
      select pr.user_id, 'video', v.id
      from profiles pr
      cross join videos v
      where v.category = 'Shorts'
        and pr.user_id like 'seed-%'
        and pr.user_id <> v.user_id
      on conflict do nothing
    `;
  }
}

function usernameFromHint(hint: { displayName?: string | null; email?: string | null }): string | null {
  const emailBase = (hint.email ?? "").split("@")[0] ?? "";
  const raw = (hint.displayName || emailBase)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);
  return raw.length >= 3 ? raw : null;
}

function titleFromEmail(email: string): string {
  const base = email.split("@")[0] ?? "";
  const words = base.split(/[._-]+/).filter(Boolean);
  if (!words.length) return "New member";
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export async function ensureOwnProfile(
  sql: Sql,
  userId: string,
  hint?: { displayName?: string | null; email?: string | null; image?: string | null },
): Promise<void> {
  const existing = await sql<{ display_name: string; username: string; avatar_url: string | null }>`
    select display_name, username, avatar_url from profiles where user_id = ${userId} limit 1
  `;
  if (existing.length) {
    const row = existing[0]!;
    const nextName = hint?.displayName?.trim();
    if (nextName && row.display_name === "New member") {
      await sql`update profiles set display_name = ${nextName} where user_id = ${userId}`;
    }
    if (hint?.image && !row.avatar_url) {
      await sql`update profiles set avatar_url = ${hint.image} where user_id = ${userId}`;
    }
    if (hint?.email && /^snap[a-z0-9]+$/i.test(row.username)) {
      const desired = usernameFromHint(hint);
      if (desired && desired !== row.username) {
        const clash = await sql`select 1 from profiles where username = ${desired} limit 1`;
        if (!clash.length) {
          await sql`update profiles set username = ${desired} where user_id = ${userId}`;
        }
      }
    }
    return;
  }

  const emailBase = (hint?.email ?? "").split("@")[0] ?? "";
  const raw = (hint?.displayName || emailBase || `snap${userId.slice(-6)}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);
  const base = raw.length >= 3 ? raw : `snap${userId.replace(/[^a-z0-9]/gi, "").slice(-6) || "user"}`;

  let username = base;
  for (let i = 0; i < 40; i += 1) {
    const clash = await sql`select 1 from profiles where username = ${username} limit 1`;
    if (!clash.length) break;
    username = `${base}${i + 1}`;
  }

  const displayName =
    (hint?.displayName && hint.displayName.trim()) ||
    (hint?.email ? titleFromEmail(hint.email) : "New member");

  await sql`
    insert into profiles (user_id, username, display_name, bio, avatar_url, is_creator)
    values (${userId}, ${username}, ${displayName}, ${"New to PlayWave."}, ${hint?.image ?? null}, ${false})
    on conflict (user_id) do nothing
  `;

  const seeds = [
    "seed-maya",
    "seed-leo",
    "seed-atlas",
    "seed-scout",
    "seed-nova",
  ];
  for (const id of seeds) {
    await sql`
      insert into follows (follower_id, following_id)
      values (${userId}, ${id})
      on conflict do nothing
    `;
  }

  const already = await sql`
    select 1
    from conversation_members cm
    join conversation_members cm2 on cm2.conversation_id = cm.conversation_id
    where cm.user_id = ${userId} and cm2.user_id = 'seed-maya'
    limit 1
  `;
  if (!already.length) {
    const conv = await sql<{ id: number }>`insert into conversations default values returning id`;
    const cid = conv[0]!.id;
    await sql`insert into conversation_members (conversation_id, user_id) values (${cid}, ${userId})`;
    await sql`insert into conversation_members (conversation_id, user_id) values (${cid}, ${"seed-maya"})`;
    await sql`
      insert into messages (conversation_id, sender_id, body)
      values (
        ${cid},
        ${"seed-maya"},
        ${"Welcome to PlayWave — I left a few stills and shorts if you want a place to start. Glad you are here."}
      )
    `;
  }

  await sql`
    insert into notifications (user_id, actor_id, kind)
    values (${userId}, ${"seed-maya"}, ${"welcome"})
  `;
}
