// Demo-Inhalte: Profile, monochrome generative Bilder, Beiträge, Stories, Likes, Kommentare
// Ausführen: npm run seed   (legt nur an, wenn noch keine Demo-Profile existieren)
const fs = require('node:fs');
const path = require('node:path');
const { db, hashPassword, UPLOAD_DIR } = require('./db');

const DEMO_PASSWORD = 'noir-demo-2026';
let rnd = 7;
const rand = () => { rnd = (rnd * 16807) % 2147483647; return (rnd - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rand() * a.length)];
const g = (v) => { const c = Math.round(v); return `rgb(${c},${c},${c})`; };

// ---------- Generative Schwarz-Weiß-Kunst ----------
const grain = `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .22 0"/></filter>`;
const wrap = (w, h, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${grain}${defs}</defs>${body}<rect width="${w}" height="${h}" filter="url(#n)" opacity=".55"/></svg>`;

const ART = {
  horizon(w, h) {
    const y = h * (0.45 + rand() * 0.2);
    return wrap(w, h, `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050505"/><stop offset=".7" stop-color="#5a5a5a"/><stop offset="1" stop-color="#d9d9d9"/></linearGradient>
      <radialGradient id="sun"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    `<rect width="${w}" height="${h}" fill="url(#s)"/><circle cx="${w * (0.3 + rand() * 0.4)}" cy="${y - 40}" r="${90 + rand() * 80}" fill="url(#sun)"/>
     <rect y="${y}" width="${w}" height="${h - y}" fill="#0a0a0a"/>
     ${Array.from({ length: 14 }, (_, i) => `<rect x="${rand() * w * 0.6}" y="${y + 12 + i * i * 2.4}" width="${80 + rand() * w * 0.5}" height="${1.5 + i * 0.3}" fill="#fff" opacity="${0.5 - i * 0.03}"/>`).join('')}`);
  },
  rings(w, h) {
    const cx = w / 2 + (rand() - 0.5) * 200, cy = h / 2 + (rand() - 0.5) * 300;
    return wrap(w, h, '', `<rect width="${w}" height="${h}" fill="#0b0b0b"/>${Array.from({ length: 22 }, (_, i) => `<circle cx="${cx}" cy="${cy}" r="${30 + i * 34}" fill="none" stroke="#fff" stroke-width="${1 + (i % 3)}" opacity="${0.9 - i * 0.035}"/>`).join('')}`);
  },
  arches(w, h) {
    const n = 3 + Math.floor(rand() * 3), aw = w / n;
    return wrap(w, h, `<linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8e8e8"/><stop offset="1" stop-color="#8a8a8a"/></linearGradient>`,
      `<rect width="${w}" height="${h}" fill="url(#l)"/>${Array.from({ length: n }, (_, i) => {
        const x = i * aw + aw * 0.18, ww = aw * 0.64, top = h * 0.32;
        return `<path d="M${x} ${h} V${top + ww / 2} A${ww / 2} ${ww / 2} 0 0 1 ${x + ww} ${top + ww / 2} V${h} Z" fill="${g(10 + i * 14)}"/>`;
      }).join('')}<rect y="${h * 0.86}" width="${w}" height="${h * 0.14}" fill="#1a1a1a"/>`);
  },
  dunes(w, h) {
    return wrap(w, h, '', `<rect width="${w}" height="${h}" fill="#f0f0f0"/>${Array.from({ length: 9 }, (_, i) => {
      const y = h * 0.25 + i * h * 0.09, a = 60 + rand() * 120;
      return `<path d="M0 ${y} C ${w * 0.3} ${y - a}, ${w * 0.6} ${y + a}, ${w} ${y - a / 2} V${h} H0Z" fill="${g(225 - i * 26)}"/>`;
    }).join('')}`);
  },
  stripes(w, h) {
    const rot = Math.floor(rand() * 4) * 15 - 20;
    return wrap(w, h, '', `<rect width="${w}" height="${h}" fill="#000"/><g transform="rotate(${rot} ${w / 2} ${h / 2})">${Array.from({ length: 40 }, (_, i) => `<rect x="${-w + i * 60}" y="${-h}" width="${8 + (i % 5) * 6}" height="${h * 3}" fill="#fff" opacity="${0.15 + (i % 4) * 0.2}"/>`).join('')}</g>
      <circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.28}" fill="#000"/><circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.28}" fill="none" stroke="#fff" stroke-width="3"/>`);
  },
  blob(w, h) {
    const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, r = 220 + rand() * 160; return [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r]; });
    const d = pts.map((p, i) => { const n = pts[(i + 1) % pts.length]; return `${i ? '' : `M${(p[0] + n[0]) / 2} ${(p[1] + n[1]) / 2}`} Q${n[0]} ${n[1]} ${(n[0] + pts[(i + 2) % 8][0]) / 2} ${(n[1] + pts[(i + 2) % 8][1]) / 2}`; }).join(' ');
    return wrap(w, h, `<radialGradient id="b" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#3a3a3a"/></radialGradient>`,
      `<rect width="${w}" height="${h}" fill="#121212"/><path d="${d} Z" fill="url(#b)"/><ellipse cx="${w / 2}" cy="${h * 0.88}" rx="${w * 0.3}" ry="18" fill="#000" opacity=".6"/>`);
  },
  city(w, h) {
    let x = 0, out = '';
    while (x < w) {
      const bw = 50 + rand() * 120, bh = h * (0.2 + rand() * 0.5);
      out += `<rect x="${x}" y="${h - bh}" width="${bw}" height="${bh}" fill="${g(8 + rand() * 30)}"/>`;
      for (let wy = h - bh + 20; wy < h - 20; wy += 26) for (let wx = x + 10; wx < x + bw - 14; wx += 20) if (rand() > 0.6) out += `<rect x="${wx}" y="${wy}" width="8" height="12" fill="#fff" opacity="${0.4 + rand() * 0.6}"/>`;
      x += bw + 4;
    }
    return wrap(w, h, `<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#4d4d4d"/></linearGradient>`,
      `<rect width="${w}" height="${h}" fill="url(#c)"/><circle cx="${w * 0.78}" cy="${h * 0.16}" r="44" fill="#f2f2f2"/>${out}`);
  },
  grid(w, h) {
    let out = '';
    const s = 90;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const t = rand();
      out += t < 0.33 ? `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s * 0.38}" fill="#fff"/>` : t < 0.66 ? `<path d="M${x} ${y} L${x + s} ${y} L${x} ${y + s}Z" fill="#fff"/>` : `<rect x="${x + 6}" y="${y + 6}" width="${s - 12}" height="${s - 12}" fill="none" stroke="#fff" stroke-width="3"/>`;
    }
    return wrap(w, h, '', `<rect width="${w}" height="${h}" fill="#0d0d0d"/>${out}`);
  },
};

