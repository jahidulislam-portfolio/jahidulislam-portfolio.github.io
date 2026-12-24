document.documentElement.classList.add('js');

// Phone menu
const menu = document.querySelector('.menu'), nav = document.getElementById('links');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
menu.onclick = () => setMenu(!nav.classList.contains('open'));
nav.onclick = e => { if (e.target.closest('a')) setMenu(false); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Small 3D kit: a camera, one drawn person, and a loop that rests off screen ---------- */
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), smooth = t => t * t * (3 - 2 * t);
const camera = (yaw, pitch, dist, zoom, cx, cy) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return (x, y, z) => {
    const X = x * c + z * s, Z = z * c - x * s, k = zoom * dist / (dist - Z * cp - y * sp);
    return { x: cx + X * k, y: cy - (y * cp - Z * sp) * k, k, d: Z };
  };
};
const person = (light, mid, dark) => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 180; c.height = 340;
  g.scale(2, 2); g.translate(45, 150); g.scale(140, 140);
  const body = g.createLinearGradient(-.24, 0, .24, 0);
  body.addColorStop(0, mid); body.addColorStop(.3, light); body.addColorStop(1, dark);
  g.fillStyle = body; g.beginPath(); g.moveTo(-.24, 0); g.lineTo(-.24, -.4);
  g.bezierCurveTo(-.24, -.6, -.14, -.66, 0, -.66); g.bezierCurveTo(.14, -.66, .24, -.6, .24, -.4); g.lineTo(.24, 0);
  g.ellipse(0, 0, .24, .1, 0, 0, Math.PI); g.fill();
  const head = g.createRadialGradient(-.06, -.9, .02, 0, -.84, .18);
  head.addColorStop(0, light); head.addColorStop(.55, mid); head.addColorStop(1, dark);
  g.fillStyle = head; g.beginPath(); g.arc(0, -.84, .165, 0, 7); g.fill();
  return c;
};
const stand = (g, sprite, p, size) => g.drawImage(sprite, p.x - 45 / 140 * p.k * size, p.y - 150 / 140 * p.k * size, 90 / 140 * p.k * size, 170 / 140 * p.k * size);
const stage = (canvas, draw) => {
  const g = canvas.getContext('2d'); let w = 0, h = 0, on = false, frame = 0;
  const paint = now => { frame = 0; g.clearRect(0, 0, w, h); draw(g, w, h, now); if (on && !calm.matches) queue(); };
  const queue = () => { if (!frame) frame = requestAnimationFrame(paint); };
  new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); if (w) paint(performance.now());
  }).observe(canvas);
  new IntersectionObserver(e => { on = e[0].isIntersecting; if (on) queue(); }).observe(canvas);
  return queue;
};

