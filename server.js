// Noir – Server (reines Node.js, keine Abhängigkeiten)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword, saveImage, deleteImage, UPLOAD_DIR } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_DAYS = 30;
const STORY_MS = 24 * 60 * 60 * 1000;

// ---------- Hilfsfunktionen ----------
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const now = () => Date.now();
const q = (sql) => db.prepare(sql);

function send(res, status, data, headers = {}) {
  const body = data === undefined ? '' : JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function readBody(req, limit = 9 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'Anfrage zu groß')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'Ungültiges JSON')); }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(token, maxAge, req) {
  const secure = req?.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `noir_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function currentUser(req) {
  const token = parseCookies(req).noir_session;
  if (!token) return null;
  const row = q(`SELECT u.*, s.created_at AS s_created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(token);
  if (!row) return null;
  if (now() - row.s_created > SESSION_DAYS * 864e5) { q('DELETE FROM sessions WHERE token = ?').run(token); return null; }
  if (row.banned) return null;
  return row;
}

// Rollen: owner > admin > user
const isStaff = (u) => u && (u.role === 'owner' || u.role === 'admin');
const isOwner = (u) => u && u.role === 'owner';
const badgeFields = (u) => ({ verified: !!u.verified || u.role === 'owner', role: u.role || 'user' });

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, username: u.username, name: u.name, bio: u.bio, avatar: u.avatar || null, created_at: u.created_at, ...badgeFields(u) };
}
// Kurzform für Autoren in Beiträgen, Kommentaren, Listen
const miniUser = (r, idKey = 'uid') => ({ id: r[idKey], username: r.username, name: r.name, avatar: r.avatar, verified: !!r.verified || r.role === 'owner', role: r.role || 'user' });

const str = (v, max) => String(v ?? '').trim().slice(0, max);

function notify(userId, actorId, type, postId = null) {
  if (userId === actorId) return;
  // Doppelte Like/Follow-Benachrichtigungen vermeiden
  if (type !== 'comment') {
    q(`DELETE FROM notifications WHERE user_id=? AND actor_id=? AND type=? AND IFNULL(post_id,0)=IFNULL(?,0)`).run(userId, actorId, type, postId);
  }
  q('INSERT INTO notifications (user_id, actor_id, type, post_id, created_at) VALUES (?,?,?,?,?)').run(userId, actorId, type, postId, now());
}

const POST_SELECT = `
  SELECT p.id, p.image, p.caption, p.created_at, p.user_id,
         u.username, u.name, u.avatar, u.verified, u.role,
         (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS like_count,
         (SELECT COUNT(*) FROM comments c JOIN users cu ON cu.id = c.user_id AND cu.banned = 0 WHERE c.post_id = p.id) AS comment_count,
         EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = :me) AS liked,
         EXISTS(SELECT 1 FROM saves s WHERE s.post_id = p.id AND s.user_id = :me) AS saved
  FROM posts p JOIN users u ON u.id = p.user_id AND u.banned = 0`;

function shapePost(r) {
  return {
    id: r.id, image: r.image, caption: r.caption, created_at: r.created_at,
    like_count: r.like_count, comment_count: r.comment_count,
    liked: !!r.liked, saved: !!r.saved,
    user: miniUser(r, 'user_id'),
  };
}

function getPost(id, me) {
  const r = q(`${POST_SELECT} WHERE p.id = :id`).get({ id: Number(id), me });
  return r ? shapePost(r) : null;
}

// Gesperrte Profile sieht nur das Team (Owner/Admins)
function userByName(username, me) {
  const u = q('SELECT * FROM users WHERE username = ?').get(String(username));
  if (!u || (u.banned && !isStaff(me))) fail(404, 'Profil nicht gefunden');
  return u;
}

