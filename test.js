// End-to-End-Test der API mit einer temporären Datenbank: npm test
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noir-test-'));
process.env.NOIR_DATA = tmp;
process.env.NOIR_OWNER_USERNAME = 'chef';
process.env.NOIR_OWNER_PASSWORD = 'owner-pass-123';
const server = require('./server');

// 1x1 PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function client(base) {
  let cookie = '';
  return async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: method !== 'GET' ? JSON.stringify(body ?? {}) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ...data };
  };
}

let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log('  ✓ ' + name); };

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const a = client(base), b = client(base), anon = client(base);
  try {
    await step('Ohne Anmeldung gesperrt', async () => { assert.equal((await anon('GET', '/feed')).status, 401); });
    await step('Validierung bei Registrierung', async () => {
      assert.equal((await anon('POST', '/auth/signup', { username: 'x', name: 'X', password: '12345678' })).status, 400);
      assert.equal((await anon('POST', '/auth/signup', { username: 'gutername', name: 'X', password: 'kurz' })).status, 400);
    });
    await step('Registrierung A und B', async () => {
      assert.equal((await a('POST', '/auth/signup', { username: 'anna', name: 'Anna A', password: 'passwort123' })).status, 201);
      assert.equal((await b('POST', '/auth/signup', { username: 'ben', name: 'Ben B', password: 'passwort123' })).status, 201);
      assert.equal((await anon('POST', '/auth/signup', { username: 'ANNA', name: 'Dup', password: 'passwort123' })).status, 409);
    });
    await step('Login falsch / richtig', async () => {
      assert.equal((await anon('POST', '/auth/login', { username: 'anna', password: 'falsch!!' })).status, 401);
      const r = await anon('POST', '/auth/login', { username: '@Anna', password: 'passwort123' });
      assert.equal(r.status, 200); assert.equal(r.user.username, 'anna');
    });
    let postId;
    await step('Bildbeitrag & Textbeitrag erstellen', async () => {
      const r = await a('POST', '/posts', { image: PNG, caption: 'Hallo #noir @ben' });
      assert.equal(r.status, 201); assert.ok(r.post.image.startsWith('/uploads/'));
      postId = r.post.id;
      assert.equal((await a('POST', '/posts', { caption: 'Nur ein Gedanke' })).status, 201);
      assert.equal((await a('POST', '/posts', {})).status, 400);
      assert.equal((await a('POST', '/posts', { image: 'data:image/svg+xml;base64,PHN2Zz4=' })).status, 400);
    });
    await step('Hochgeladenes Bild wird ausgeliefert', async () => {
      const { post } = await a('GET', `/posts/${postId}`);
      const res = await fetch(base.replace('/api', '') + post.image);
      assert.equal(res.status, 200); assert.equal(res.headers.get('content-type'), 'image/png');
    });
    await step('Folgen → Feed von B zeigt Beiträge von A', async () => {
      assert.equal((await b('GET', '/feed')).posts.length, 0);
      const f = await b('POST', '/users/anna/follow');
      assert.equal(f.following, true); assert.equal(f.followers, 1);
      assert.equal((await b('GET', '/feed')).posts.length, 2);
    });
    await step('Like, Doppeltipp-Like ist idempotent, Unlike', async () => {
      assert.equal((await b('POST', `/posts/${postId}/like`)).like_count, 1);
      assert.equal((await b('POST', `/posts/${postId}/like`, { liked: true })).like_count, 1);
      assert.equal((await b('POST', `/posts/${postId}/like`)).like_count, 0);
      await b('POST', `/posts/${postId}/like`);
    });
    await step('Kommentieren & Speichern', async () => {
      assert.equal((await b('POST', `/posts/${postId}/comments`, { text: 'Schön!' })).status, 201);
      assert.equal((await a('GET', `/posts/${postId}/comments`)).comments.length, 1);
      assert.equal((await b('POST', `/posts/${postId}/save`)).saved, true);
      assert.equal((await b('GET', '/saved')).posts.length, 1);
    });
    await step('Benachrichtigungen & Badges', async () => {
      const n = await a('GET', '/notifications');
      assert.deepEqual(n.notifications.map((x) => x.type).sort(), ['comment', 'follow', 'like']);
      assert.equal((await a('GET', '/badges')).notifications, 3);
      await a('POST', '/notifications/read');
      assert.equal((await a('GET', '/badges')).notifications, 0);
    });
    await step('Fremde Beiträge nicht löschbar', async () => {
      assert.equal((await b('DELETE', `/posts/${postId}`)).status, 403);
    });
    await step('Stories', async () => {
      assert.equal((await a('POST', '/stories', { image: PNG })).status, 201);
      const s = await b('GET', '/stories');
      assert.equal(s.stories.length, 1); assert.equal(s.stories[0].user.username, 'anna');
      assert.equal((await b('GET', '/users/anna/stories')).story.items.length, 1);
    });
    await step('Direktnachrichten', async () => {
      await b('POST', '/messages/anna', { text: 'Hey Anna' });
      assert.equal((await a('GET', '/badges')).messages, 1);
      const c = await a('GET', '/conversations');
      assert.equal(c.conversations[0].user.username, 'ben'); assert.equal(c.conversations[0].unread, 1);
      assert.equal((await a('GET', '/messages/ben')).messages.length, 1);
      assert.equal((await a('GET', '/badges')).messages, 0);
    });
    await step('Suche nach Personen und #Hashtags', async () => {
      assert.equal((await b('GET', '/search?q=ann')).users[0].username, 'anna');
      assert.equal((await b('GET', '/search?q=' + encodeURIComponent('#noir'))).posts.length, 1);
    });
    await step('Profil, Follower-Listen, Entdecken', async () => {
      const p = await b('GET', '/users/anna');
      assert.equal(p.user.stats.posts, 2); assert.equal(p.user.is_following, true); assert.equal(p.user.has_story, true);
      assert.equal((await b('GET', '/users/anna/followers')).users[0].username, 'ben');
      assert.equal((await a('GET', '/users/anna/following')).users.length, 0);
      assert.ok((await b('GET', '/explore')).posts.length >= 2);
    });
    await step('Profil bearbeiten (inkl. Avatar & Benutzername)', async () => {
      const r = await a('PATCH', '/me', { name: 'Anna Neu', bio: 'Bio', avatar: PNG, username: 'anna.neu' });
      assert.equal(r.user.username, 'anna.neu'); assert.ok(r.user.avatar);
      assert.equal((await b('PATCH', '/me', { username: 'anna.neu' })).status, 409);
    });
    await step('Passwort ändern', async () => {
      assert.equal((await a('POST', '/me/password', { current: 'falsch', next: 'neuespasswort' })).status, 400);
      assert.equal((await a('POST', '/me/password', { current: 'passwort123', next: 'neuespasswort' })).status, 200);
      assert.equal((await anon('POST', '/auth/login', { username: 'anna.neu', password: 'neuespasswort' })).status, 200);
    });
    await step('Owner: Häkchen, Admins, Sperren', async () => {
      const o = client(base), c = client(base);
      assert.equal((await anon('POST', '/auth/signup', { username: 'chef', name: 'Fake', password: 'passwort123' })).status, 409);
      const lo = await o('POST', '/auth/login', { username: 'chef', password: 'owner-pass-123' });
      assert.equal(lo.user.role, 'owner'); assert.equal(lo.user.verified, true);
      assert.equal((await o('DELETE', '/me', { password: 'owner-pass-123' })).status, 400);
      assert.equal((await b('GET', '/admin/users')).status, 403);
      assert.equal((await b('POST', '/admin/users/anna.neu/verify', {})).status, 403);
      // Häkchen vergeben → erscheint überall
      assert.equal((await o('POST', '/admin/users/anna.neu/verify', { verified: true })).user.verified, true);
      assert.equal((await b('GET', '/users/anna.neu')).user.verified, true);
      assert.equal((await b('GET', `/posts/${postId}`)).post.user.verified, true);
      // Ben wird Admin, darf sperren aber keine Häkchen vergeben
      assert.equal((await o('POST', '/admin/users/ben/role', { role: 'admin' })).user.role, 'admin');
      assert.equal((await b('GET', '/admin/users')).users.length >= 3, true);
      assert.equal((await b('POST', '/admin/users/anna.neu/verify', {})).status, 403);
      assert.equal((await b('POST', '/admin/users/chef/ban', { banned: true })).status, 403);
      await c('POST', '/auth/signup', { username: 'troll', name: 'Troll', password: 'passwort123' });
      const tp = await c('POST', '/posts', { caption: 'spam' });
      assert.equal((await b('DELETE', `/posts/${tp.post.id}`)).status, 200);
      const ban = await b('POST', '/admin/users/troll/ban', { banned: true, reason: 'Spam' });
      assert.equal(ban.user.banned, true);
      assert.equal((await c('GET', '/feed')).status, 401);
      const relog = await c('POST', '/auth/login', { username: 'troll', password: 'passwort123' });
      assert.equal(relog.status, 403); assert.match(relog.error, /Spam/);
      assert.equal((await a('GET', '/users/troll')).status, 404);
      assert.equal((await a('GET', '/search?q=troll')).users.length, 0);
      assert.equal((await o('GET', '/users/troll')).user.banned, true);
      assert.equal((await o('GET', '/admin/users?filter=banned')).users.length, 1);
      assert.equal((await o('POST', '/admin/users/troll/ban', { banned: false })).user.banned, false);
      assert.equal((await c('POST', '/auth/login', { username: 'troll', password: 'passwort123' })).status, 200);
      // Admin kann keinen anderen Admin sperren, Owner entzieht Rechte
      assert.equal((await o('POST', '/admin/users/ben/role', { role: 'user' })).user.role, 'user');
      assert.equal((await o('GET', '/admin/stats')).stats.users >= 4, true);
    });
    await step('Konto löschen entfernt alles', async () => {
      assert.equal((await a('DELETE', '/me', { password: 'neuespasswort' })).status, 200);
      assert.equal((await b('GET', '/feed')).posts.length, 0);
      assert.equal((await b('GET', '/conversations')).conversations.length, 0);
      assert.equal((await a('GET', '/me')).user, null);
      assert.equal((await a('GET', '/feed')).status, 401);
    });
    await step('Abmelden', async () => {
      await b('POST', '/auth/logout');
      assert.equal((await b('GET', '/me')).user, null);
    });
    console.log(`\n  Alle ${passed} Tests bestanden.\n`);
    process.exitCode = 0;
  } catch (e) {
    console.error('\n  ✗ Fehlgeschlagen:', e.message, '\n', e.stack);
    process.exitCode = 1;
  } finally {
    server.close();
    setTimeout(() => process.exit(process.exitCode), 50);
  }
});