function saveArt(kind, w = 1080, h = 1350) {
  const name = `seed-${kind}-${Math.floor(rand() * 1e9).toString(36)}.svg`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), ART[kind](w, h));
  return `/uploads/${name}`;
}
function avatarArt() {
  const kinds = ['rings', 'blob', 'grid', 'stripes', 'dunes'];
  return saveArt(pick(kinds), 400, 400);
}

// ---------- Inhalte ----------
const USERS = [
  ['lena.mono', 'Lena Vogt', 'Fotografin aus Hamburg. Nur Licht und Schatten.'],
  ['jonas.film', 'Jonas Berg', 'Analog. 35mm. Zu viele Kameras.'],
  ['mira.licht', 'Mira Klein', 'Architektur & leise Orte ✦ Berlin'],
  ['atelier.grau', 'Atelier Grau', 'Studio für Form, Raum und Typografie.'],
  ['kontrast', 'Kontrast', 'Täglich eine Komposition. #minimal'],
  ['ben.notes', 'Ben Hartmann', 'Gedanken, kurz notiert.'],
];
const IMG_POSTS = [
  ['horizon', 'Letztes Licht über der Elbe. #schwarzweiss'],
  ['city', 'Die Stadt schläft nie, sie dimmt nur. #nacht'],
  ['arches', 'Bögen, Rhythmus, Stille. #architektur'],
  ['rings', 'Konzentration. #minimal'],
  ['dunes', 'Weiche Linien für einen langen Sonntag.'],
  ['stripes', 'Ordnung ist auch eine Form von Ruhe. #minimal'],
  ['blob', 'Studie Nr. 14 — Form ohne Namen. #design'],
  ['grid', 'Raster, gebrochen. #typografie #design'],
  ['horizon', 'Morgens um sechs gehört der Strand nur dir.'],
  ['city', 'Fensterlichter zählen statt Schäfchen.'],
  ['arches', 'Museum, Montag, menschenleer. #architektur'],
  ['rings', 'Wellen im Kopf. #schwarzweiss'],
];
const TEXT_POSTS = [
  'Weniger, aber besser.',
  'Heute nichts gepostet, nur geschaut. War schön.',
  'Farbe lenkt ab. Schwarz-Weiß erzählt.',
  'Kaffee, Regen, ein gutes Buch. Mehr braucht es nicht.',
  'Wer braucht schon Filter, wenn das Licht stimmt? #fotografie',
  'Neue Woche, leere Seite. Was schreibt ihr hinein?',
];
const COMMENTS = ['Wunderschön.', 'Das Licht! 🖤', 'Wie ein Gemälde.', 'Genau mein Ding.', 'Wo ist das?', 'Starke Komposition.', 'Ruhe pur.', 'Mehr davon bitte.', 'Gänsehaut.', '❤️'];