// ---------- Owner-Konto ----------
// Der Owner wird über Umgebungsvariablen festgelegt und bei jedem Start sichergestellt,
// damit er auch nach einem Zurücksetzen der Datenbank (z. B. kostenloser Hosting-Plan) existiert.
const OWNER_USERNAME = String(process.env.NOIR_OWNER_USERNAME || '').trim().toLowerCase().replace(/^@/, '');
const OWNER_PASSWORD = String(process.env.NOIR_OWNER_PASSWORD || '');
function ensureOwner() {
  if (!OWNER_USERNAME) return;
  if (!/^[a-z0-9._]{3,30}$/.test(OWNER_USERNAME)) { console.warn('  NOIR_OWNER_USERNAME ist ungültig.'); return; }
  let u = q('SELECT * FROM users WHERE username = ?').get(OWNER_USERNAME);
  if (!u) {
    if (OWNER_PASSWORD.length < 8) { console.warn('  Owner-Konto fehlt: NOIR_OWNER_PASSWORD (mind. 8 Zeichen) setzen.'); return; }
    q("INSERT INTO users (username, name, password_hash, created_at, role, verified) VALUES (?,?,?,?, 'owner', 1)")
      .run(OWNER_USERNAME, OWNER_USERNAME, hashPassword(OWNER_PASSWORD), now());
  } else {
    // Der reservierte Name gehört dem Owner: Passwort aus der Umgebung gilt
    if (OWNER_PASSWORD.length >= 8 && !verifyPassword(OWNER_PASSWORD, u.password_hash)) {
      q('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(OWNER_PASSWORD), u.id);
      q('DELETE FROM sessions WHERE user_id=?').run(u.id);
    }
    q("UPDATE users SET role='owner', verified=1, banned=0 WHERE id=?").run(u.id);
  }
  // Es gibt genau einen Owner
  q("UPDATE users SET role='admin' WHERE role='owner' AND username != ?").run(OWNER_USERNAME);
  console.log(`  Owner: @${OWNER_USERNAME}`);
}

// Einfache Begrenzung für Login-Versuche
const attempts = new Map();
function rateLimit(key, max = 10, windowMs = 10 * 60 * 1000) {
  const t = now();
  const a = attempts.get(key) || { n: 0, t };
  if (t - a.t > windowMs) { a.n = 0; a.t = t; }
  a.n++; attempts.set(key, a);
  if (a.n > max) fail(429, 'Zu viele Versuche. Bitte warte ein paar Minuten.');
}

// ---------- Routen ----------
const routes = [];
const route = (method, pattern, handler, opts = {}) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler, auth: opts.auth !== false });
};

// Auth
route('POST', '/api/auth/signup', async (req, res, { body }) => {
  rateLimit('signup:' + req.socket.remoteAddress, 20);
  const username = str(body.username, 30).toLowerCase();
  const name = str(body.name, 50);
  const password = String(body.password || '');
  if (!/^[a-z0-9._]{3,30}$/.test(username)) fail(400, 'Benutzername: 3–30 Zeichen, nur a–z, 0–9, Punkt und Unterstrich');
  if (!name) fail(400, 'Bitte gib deinen Namen ein');
  if (password.length < 8) fail(400, 'Das Passwort braucht mindestens 8 Zeichen');
  if (username === OWNER_USERNAME || q('SELECT 1 FROM users WHERE username = ?').get(username)) fail(409, 'Dieser Benutzername ist schon vergeben');
  const info = q('INSERT INTO users (username, name, password_hash, created_at) VALUES (?,?,?,?)').run(username, name, hashPassword(password), now());
  const token = crypto.randomBytes(32).toString('hex');
  q('INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)').run(token, info.lastInsertRowid, now());
  const user = q('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  send(res, 201, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(token, SESSION_DAYS * 86400, req) });
}, { auth: false });

route('POST', '/api/auth/login', async (req, res, { body }) => {
  rateLimit('login:' + req.socket.remoteAddress);
  const user = q('SELECT * FROM users WHERE username = ?').get(str(body.username, 60).replace(/^@/, '').toLowerCase());
  if (!user || !verifyPassword(String(body.password || ''), user.password_hash)) fail(401, 'Benutzername oder Passwort ist falsch');
  if (user.banned) fail(403, user.ban_reason ? `Dein Konto wurde gesperrt: ${user.ban_reason}` : 'Dein Konto wurde gesperrt.');
  const token = crypto.randomBytes(32).toString('hex');
  q('INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)').run(token, user.id, now());
  send(res, 200, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(token, SESSION_DAYS * 86400, req) });
}, { auth: false });

route('POST', '/api/auth/logout', async (req, res) => {
  const token = parseCookies(req).noir_session;
  if (token) q('DELETE FROM sessions WHERE token = ?').run(token);
  send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0, req) });
}, { auth: false });

// Eigenes Profil
route('GET', '/api/me', async (req, res, { me }) => send(res, 200, { user: publicUser(me) }), { auth: false });

