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