/* ---------- The crowd: 250 people who regroup around the portrait ---------- */
const hall = document.getElementById('crowd'), portrait = document.querySelector('.crowd img');
const blues = [person('#5f8fc0', '#24507f', '#0f2b4b'), person('#86aed3', '#3f73a6', '#1f4a75'), person('#4a7aac', '#16385f', '#0b2340')], gold = person('#ffdf9c', '#e9b04a', '#b57d1c');
const arc = (n, r, half) => Array.from({ length: n }, (_, i) => [r, n > 1 ? -half + 2 * half * i / (n - 1) : 0]);
// Rings leave a gap behind the portrait, so nobody is hidden and the count stays true
const rings = (n, rows) => {
  const open = r => Math.PI - Math.asin(Math.min(1, 3.15 / r)), list = Array.from({ length: rows }, (_, i) => 3.2 + i * .6);
  const total = list.reduce((s, r) => s + r * open(r), 0); let left = n;
  return list.flatMap((r, i) => { const k = i === rows - 1 ? left : Math.round(n * r * open(r) / total); left -= k; return arc(k, r, open(r)); });
};
const formations = {
  50: [0, 1, 2, 3, 4].flatMap(i => arc(10, 3.4 + i * .82, 1.25).map(([r, a]) => [r, a + (i % 2 ? .07 : -.07)])),   // new members lined up in rows
  25: [...arc(11, 3.5, 1.75), ...arc(14, 4.5, 1.75)],              // an interview board in a half circle
  120: rings(120, 5),                                              // a village gathering
  250: rings(250, 8)                                               // an event audience
};
const people = Array.from({ length: 250 }, (_, i) => ({ r: 9, a: 0, s: 0, from: [9, 0, 0], to: [9, 0, 0], start: 0, hop: -9e9, look: blues[i * 7 % 3] }));
let yaw = 0, spin = 0, drag = null, leanX = 0, spinStart = -9e9;
const paintHall = stage(hall, (g, w, h, now) => {
  if (!drag) { yaw += spin; spin *= .94; yaw += (Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI - yaw) * (Math.abs(spin) < .002 ? .02 : 0); }
  const zoom = w / 16.6, sway = calm.matches ? 0 : Math.sin(now / 2600) * .07 + leanX * .16;
  const at = camera(yaw + sway, .5, 26, zoom, w / 2, h * .575), floor = at(0, 0, 0);
  g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.ellipse(floor.x, floor.y + zoom * .3, zoom * 8.1, zoom * 4.15, 0, 0, 7); g.fill();
  const seen = [];
  for (const p of people) {
    const t = calm.matches ? 1 : clamp((now - p.start) / 850, 0, 1), e = smooth(t);
    p.r = p.from[0] + (p.to[0] - p.from[0]) * e; p.a = p.from[1] + (p.to[1] - p.from[1]) * e; p.s = p.from[2] + (p.to[2] - p.from[2]) * e;
    if (p.s < .02) continue;
    const j = (now - p.hop) / 420, y = (t < 1 && t > 0 ? Math.abs(Math.sin(t * 12)) * .16 : 0) + (j > 0 && j < 1 ? Math.sin(j * Math.PI) * .8 : 0);
    p.at = at(p.r * Math.sin(p.a), 0, p.r * Math.cos(p.a)); p.y = y; p.gold = j > 0 && j < 1; seen.push(p);
  }
  seen.sort((a, b) => a.at.d - b.at.d);
  const show = p => {
    const k = p.at.k * p.s;
    g.fillStyle = 'rgba(22,56,95,.16)'; g.beginPath(); g.ellipse(p.at.x + k * .1, p.at.y + k * .02, k * .32, k * .15, 0, 0, 7); g.fill();
    stand(g, p.gold ? gold : p.look, { x: p.at.x, y: p.at.y - p.y * k, k: p.at.k }, p.s);
  };
  seen.filter(p => p.at.d < 0).forEach(show);
  // Stage and portrait
  const k = floor.k, rx = 2.35 * k, ry = rx * .48, lift = .42 * k;
  g.fillStyle = 'rgba(22,56,95,.14)'; g.beginPath(); g.ellipse(floor.x, floor.y + 4, rx * 1.1, ry * 1.12, 0, 0, 7); g.fill();
  const side = g.createLinearGradient(floor.x - rx, 0, floor.x + rx, 0); side.addColorStop(0, '#24507f'); side.addColorStop(.3, '#3f73a6'); side.addColorStop(1, '#0f2b4b');
  g.fillStyle = side; g.beginPath(); g.ellipse(floor.x, floor.y, rx, ry, 0, 0, Math.PI); g.ellipse(floor.x, floor.y - lift, rx, ry, 0, Math.PI, 0, true); g.fill();
  g.fillStyle = '#e9b04a'; g.beginPath(); g.ellipse(floor.x, floor.y - lift, rx, ry, 0, 0, 7); g.fill();
  g.fillStyle = '#f3c878'; g.beginPath(); g.ellipse(floor.x, floor.y - lift, rx * .86, ry * .86, 0, 0, 7); g.fill();
  const c = at(0, 3.22, 0), R = 2.72 * c.k, turnT = calm.matches ? 1 : clamp((now - spinStart) / 900, 0, 1);
  const turn = (1 - (1 - turnT) ** 3 - 1) * Math.PI * 2 + (yaw + sway) * 1, face = Math.cos(turn), edge = Math.sin(turn) * R * .13, wide = Math.max(Math.abs(face), .02);
  g.fillStyle = '#b57d1c'; for (let i = 0; i <= 10; i++) { g.beginPath(); g.ellipse(c.x - edge * i / 10, c.y, R * wide, R, 0, 0, 7); g.fill(); }
  g.save(); g.translate(c.x, c.y); g.scale(wide, 1);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  g.beginPath(); g.arc(0, 0, R * .955, 0, 7);
  if (face > 0 && portrait.complete && portrait.naturalWidth) { g.clip(); g.drawImage(portrait, -R, -R, 2 * R, 2 * R); }
  else { g.fillStyle = '#16385f'; g.fill(); g.fillStyle = '#fff'; g.font = `800 ${R * .8}px "Schibsted Grotesk",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HR', 0, R * .05); }
  g.restore();
  seen.filter(p => p.at.d >= 0).forEach(show);
});
portrait.addEventListener('load', paintHall);
const regroup = n => {
  const spots = formations[n], now = performance.now();
  people.forEach((p, i) => {
    const spot = spots[i]; p.from = [p.r, p.a, p.s]; p.start = now + (i % 50) * 7;
    p.to = spot ? [spot[0], spot[1], 1] : [p.r + .8, p.a, 0];
    if (spot && p.s < .02) p.from = [spot[0] + 1.6, spot[1], 0];
  });
  paintHall();
};
hall.addEventListener('pointerdown', e => { drag = { x: e.clientX, far: 0 }; hall.setPointerCapture(e.pointerId); });
hall.addEventListener('pointermove', e => {
  if (!drag) return;
  const d = e.clientX - drag.x; drag.x = e.clientX; drag.far += Math.abs(d); spin = d * .008; yaw += spin; paintHall();
});
const letGo = e => {
  if (!drag) return;
  const tapped = drag.far < 6 && e.type === 'pointerup'; drag = null;
  if (!tapped || calm.matches) return;
  // A tap sends a wave through the crowd
  const b = hall.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, now = performance.now();
  if (Math.hypot(x - b.width / 2, y - b.height * .32) < b.width * .16) spinStart = now;
  people.forEach(p => { if (p.s > .5 && p.at) p.hop = now + Math.hypot(p.at.x - x, (p.at.y - y) * 1.6) * 2.6; });
};
hall.addEventListener('pointerup', letGo); hall.addEventListener('pointercancel', letGo);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') leanX = e.clientX / innerWidth - .5; }, { passive: true });

let ticket = 0;
const countTo = (n, final) => {
  const out = document.querySelector('.count b'), mine = ++ticket, start = performance.now();
  if (calm.matches || document.hidden) { out.textContent = final; return; }
  const tick = now => {
    if (mine !== ticket) return;
    const t = Math.min((now - start) / 700, 1);
    out.textContent = t < 1 ? Math.round(n * (1 - (1 - t) ** 3)) : final;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const picks = [...document.querySelectorAll('.people .picks button')];
const slidePill = () => {
  const on = picks.find(b => b.getAttribute('aria-pressed') === 'true'), bar = on.parentElement.style;
  bar.setProperty('--x', on.offsetLeft + 'px');
  bar.setProperty('--w', on.offsetWidth + 'px');
};
addEventListener('resize', slidePill);
document.fonts.ready.then(slidePill);
const show = b => {
  picks.forEach(x => x.setAttribute('aria-pressed', x === b));
  slidePill();
  regroup(+b.dataset.n);
  countTo(+b.dataset.n, b.dataset.show);
  document.querySelector('.sr').textContent = b.dataset.show + ' ' + b.dataset.text;
  document.querySelector('.count span').textContent = b.dataset.text;
};
picks.forEach(b => b.onclick = () => { b.parentElement.classList.add('moving'); show(b); });
show(picks[0]);

// Photos open larger
const box = document.querySelector('dialog');
document.querySelectorAll('.shots button').forEach(b => b.onclick = () => {
  const from = b.querySelector('img'), to = box.querySelector('img');
  to.src = from.src; to.alt = from.alt;
  box.querySelector('p').textContent = b.nextElementSibling.textContent;
  box.showModal();
});
box.onclick = e => { if (e.target === box) box.close(); };

// Copy email
const copy = document.getElementById('copy');
copy.onclick = async () => {
  try { await navigator.clipboard.writeText('jahidul008801@gmail.com'); copy.textContent = 'Email copied'; }
  catch { copy.textContent = 'Select the address above to copy it'; }
  setTimeout(() => copy.textContent = 'Copy email', 2500);
};

// Drawings and timeline play once when they scroll into view
const once = (el, run) => new IntersectionObserver((seen, watch) => {
  if (seen.some(s => s.isIntersecting)) { watch.disconnect(); run(); }
}, { threshold: .25 }).observe(el);
document.querySelectorAll('.reveal').forEach(el => once(el, () => el.classList.add('play')));
document.querySelectorAll('.skills>li').forEach(li => {
  let last = 0;
  const replay = () => {
    if (performance.now() - last < 1400) return;
    last = performance.now();
    li.classList.remove('play'); void li.offsetWidth; li.classList.add('play');
  };
  li.addEventListener('pointerenter', replay);
  li.addEventListener('click', replay);
});


/* ---------- Career steps: the figure climbs as you scroll ---------- */
const rungs = [['2023', 'General Member', 'CUHRC, from November 2023'], ['2024', 'Senior Associate', 'CUHRC, from October 2024'], ['2025', 'Senior Wing Executive', 'CUHRC, from December 2025'], ['2026', 'Assistant General Secretary', 'CUHRC, from September 2026']];
const flight = document.getElementById('steps'), rung = document.querySelector('.rung');
const climber = person('#ffffff', '#eaf1f7', '#9db6cd');
let climb = 0, rungNow = 0;
stage(flight, (g, w, h) => {
  const b = flight.getBoundingClientRect(), goal = calm.matches ? 3 : clamp((innerHeight * .8 - b.top) / (innerHeight * .55), 0, 1) * 3;
  climb = calm.matches ? 3 : climb + (goal - climb) * .09;
  const zoom = w / 12, at = camera(.32, .34, 30, zoom, w * .5, h * .84), high = i => .85 * (i + 1);
  const quad = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => { const q = at(...p); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }); g.closePath(); g.fill(); };
  const near = Math.round(climb);
  for (let i = 3; i >= 0; i--) {
    const l = -5 + i * 2.5, r = l + 2.5, y = high(i), z = 1.25, lit = i <= climb + .15;
    quad([[l, 0, -z], [l, 0, z], [l, y, z], [l, y, -z]], '#5c86b0');
    quad([[l, 0, z], [r, 0, z], [r, y, z], [l, y, z]], ['#28527e', '#2f5d8d', '#37699c', '#4076ab'][i]);
    quad([[l, y, -z], [r, y, -z], [r, y, z], [l, y, z]], i === near ? '#e9b04a' : lit ? '#c4d8ea' : '#8fb1d3');
    // The year lies flat on the front of the step
    const o = at(l + .3, y - .62, z), u = at(l + 1.3, y - .62, z), v = at(l + .3, y + .38, z), m = g.getTransform();
    g.transform((u.x - o.x) / 100, (u.y - o.y) / 100, (o.x - v.x) / 100, (o.y - v.y) / 100, o.x, o.y);
    g.fillStyle = '#fff'; g.font = '750 58px "Schibsted Grotesk",sans-serif'; g.textAlign = 'left'; g.fillText(rungs[i][0], 0, 0); g.setTransform(m);
  }
  const i = Math.min(Math.floor(climb), 2), t = clamp((climb - i - .3) / .4, 0, 1), y = high(i) + (high(i + 1) - high(i)) * smooth(t) + Math.sin(t * Math.PI) * .7;
  const x = -3.75 + 2.5 * (i + smooth(t)), base = at(x, high(t > .5 ? i + 1 : i), 0);
  g.fillStyle = 'rgba(11,35,64,.35)'; g.beginPath(); g.ellipse(base.x, base.y, base.k * .5, base.k * .2, 0, 0, 7); g.fill();
  stand(g, climber, at(x, y, 0), 1.6);
  if (near !== rungNow) { rungNow = near; rung.innerHTML = `<b>${rungs[near][1]}</b><span>${rungs[near][2]}</span>`; }
});

/* ---------- Scroll transitions ---------- */
const bar = document.querySelector('.progress');
const progress = () => bar.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`;
addEventListener('scroll', progress, { passive: true }); progress();
const enter = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); enter.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.about>*,.skills>li,.toolhead,.tools,.story,.shots li,.album,.learn>div,footer .wrap>*').forEach(el => {
  const i = [...el.parentElement.children].indexOf(el);
  if (el.matches('li')) el.style.setProperty('--w', i % 4 * .09 + 's');
  el.classList.add('rise'); enter.observe(el);
});
// Pictures lean toward the mouse
document.querySelectorAll('.story figure,.shots button').forEach(el => {
  el.classList.add('tilt');
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || calm.matches) return;
    const b = el.getBoundingClientRect();
    el.style.transform = `perspective(900px) rotateY(${((e.clientX - b.left) / b.width - .5) * 12}deg) rotateX(${(.5 - (e.clientY - b.top) / b.height) * 9}deg) scale(1.015)`;
  });
  el.addEventListener('pointerleave', () => el.style.transform = '');
});