route('PATCH', '/api/me', async (req, res, { me, body }) => {
  const name = body.name !== undefined ? str(body.name, 50) : me.name;
  const bio = body.bio !== undefined ? str(body.bio, 160) : me.bio;
  let username = me.username;
  if (body.username !== undefined) {
    username = str(body.username, 30).toLowerCase();
    if (!/^[a-z0-9._]{3,30}$/.test(username)) fail(400, 'Benutzername: 3–30 Zeichen, nur a–z, 0–9, Punkt und Unterstrich');
    const taken = q('SELECT id FROM users WHERE username = ?').get(username);
    if ((taken && taken.id !== me.id) || (username === OWNER_USERNAME && me.username !== OWNER_USERNAME)) fail(409, 'Dieser Benutzername ist schon vergeben');
    if (isOwner(me) && OWNER_USERNAME && username !== me.username) fail(400, 'Der Owner-Benutzername wird in den Server-Einstellungen festgelegt');
  }
  if (!name) fail(400, 'Der Name darf nicht leer sein');
  let avatar = me.avatar;
  if (body.avatar === null) { deleteImage(me.avatar); avatar = null; }
  else if (body.avatar) { const url = saveImage(body.avatar); deleteImage(me.avatar); avatar = url; }
  q('UPDATE users SET name=?, bio=?, username=?, avatar=? WHERE id=?').run(name, bio, username, avatar, me.id);
  send(res, 200, { user: publicUser(q('SELECT * FROM users WHERE id=?').get(me.id)) });
});

route('POST', '/api/me/password', async (req, res, { me, body }) => {
  if (!verifyPassword(String(body.current || ''), me.password_hash)) fail(400, 'Das aktuelle Passwort ist falsch');
  if (String(body.next || '').length < 8) fail(400, 'Das neue Passwort braucht mindestens 8 Zeichen');
  q('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(String(body.next)), me.id);
  q('DELETE FROM sessions WHERE user_id=? AND token != ?').run(me.id, parseCookies(req).noir_session);
  send(res, 200, { ok: true });
});

route('DELETE', '/api/me', async (req, res, { me, body }) => {
  if (isOwner(me)) fail(400, 'Das Owner-Konto kann nicht gelöscht werden');
  if (!verifyPassword(String(body.password || ''), me.password_hash)) fail(400, 'Das Passwort ist falsch');
  for (const p of q('SELECT image FROM posts WHERE user_id=?').all(me.id)) deleteImage(p.image);
  for (const s of q('SELECT image FROM stories WHERE user_id=?').all(me.id)) deleteImage(s.image);
  deleteImage(me.avatar);
  q('DELETE FROM users WHERE id=?').run(me.id);
  send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0, req) });
});

route('GET', '/api/badges', async (req, res, { me }) => {
  const notifications = q('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0').get(me.id).n;
  const messages = q('SELECT COUNT(*) n FROM messages WHERE receiver_id=? AND read=0').get(me.id).n;
  send(res, 200, { notifications, messages });
});

// Feed & Entdecken
route('GET', '/api/feed', async (req, res, { me, query }) => {
  const before = Number(query.get('before')) || Number.MAX_SAFE_INTEGER;
  const rows = q(`${POST_SELECT}
    WHERE (p.user_id = :me OR p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = :me)) AND p.id < :before
    ORDER BY p.id DESC LIMIT 15`).all({ me: me.id, before });
  send(res, 200, { posts: rows.map(shapePost) });
});

route('GET', '/api/explore', async (req, res, { me }) => {
  const rows = q(`${POST_SELECT} WHERE p.user_id != :me
    ORDER BY (like_count * 3 + comment_count * 2) / ((:now - p.created_at) / 3600000.0 + 2) DESC, p.id DESC LIMIT 60`).all({ me: me.id, now: now() });
  const suggestions = q(`SELECT u.*, (SELECT COUNT(*) FROM follows f WHERE f.followee_id = u.id) AS followers
    FROM users u WHERE u.id != :me AND u.banned = 0 AND u.id NOT IN (SELECT followee_id FROM follows WHERE follower_id = :me)
    ORDER BY followers DESC, u.created_at DESC LIMIT 12`).all({ me: me.id });
  send(res, 200, { posts: rows.map(shapePost), suggestions: suggestions.map((u) => ({ ...publicUser(u), followers: u.followers })) });
});