function seed() {
  const exists = db.prepare('SELECT 1 FROM users WHERE username = ?').get(USERS[0][0]);
  if (exists) { console.log('Demo-Inhalte existieren bereits.'); return; }
  const now = Date.now(), H = 3600 * 1000;
  const pw = hashPassword(DEMO_PASSWORD);
  const ids = USERS.map(([u, n, b], i) => Number(db.prepare('INSERT INTO users (username, name, password_hash, bio, avatar, created_at) VALUES (?,?,?,?,?,?)')
    .run(u, n, pw, b, i === 5 ? null : avatarArt(), now - (30 - i) * 24 * H).lastInsertRowid));
  // Folgen
  for (const a of ids) for (const b of ids) if (a !== b && rand() > 0.3) db.prepare('INSERT INTO follows (follower_id, followee_id, created_at) VALUES (?,?,?)').run(a, b, now - rand() * 200 * H);
  // Beiträge
  const posts = [];
  const all = [...IMG_POSTS.map((p) => ({ img: p[0], cap: p[1] })), ...TEXT_POSTS.map((t) => ({ img: null, cap: t }))].sort(() => rand() - 0.5);
  all.forEach((p, i) => {
    const uid = p.img ? ids[i % 5] : ids[5 - (i % 2) * 1];
    const t = now - (all.length - i) * 5.5 * H - rand() * 2 * H;
    const id = Number(db.prepare('INSERT INTO posts (user_id, image, caption, created_at) VALUES (?,?,?,?)').run(uid, p.img ? saveArt(p.img) : null, p.cap, t).lastInsertRowid);
    posts.push({ id, uid, t });
  });
  // Likes & Kommentare
  for (const p of posts) {
    for (const u of ids) if (u !== p.uid && rand() > 0.35) db.prepare('INSERT INTO likes (user_id, post_id, created_at) VALUES (?,?,?)').run(u, p.id, p.t + rand() * 3 * H);
    const n = Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const u = pick(ids.filter((x) => x !== p.uid));
      db.prepare('INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?,?,?,?)').run(p.id, u, pick(COMMENTS), p.t + (k + 1) * 0.6 * H);
    }
  }
  // Stories (letzte Stunden)
  for (let i = 0; i < 4; i++) {
    const uid = ids[i];
    for (let k = 0; k < 1 + Math.floor(rand() * 3); k++) {
      db.prepare('INSERT INTO stories (user_id, image, created_at) VALUES (?,?,?)').run(uid, saveArt(pick(Object.keys(ART)), 1080, 1920), now - rand() * 18 * H);
    }
  }
  // Unterhaltung zwischen Demo-Profilen
  const chat = [[0, 1, 'Hast du die neuen Abzüge schon gesehen?'], [1, 0, 'Ja! Der Kontrast ist unfassbar.'], [0, 1, 'Nächste Woche zusammen raus?']];
  chat.forEach(([a, b, t], i) => db.prepare('INSERT INTO messages (sender_id, receiver_id, text, read, created_at) VALUES (?,?,?,1,?)').run(ids[a], ids[b], t, now - (3 - i) * H));
  console.log(`Demo-Inhalte angelegt: ${ids.length} Profile, ${posts.length} Beiträge. Passwort aller Demo-Profile: ${DEMO_PASSWORD}`);
}

seed();
