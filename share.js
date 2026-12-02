// Kartu laga sebagai gambar (1080×1350, pas untuk story/feed/WA), dibagikan lewat menu share HP.
// Logo klub dimuat dengan CORS; kalau gagal, diganti lingkaran berisi singkatan klub.

const W = 1080, H = 1350;

function loadImg(src) {
  return new Promise(res => {
    if (!src) return res(null);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    // URL berbeda dari <img> biasa supaya tidak memakai respons cache tanpa CORS
    im.src = src + (src.includes('?') ? '&' : '?') + 'cors=1';
    setTimeout(() => res(null), 6000);
  });
}

function css(name, fb) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fb;
}

function fit(ctx, text, max, size, weight = 800) {
  let s = size;
  do { ctx.font = `${weight} ${s}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; s -= 2; } while (ctx.measureText(text).width > max && s > 18);
  return text;
}

function crestAt(ctx, img, team, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  if (img) {
    const s = r * 1.4;
    ctx.drawImage(img, cx - s / 2, cy - s / 2, s, s);
  } else {
    ctx.fillStyle = '#333'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit(ctx, (team.abbr || team.name || '?').slice(0, 3).toUpperCase(), r * 1.5, r * 0.7);
    ctx.fillText((team.abbr || team.name || '?').slice(0, 3).toUpperCase(), cx, cy + 2);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/**
 * opts: { m (laga ter-normalisasi), goals: [{side, who, min, kind}], top: teks atas, mid: teks besar tengah (opsional),
 *         sub: teks di bawah skor, foot: teks bawah, tag: label pojok (mis. "MY PREDICTION") }
 */
export async function drawCard(opts) {
  const { m } = opts;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const band = css('--band', '#1E2226'), band2 = css('--band-2', '#121517'), stripe = css('--stripe', '#8A9096');

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, band); g.addColorStop(1, band2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // garis-garis tipis warna kedua klub
  ctx.globalAlpha = .9;
  for (let x = 0; x < W; x += 88) { ctx.fillStyle = stripe; ctx.fillRect(x, H - 22, 44, 22); }
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  fit(ctx, opts.top || '', W - 160, 40, 700);
  ctx.fillText(opts.top || '', W / 2, 150);

  if (opts.tag) {
    ctx.font = '800 30px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    const tw = ctx.measureText(opts.tag).width + 56;
    ctx.fillStyle = 'rgba(255,255,255,.16)'; roundRect(ctx, (W - tw) / 2, 186, tw, 60, 30); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(opts.tag, W / 2, 227);
  }

  const [hi, ai] = await Promise.all([loadImg(m.home.logo), loadImg(m.away.logo)]);
  const cy = 470;
  crestAt(ctx, hi, m.home, 250, cy, 118);
  crestAt(ctx, ai, m.away, W - 250, cy, 118);
  ctx.fillStyle = '#fff';
  fit(ctx, m.home.name, 330, 46);
  ctx.fillText(m.home.name, 250, cy + 190);
  fit(ctx, m.away.name, 330, 46);
  ctx.fillText(m.away.name, W - 250, cy + 190);

  ctx.font = '800 168px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillText(opts.mid, W / 2, cy + 60);
  if (opts.sub) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    fit(ctx, opts.sub, 300, 36, 700);
    ctx.fillText(opts.sub, W / 2, cy + 130);
  }

  // pencetak gol
  const goals = (opts.goals || []).slice(0, 12);
  ctx.font = '600 34px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  let yh = cy + 280, ya = cy + 280;
  goals.forEach(x => {
    const t = `${x.who} ${x.min}${x.kind === 'pen' ? ' (p)' : x.kind === 'og' ? ' (og)' : ''}`;
    if (x.side === 'home') { ctx.textAlign = 'left'; fit(ctx, t, 440, 34, 600); ctx.fillText(t, 80, yh); yh += 50; }
    else { ctx.textAlign = 'right'; fit(ctx, t, 440, 34, 600); ctx.fillText(t, W - 80, ya); ya += 50; }
  });

  ctx.textAlign = 'center';
  if (opts.foot) {
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    fit(ctx, opts.foot, W - 160, 34, 600);
    ctx.fillText(opts.foot, W / 2, H - 150);
  }
  ctx.fillStyle = '#fff';
  ctx.font = '800 44px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillText('matchday', W / 2, H - 80);

  return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}

// latar & merek yang sama untuk semua kartu
function base(ctx) {
  const band = css('--band', '#1E2226'), band2 = css('--band-2', '#121517'), stripe = css('--stripe', '#8A9096');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, band); g.addColorStop(1, band2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .9;
  for (let x = 0; x < W; x += 88) { ctx.fillStyle = stripe; ctx.fillRect(x, H - 22, 44, 22); }
  ctx.globalAlpha = 1;
}
function brand(ctx) {
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '800 44px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillText('matchday', W / 2, H - 70);
}
function header(ctx, top, title) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,.72)'; fit(ctx, top || '', W - 160, 36, 700); ctx.fillText(top || '', W / 2, 110);
  ctx.fillStyle = '#fff'; fit(ctx, title || '', W - 160, 64, 800); ctx.fillText(title || '', W / 2, 185);
}

/** Susunan pemain. opts: { team, formation, rows: [[{num, name}]] (dari kiper ke depan), top, foot } */
export async function drawLineup(opts) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  base(ctx);
  header(ctx, opts.top, `${opts.team.name}${opts.formation ? '  ' + opts.formation : ''}`);
  // lapangan
  const px = 70, py = 230, pw = W - 140, ph = 900;
  ctx.fillStyle = 'rgba(255,255,255,.07)'; roundRect(ctx, px, py, pw, ph, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 4;
  roundRect(ctx, px, py, pw, ph, 18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px, py + ph / 2); ctx.lineTo(px + pw, py + ph / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, py + ph / 2, 90, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(W / 2 - 200, py + ph - 150, 400, 150); ctx.strokeRect(W / 2 - 200, py, 400, 150);
  const rows = opts.rows.slice().reverse();   // penyerang di atas
  const shirt = css('--on-band', '#fff');
  rows.forEach((r, i) => {
    const y = py + 80 + i * ((ph - 200) / Math.max(rows.length - 1, 1));
    r.forEach((p, j) => {
      const x = px + pw * (j + 1) / (r.length + 1);
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = css('--band', '#1E2226'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 38px -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; ctx.fillText(String(p.num || ''), x, y + 2);
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
      fit(ctx, p.name, pw / (r.length + 1) - 6, 30, 700); ctx.fillText(p.name, x, y + 82);
    });
  });
  if (opts.foot) { ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.textAlign = 'center'; fit(ctx, opts.foot, W - 160, 32, 600); ctx.fillText(opts.foot, W / 2, py + ph + 60); }
  brand(ctx);
  return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}

/** Potongan klasemen. opts: { top, title, rows: [{rank, name, p, gd, pts, me, zone}] } */
export async function drawTable(opts) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  base(ctx);
  header(ctx, opts.top, opts.title);
  const x0 = 70, x1 = W - 70, y0 = 250, rh = Math.min(84, 900 / Math.max(opts.rows.length, 1));
  ctx.font = '700 28px -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.textBaseline = 'middle';
  const cols = [['P', x1 - 300], ['GD', x1 - 170], ['Pts', x1 - 40]];
  cols.forEach(([l, x]) => { ctx.textAlign = 'right'; ctx.fillText(opts.labels ? opts.labels[l] || l : l, x, y0); });
  opts.rows.forEach((r, i) => {
    const y = y0 + 50 + i * rh;
    if (r.me) { ctx.fillStyle = 'rgba(255,255,255,.16)'; roundRect(ctx, x0 - 16, y - rh / 2 + 6, x1 - x0 + 32, rh - 12, 14); ctx.fill(); }
    if (r.zone) { ctx.fillStyle = r.zone; ctx.fillRect(x0 - 16, y - rh / 2 + 14, 6, rh - 28); }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
    ctx.font = `${r.me ? 800 : 600} 36px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.fillText(String(r.rank), x0 + 50, y);
    ctx.textAlign = 'left'; fit(ctx, r.name, x1 - 360 - (x0 + 80), 36, r.me ? 800 : 600); ctx.fillText(r.name, x0 + 80, y);
    ctx.textAlign = 'right'; ctx.font = `${r.me ? 800 : 600} 36px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.fillText(String(r.p), x1 - 300, y); ctx.fillText(String(r.gd), x1 - 170, y);
    ctx.font = '800 38px -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; ctx.fillText(String(r.pts), x1 - 40, y);
  });
  ctx.textBaseline = 'alphabetic';
  brand(ctx);
  return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}

export async function shareBlob(blob, name, text) {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'saved';
}