route('GET', '/api/search', async (req, res, { me, query }) => {
  const raw = str(query.get('q'), 40);
  if (raw.startsWith('#')) {
    const tag = raw.slice(1).replace(/[^\p{L}\p{N}_]/gu, '');
    if (!tag) return send(res, 200, { users: [], posts: [] });
    const rows = q(`${POST_SELECT} WHERE p.caption LIKE :t ORDER BY p.id DESC LIMIT 90`).all({ me: me.id, t: `%#${tag}%` });
    return send(res, 200, { users: [], posts: rows.map(shapePost) });
  }
  const term = raw.replace(/^@/, '').replace(/[%_]/g, '');
  if (!term) return send(res, 200, { users: [] });
  const rows = q(`SELECT u.*, EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = :me AND f.followee_id = u.id) AS following
    FROM users u WHERE (u.username LIKE :t OR u.name LIKE :t) AND u.banned = 0
    ORDER BY (u.username LIKE :p) DESC, u.username LIMIT 25`).all({ me: me.id, t: `%${term}%`, p: `${term}%` });
  send(res, 200, { users: rows.map((u) => ({ ...publicUser(u), following: !!u.following })) });
});

// Profile
route('GET', '/api/users/:username', async (req, res, { me, params }) => {
  const u = userByName(params.username, me);
  const stats = q(`SELECT
      (SELECT COUNT(*) FROM posts WHERE user_id = :id) AS posts,
      (SELECT COUNT(*) FROM follows WHERE followee_id = :id) AS followers,
      (SELECT COUNT(*) FROM follows WHERE follower_id = :id) AS following,
      EXISTS(SELECT 1 FROM follows WHERE follower_id = :me AND followee_id = :id) AS is_following,
      EXISTS(SELECT 1 FROM follows WHERE follower_id = :id AND followee_id = :me) AS follows_you,
      EXISTS(SELECT 1 FROM stories WHERE user_id = :id AND created_at > :since) AS has_story`).get({ id: u.id, me: me.id, since: now() - STORY_MS });
  send(res, 200, { user: { ...publicUser(u), stats: { posts: stats.posts, followers: stats.followers, following: stats.following },
    ...(isStaff(me) ? { banned: !!u.banned, ban_reason: u.ban_reason } : {}),
    is_me: u.id === me.id, is_following: !!stats.is_following, follows_you: !!stats.follows_you, has_story: !!stats.has_story } });
});

route('GET', '/api/users/:username/posts', async (req, res, { me, params }) => {
  const u = userByName(params.username, me);
  const rows = q(`${POST_SELECT} WHERE p.user_id = :uid ORDER BY p.id DESC LIMIT 200`).all({ me: me.id, uid: u.id });
  send(res, 200, { posts: rows.map(shapePost) });
});

function listHandler(list) {
  const join = list === 'followers' ? 'f.follower_id' : 'f.followee_id';
  const where = list === 'followers' ? 'f.followee_id' : 'f.follower_id';
  return async (req, res, { me, params }) => {
    const u = userByName(params.username, me);
    const rows = q(`SELECT u.*, EXISTS(SELECT 1 FROM follows x WHERE x.follower_id = :me AND x.followee_id = u.id) AS following
      FROM follows f JOIN users u ON u.id = ${join} AND u.banned = 0 WHERE ${where} = :id ORDER BY f.created_at DESC`).all({ id: u.id, me: me.id });
    send(res, 200, { users: rows.map((r) => ({ ...publicUser(r), following: !!r.following, is_me: r.id === me.id })) });
  };
}
route('GET', '/api/users/:username/followers', listHandler('followers'));
route('GET', '/api/users/:username/following', listHandler('following'));

route('POST', '/api/users/:username/follow', async (req, res, { me, params }) => {
  const u = userByName(params.username, me);
  if (u.id === me.id) fail(400, 'Du kannst dir nicht selbst folgen');
  const exists = q('SELECT 1 FROM follows WHERE follower_id=? AND followee_id=?').get(me.id, u.id);
  if (exists) q('DELETE FROM follows WHERE follower_id=? AND followee_id=?').run(me.id, u.id);
  else { q('INSERT INTO follows (follower_id, followee_id, created_at) VALUES (?,?,?)').run(me.id, u.id, now()); notify(u.id, me.id, 'follow'); }
  const followers = q('SELECT COUNT(*) n FROM follows WHERE followee_id=?').get(u.id).n;
  send(res, 200, { following: !exists, followers });
});

// Beiträge
route('POST', '/api/posts', async (req, res, { me, body }) => {
  const caption = str(body.caption, 2200);
  if (!body.image && !caption) fail(400, 'Ein Beitrag braucht ein Bild oder Text');
  const image = body.image ? saveImage(body.image) : null;
  const info = q('INSERT INTO posts (user_id, image, caption, created_at) VALUES (?,?,?,?)').run(me.id, image, caption, now());
  send(res, 201, { post: getPost(info.lastInsertRowid, me.id) });
});