/* ---------- The name: a gold dot hops over the letters and lands on the i ---------- */
const title = document.querySelector('h1');
title.setAttribute('aria-label', title.textContent);
title.innerHTML = title.textContent.split(' ').map(w => `<span class="word" aria-hidden="true">${[...w].map(c => c === 'i' ? '<span>ı<i class="dot"></i></span>' : `<span>${c}</span>`).join('')}</span>`).join(' ');
const dot = title.querySelector('.dot'), letters = [...title.querySelector('.word').children], home = letters.indexOf(dot.parentElement);
const squash = (el, delay) => el.animate([{ transform: 'none' }, { transform: 'scale(1.05,.88)', offset: .3 }, { transform: 'scale(.98,1.03)', offset: .65 }, { transform: 'none' }], { duration: 360, delay });
let hopping = null;
const hopName = () => {
  if (calm.matches || (hopping && hopping.playState === 'running')) return;
  const em = parseFloat(getComputedStyle(title).fontSize), mid = el => el.offsetLeft + el.offsetWidth / 2, step = 270;
  const spots = letters.slice(0, home + 1).map((el, i) => ({ x: mid(el) - mid(letters[home]), y: i === home ? 0 : 'aceu'.includes(el.textContent) ? .03 * em : -.15 * em }));
  const total = step * spots.length, frames = [{ transform: `translate(${spots[0].x - .3 * em}px,${-.75 * em}px)`, opacity: 0, easing: 'ease-in', offset: 0 }];
  spots.forEach((s, i) => {
    frames.push({ transform: `translate(${s.x}px,${s.y}px)`, opacity: 1, easing: 'ease-out', offset: (i + .5) / spots.length });
    const next = spots[i + 1];
    frames.push(next ? { transform: `translate(${(s.x + next.x) / 2}px,${Math.min(s.y, next.y) - .26 * em}px)`, opacity: 1, easing: 'ease-in', offset: (i + 1) / spots.length } : { transform: 'none', opacity: 1, offset: 1 });
    squash(letters[i], step * (i + .5) - 40);
  });
  hopping = dot.animate(frames, { duration: total });
};
title.classList.add('live');
title.addEventListener('click', hopName);
title.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hopName(); });
document.fonts.ready.then(() => setTimeout(hopName, 250));