route('GET', '/api/posts/:id', async (req, res, { me, params }) => {
  const post = getPost(params.id, me.id);
  if (!post) fail(404, 'Beitrag nicht gefunden');
  send(res, 200, { post });
});

route('PATCH', '/api/posts/:id', async (req, res, { me, params, body }) => {
  const p = q('SELECT * FROM posts WHERE id=?').get(Number(params.id));
  if (!p) fail(404, 'Beitrag nicht gefunden');
  if (p.user_id !== me.id) fail(403, 'Nicht erlaubt');
  const caption = str(body.caption, 2200);
  if (!p.image && !caption) fail(400, 'Ein Textbeitrag darf nicht leer sein');
  q('UPDATE posts SET caption=? WHERE id=?').run(caption, p.id);
  send(res, 200, { post: getPost(p.id, me.id) });
});

route('DELETE', '/api/posts/:id', async (req, res, { me, params }) => {
  const p = q('SELECT * FROM posts WHERE id=?').get(Number(params.id));
  if (!p) fail(404, 'Beitrag nicht gefunden');
  if (p.user_id !== me.id && !isStaff(me)) fail(403, 'Nicht erlaubt');
  q('DELETE FROM posts WHERE id=?').run(p.id);
  deleteImage(p.image);
  send(res, 200, { ok: true });
});

route('POST', '/api/posts/:id/like', async (req, res, { me, params, body }) => {
  const p = q('SELECT * FROM posts WHERE id=?').get(Number(params.id));
  if (!p) fail(404, 'Beitrag nicht gefunden');
  const want = body.liked; // optional: true/false erzwingen (Doppeltipp = immer liken)
  const exists = !!q('SELECT 1 FROM likes WHERE user_id=? AND post_id=?').get(me.id, p.id);
  const target = typeof want === 'boolean' ? want : !exists;
  if (target && !exists) { q('INSERT INTO likes (user_id, post_id, created_at) VALUES (?,?,?)').run(me.id, p.id, now()); notify(p.user_id, me.id, 'like', p.id); }
  if (!target && exists) q('DELETE FROM likes WHERE user_id=? AND post_id=?').run(me.id, p.id);
  const like_count = q('SELECT COUNT(*) n FROM likes WHERE post_id=?').get(p.id).n;
  send(res, 200, { liked: target, like_count });
});

route('POST', '/api/posts/:id/save', async (req, res, { me, params }) => {
  const p = q('SELECT id FROM posts WHERE id=?').get(Number(params.id));
  if (!p) fail(404, 'Beitrag nicht gefunden');
  const exists = !!q('SELECT 1 FROM saves WHERE user_id=? AND post_id=?').get(me.id, p.id);
  if (exists) q('DELETE FROM saves WHERE user_id=? AND post_id=?').run(me.id, p.id);
  else q('INSERT INTO saves (user_id, post_id, created_at) VALUES (?,?,?)').run(me.id, p.id, now());
  send(res, 200, { saved: !exists });
});

route('GET', '/api/saved', async (req, res, { me }) => {
  const rows = q(`${POST_SELECT} JOIN saves sv ON sv.post_id = p.id AND sv.user_id = :me ORDER BY sv.created_at DESC`).all({ me: me.id });
  send(res, 200, { posts: rows.map(shapePost) });
});

route('GET', '/api/posts/:id/comments', async (req, res, { me, params }) => {
  const rows = q(`SELECT c.id, c.text, c.created_at, u.id AS uid, u.username, u.name, u.avatar, u.verified, u.role
    FROM comments c JOIN users u ON u.id = c.user_id AND u.banned = 0 WHERE c.post_id = ? ORDER BY c.id ASC`).all(Number(params.id));
  send(res, 200, { comments: rows.map((r) => ({ id: r.id, text: r.text, created_at: r.created_at, mine: r.uid === me.id,
    user: miniUser(r) })) });
});

route('POST', '/api/posts/:id/comments', async (req, res, { me, params, body }) => {
  const p = q('SELECT * FROM posts WHERE id=?').get(Number(params.id));
  if (!p) fail(404, 'Beitrag nicht gefunden');
  const text = str(body.text, 1000);
  if (!text) fail(400, 'Kommentar ist leer');
  const info = q('INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?,?,?,?)').run(p.id, me.id, text, now());
  notify(p.user_id, me.id, 'comment', p.id);
  send(res, 201, { comment: { id: Number(info.lastInsertRowid), text, created_at: now(), mine: true, user: publicUser(me) } });
});

route('DELETE', '/api/comments/:id', async (req, res, { me, params }) => {
  const c = q('SELECT c.*, p.user_id AS owner FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id=?').get(Number(params.id));
  if (!c) fail(404, 'Kommentar nicht gefunden');
  if (c.user_id !== me.id && c.owner !== me.id && !isStaff(me)) fail(403, 'Nicht erlaubt');
  q('DELETE FROM comments WHERE id=?').run(c.id);
  send(res, 200, { ok: true });
});

// Stories
route('GET', '/api/stories', async (req, res, { me }) => {
  const rows = q(`SELECT s.id, s.image, s.created_at, u.id AS uid, u.username, u.name, u.avatar, u.verified, u.role
    FROM stories s JOIN users u ON u.id = s.user_id AND u.banned = 0
    WHERE s.created_at > :since AND (s.user_id = :me OR s.user_id IN (SELECT followee_id FROM follows WHERE follower_id = :me))
    ORDER BY s.created_at ASC`).all({ me: me.id, since: now() - STORY_MS });
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r.uid)) groups.set(r.uid, { user: miniUser(r), items: [] });
    groups.get(r.uid).items.push({ id: r.id, image: r.image, created_at: r.created_at });
  }
  const list = [...groups.values()].sort((a, b) => (a.user.id === me.id ? -1 : b.user.id === me.id ? 1 : b.items.at(-1).created_at - a.items.at(-1).created_at));
  send(res, 200, { stories: list });
});

route('GET', '/api/users/:username/stories', async (req, res, { me, params }) => {
  const u = userByName(params.username, me);
  const items = q('SELECT id, image, created_at FROM stories WHERE user_id=? AND created_at > ? ORDER BY created_at ASC').all(u.id, now() - STORY_MS);
  send(res, 200, { story: { user: publicUser(u), items } });
});

route('POST', '/api/stories', async (req, res, { me, body }) => {
  const image = saveImage(body.image);
  const info = q('INSERT INTO stories (user_id, image, created_at) VALUES (?,?,?)').run(me.id, image, now());
  send(res, 201, { story: { id: Number(info.lastInsertRowid), image, created_at: now() } });
});

route('DELETE', '/api/stories/:id', async (req, res, { me, params }) => {
  const s = q('SELECT * FROM stories WHERE id=?').get(Number(params.id));
  if (!s || s.user_id !== me.id) fail(404, 'Story nicht gefunden');
  q('DELETE FROM stories WHERE id=?').run(s.id);
  deleteImage(s.image);
  send(res, 200, { ok: true });
});

// Benachrichtigungen
route('GET', '/api/notifications', async (req, res, { me }) => {
  const rows = q(`SELECT n.id, n.type, n.read, n.created_at, n.post_id, p.image AS post_image,
      u.id AS uid, u.username, u.name, u.avatar, u.verified, u.role,
      EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = :me AND f.followee_id = u.id) AS following
    FROM notifications n JOIN users u ON u.id = n.actor_id AND u.banned = 0 LEFT JOIN posts p ON p.id = n.post_id
    WHERE n.user_id = :me ORDER BY n.created_at DESC LIMIT 100`).all({ me: me.id });
  send(res, 200, { notifications: rows.map((r) => ({ id: r.id, type: r.type, read: !!r.read, created_at: r.created_at,
    post_id: r.post_id, post_image: r.post_image, following: !!r.following,
    user: miniUser(r) })) });
});

route('POST', '/api/notifications/read', async (req, res, { me }) => {
  q('UPDATE notifications SET read=1 WHERE user_id=?').run(me.id);
  send(res, 200, { ok: true });
});

// Nachrichten
route('GET', '/api/conversations', async (req, res, { me }) => {
  const rows = q(`WITH m AS (
      SELECT id, CASE WHEN sender_id = :me THEN receiver_id ELSE sender_id END AS partner,
             CASE WHEN receiver_id = :me AND read = 0 THEN 1 ELSE 0 END AS unread
      FROM messages WHERE sender_id = :me OR receiver_id = :me)
    SELECT m.partner, MAX(m.id) AS last_id, SUM(m.unread) AS unread,
           u.username, u.name, u.avatar, u.verified, u.role, lm.text, lm.created_at, lm.sender_id
    FROM m JOIN users u ON u.id = m.partner AND u.banned = 0 JOIN messages lm ON lm.id = (SELECT MAX(id) FROM m m2 WHERE m2.partner = m.partner)
    GROUP BY m.partner ORDER BY last_id DESC`).all({ me: me.id });
  send(res, 200, { conversations: rows.map((r) => ({ unread: r.unread, last: { text: r.text, created_at: r.created_at, mine: r.sender_id === me.id },
    user: miniUser(r, 'partner') })) });
});

route('GET', '/api/messages/:username', async (req, res, { me, params, query }) => {
  const u = userByName(params.username, me);
  const after = Number(query.get('after')) || 0;
  const rows = q(`SELECT id, sender_id, text, created_at FROM messages
    WHERE ((sender_id = :me AND receiver_id = :u) OR (sender_id = :u AND receiver_id = :me)) AND id > :after
    ORDER BY id DESC LIMIT 200`).all({ me: me.id, u: u.id, after }).reverse();
  q('UPDATE messages SET read=1 WHERE sender_id=? AND receiver_id=? AND read=0').run(u.id, me.id);
  send(res, 200, { user: publicUser(u), messages: rows.map((m) => ({ id: m.id, text: m.text, created_at: m.created_at, mine: m.sender_id === me.id })) });
});

route('POST', '/api/messages/:username', async (req, res, { me, params, body }) => {
  const u = userByName(params.username, me);
  if (u.id === me.id) fail(400, 'Du kannst dir nicht selbst schreiben');
  const text = str(body.text, 2000);
  if (!text) fail(400, 'Nachricht ist leer');
  const info = q('INSERT INTO messages (sender_id, receiver_id, text, created_at) VALUES (?,?,?,?)').run(me.id, u.id, text, now());
  send(res, 201, { message: { id: Number(info.lastInsertRowid), text, created_at: now(), mine: true } });
});

// ---------- Verwaltung (Owner & Admins) ----------
// Rechte:  Owner → Häkchen vergeben, Admins ernennen, sperren, Inhalte löschen
//          Admin → sperren (keine Admins/Owner), Inhalte löschen
const requireStaff = (me) => { if (!isStaff(me)) fail(403, 'Nur für Owner und Admins'); };
const requireOwner = (me) => { if (!isOwner(me)) fail(403, 'Nur der Owner darf das'); };
const adminUser = (u) => ({ ...publicUser(u), banned: !!u.banned, ban_reason: u.ban_reason,
  posts: u.posts ?? 0, followers: u.followers ?? 0 });

route('GET', '/api/admin/stats', async (req, res, { me }) => {
  requireStaff(me);
  const s = q(`SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE verified = 1 OR role = 'owner') AS verified,
    (SELECT COUNT(*) FROM users WHERE banned = 1) AS banned, (SELECT COUNT(*) FROM posts) AS posts,
    (SELECT COUNT(*) FROM users WHERE created_at > :day) AS new_today`).get({ day: now() - 864e5 });
  send(res, 200, { stats: s });
});

route('GET', '/api/admin/users', async (req, res, { me, query }) => {
  requireStaff(me);
  const term = str(query.get('q'), 40).replace(/^@/, '').replace(/[%_]/g, '');
  const filter = query.get('filter') || 'all';
  const where = { all: '1', verified: "(u.verified = 1 OR u.role = 'owner')", banned: 'u.banned = 1', staff: "u.role IN ('owner','admin')" }[filter] || '1';
  const rows = q(`SELECT u.*, (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS posts,
      (SELECT COUNT(*) FROM follows f WHERE f.followee_id = u.id) AS followers
    FROM users u WHERE ${where} AND (:t = '' OR u.username LIKE :like OR u.name LIKE :like)
    ORDER BY CASE u.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.created_at DESC LIMIT 200`).all({ t: term, like: `%${term}%` });
  send(res, 200, { users: rows.map(adminUser) });
});

function targetFor(me, username) {
  const u = q('SELECT * FROM users WHERE username = ?').get(String(username));
  if (!u) fail(404, 'Profil nicht gefunden');
  if (u.role === 'owner') fail(403, 'Der Owner kann nicht verändert werden');
  if (u.role === 'admin' && !isOwner(me)) fail(403, 'Nur der Owner kann Admins verwalten');
  return u;
}
const fresh = (id) => adminUser(q('SELECT * FROM users WHERE id = ?').get(id));

route('POST', '/api/admin/users/:username/verify', async (req, res, { me, params, body }) => {
  requireOwner(me);
  const u = q('SELECT * FROM users WHERE username = ?').get(params.username);
  if (!u) fail(404, 'Profil nicht gefunden');
  if (u.role === 'owner') fail(400, 'Der Owner ist immer verifiziert');
  const v = typeof body.verified === 'boolean' ? body.verified : !u.verified;
  q('UPDATE users SET verified = ? WHERE id = ?').run(v ? 1 : 0, u.id);
  if (v) notify(u.id, me.id, 'verified');
  send(res, 200, { user: fresh(u.id) });
});

route('POST', '/api/admin/users/:username/ban', async (req, res, { me, params, body }) => {
  requireStaff(me);
  const u = targetFor(me, params.username);
  if (u.id === me.id) fail(400, 'Du kannst dich nicht selbst sperren');
  const ban = typeof body.banned === 'boolean' ? body.banned : !u.banned;
  q('UPDATE users SET banned = ?, ban_reason = ? WHERE id = ?').run(ban ? 1 : 0, ban ? str(body.reason, 200) : '', u.id);
  if (ban) q('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  send(res, 200, { user: fresh(u.id) });
});

route('POST', '/api/admin/users/:username/role', async (req, res, { me, params, body }) => {
  requireOwner(me);
  const u = targetFor(me, params.username);
  const role = body.role === 'admin' ? 'admin' : 'user';
  if (u.banned && role === 'admin') fail(400, 'Gesperrte Konten können keine Admins werden');
  q('UPDATE users SET role = ? WHERE id = ?').run(role, u.id);
  send(res, 200, { user: fresh(u.id) });
});

route('POST', '/api/admin/users/:username/clear', async (req, res, { me, params }) => {
  // Alle Beiträge, Stories und Kommentare eines Kontos entfernen
  requireStaff(me);
  const u = targetFor(me, params.username);
  for (const p of q('SELECT image FROM posts WHERE user_id=?').all(u.id)) deleteImage(p.image);
  for (const s of q('SELECT image FROM stories WHERE user_id=?').all(u.id)) deleteImage(s.image);
  q('DELETE FROM posts WHERE user_id=?').run(u.id);
  q('DELETE FROM stories WHERE user_id=?').run(u.id);
  q('DELETE FROM comments WHERE user_id=?').run(u.id);
  send(res, 200, { user: fresh(u.id) });
});

ensureOwner();

// ---------- Statische Dateien ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

function serveFile(req, res, file, cache) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const lastMod = st.mtime.toUTCString();
    if (req.headers['if-modified-since'] === lastMod) { res.writeHead(304, { 'Cache-Control': cache, 'Last-Modified': lastMod }); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': cache, 'Last-Modified': lastMod });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

function serveStatic(req, res, pathname) {
  if (pathname.startsWith('/uploads/')) {
    return serveFile(req, res, path.join(UPLOAD_DIR, path.basename(pathname)), 'public, max-age=31536000, immutable');
  }
  let rel;
  try { rel = path.normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, ''); } catch { rel = ''; }
  let file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep) || pathname === '/' || !path.extname(file)) file = path.join(PUBLIC_DIR, 'index.html');
  serveFile(req, res, file, file.endsWith('.svg') ? 'public, max-age=86400' : 'no-cache');
}

// ---------- Server ----------
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'");
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;

  if (!pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, pathname);
  }

  try {
    if (req.method !== 'GET' && !(req.headers['content-type'] || '').includes('application/json')) {
      fail(415, 'Content-Type muss application/json sein');
    }
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(pathname);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const me = currentUser(req);
      if (r.auth && !me) fail(401, 'Bitte melde dich an');
      const body = req.method === 'GET' ? {} : await readBody(req);
      req._body = body;
      return await r.handler(req, res, { me, params, body, query: url.searchParams });
    }
    fail(404, 'Nicht gefunden');
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    if (!res.headersSent) send(res, status, { error: status >= 500 ? 'Serverfehler – bitte versuch es nochmal' : err.message });
  }
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    const lan = Object.values(require('node:os').networkInterfaces()).flat()
      .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i.address}:${PORT}`);
    console.log(`\n  Noir läuft auf  http://localhost:${PORT}`);
    if (lan.length) console.log(`  Im WLAN:        ${lan.join('  ')}`);
    console.log('');
  });
}
module.exports = server;
