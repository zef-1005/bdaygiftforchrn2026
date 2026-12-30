(() => {
  const $ = s => document.querySelector(s);
  const canvas = $('#stage'), ctx = canvas.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const COLORS = ['#ee4b3c', '#2457d6', '#ffd23f', '#35a85a', '#ff8fb1'];
  let W, H, dpr, S, bg, gravity = false, bits = [], words = [];

  /* ---------- sound ---------- */
  let sound = true, ac, master;
  const clips = {};
  ['piano_c4', 'piano_e4', 'piano_g4', 'piano_b4', 'piano_c5', 'v8'].forEach(n => clips[n] = new Audio(`assets/audio/${n}.mp3`));
  function clip(name, vol = .6) { if (!sound) return; const a = clips[name].cloneNode(); a.volume = vol; a.play().catch(() => {}); }
  function wake() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ac && AC) { ac = new AC(); master = ac.createGain(); master.connect(ac.destination); }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function tone(freq, len = .25, type = 'triangle', vol = .16, when = 0, to) {
    if (!sound || !ac) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(.001, t); a.gain.exponentialRampToValueAtTime(vol, t + .012); a.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(a).connect(master); o.start(t); o.stop(t + len + .02);
  }
  // toy-band Happy Birthday: [semitones above G4, beats]
  const HB = [[0,.75],[0,.25],[2,1],[0,1],[5,1],[4,2],[0,.75],[0,.25],[2,1],[0,1],[7,1],[5,2],[0,.75],[0,.25],[12,1],[9,1],[5,1],[4,1],[2,2],[10,.75],[10,.25],[9,1],[5,1],[7,1],[5,2]];
  const BASS = [131, 131, 98, 98, 131, 131, 175, 131];
  let songTimer;
  function song() {
    clearTimeout(songTimer);
    if (!ac) return;
    let t = 0; const beat = .44;
    HB.forEach(([n, d]) => { tone(392 * 2 ** (n / 12), d * beat * .95, 'triangle', .14, t); tone(784 * 2 ** (n / 12), .12, 'sine', .04, t); t += d * beat; });
    for (let i = 0, s = beat; s < t - beat; i++, s += beat) { tone(BASS[(i / 3 | 0) % 8] * (i % 3 ? 1.5 : 1), .22, 'sine', i % 3 ? .07 : .18, s); }
    songTimer = setTimeout(song, (t + 2.5) * 1000);
  }

  /* ---------- the toys ---------- */
  // x,y are fractions of the screen; kept away from the middle where the words go
  const LIST = [
    ['piano', .14, .74, 1.45], ['car', .82, .8, 1.35], ['f1', .2, .2, 1.3], ['cake', .32, .88, 1.05], ['guitar', .88, .46, 1.2],
    ['balloon', .8, .17, 1, '#ee4b3c'], ['balloon', .07, .42, .85, '#2457d6'], ['balloon', .93, .26, .75, '#35a85a'],
    ['record', .66, .12, .85], ['pad', .06, .91, .95], ['duck', .68, .9, .85], ['rocket', .08, .15, .9],
    ['dice', .26, .58, .65], ['star', .72, .64, .75], ['plane', .38, .09, .85], ['castle', .93, .65, 1.05],
  ];
  const cache = new Map();
  const frames = (n, a) => { const k = n + a; if (!cache.has(k)) cache.set(k, Doodle.sticker(n, a)); return cache.get(k); };
  const toys = LIST.map(([name, fx, fy, scale, arg], i) => ({ name, fx, fy, scale, arg, frames: frames(name, arg), x: 0, y: 0, vx: 0, vy: 0, a: rand(-.2, .2), va: 0, pop: 0, born: 0, shown: false, p: i * 1.7, drive: 0, shake: 0, n: 0 }));

  function layout() {
    const oldW = W, oldH = H;
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = W * dpr; canvas.height = H * dpr;
    S = Math.max(64, Math.min(160, Math.min(W, H) * .2));
    bg = Doodle.paper(W, H, dpr, 'rgba(0,0,0,0)');
    buildLayers();
    toys.forEach(t => {
      if (oldW) { t.x *= W / oldW; t.y *= H / oldH; } else { t.x = t.fx * W; t.y = t.fy * H; }
    });
  }
  const size = t => S * t.scale * (t.big || 1);
  const active = (t, i) => t.shown && scene !== 'candles';
  function reveal(n) {
    let c = 0;
    toys.forEach(t => { if (!t.shown && c < n) { t.shown = true; t.born = performance.now() + c * 110; c++; } });
  }

  function confetti(x, y, n = 30, power = 420) {
    for (let i = 0; i < n && bits.length < 350; i++) { const a = rand(0, 6.28), v = rand(.25, 1) * power; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * .5, a: rand(0, 6), va: rand(-9, 9), c: pick(COLORS), w: rand(7, 13), t: rand(1.6, 3) }); }
  }
  function say(text, x, y) { words.push({ text, x, y, t: 1, a: rand(-.25, .25), c: pick(['#ee4b3c', '#2457d6', '#1d1b1a']) }); }

  function poke(t, px) {
    wake(); t.pop = 1; const top = t.y - size(t) * .5;
    switch (t.name) {
      case 'piano': { const i = Math.max(0, Math.min(4, (px - (t.x - size(t) / 2)) / size(t) * 5 | 0)); clip('piano_' + ['c4', 'e4', 'g4', 'b4', 'c5'][i], .8); say('♪', px, top); break; }
      case 'car': clip('v8', .55); say('VROOOM', t.x, top); t.drive = 1; t.vx = (t.x < W / 2 ? 1 : -1) * 900; break;
      case 'f1': tone(160, 1.1, 'sawtooth', .09, 0, 1100); say('NEEEOWWW', t.x, top); t.drive = 1; t.vx = (t.x < W / 2 ? 1 : -1) * 1700; break;
      case 'balloon': tone(500, .09, 'square', .2, 0, 90); confetti(t.x, t.y - size(t) * .1, 40); say('POP!', t.x, t.y); t.shown = false; setTimeout(() => { t.x = rand(.1, .9) * W; t.y = H + size(t); t.vy = -520; t.vx = rand(-60, 60); t.shown = true; t.born = performance.now(); }, 1800); break;
      case 'cake': t.arg = t.arg === false ? true : false; t.frames = frames('cake', t.arg); if (t.arg === false) { tone(900, .35, 'sine', .08, 0, 200); say('make a wish!', t.x, top); confetti(t.x, top, 30); } else say('relit!', t.x, top); break;
      case 'guitar': [196, 247, 294, 392, 494].forEach((f, i) => tone(f, 1.1, 'triangle', .09, i * .035)); say('strummm', t.x, top); break;
      case 'record': t.va = 14; [523, 659, 784].forEach((f, i) => tone(f, .14, 'square', .07, i * .09)); say('wikka wikka', t.x, top); break;
      case 'pad': [660, 880, 1320].forEach((f, i) => tone(f, .09, 'square', .08, i * .08)); say('+1 level', t.x, top); break;
      case 'duck': tone(700, .16, 'sawtooth', .12, 0, 1300); tone(1200, .12, 'sawtooth', .1, .17, 600); say('QUACK', t.x, top); t.vy -= 260; break;
      case 'rocket': tone(90, 1.2, 'sawtooth', .1, 0, 700); say('3 2 1 go', t.x, top); t.vy = -1500; t.a = 0; t.va = 0; break;
      case 'dice': t.n = 1 + (Math.random() * 6 | 0); t.frames = frames('dice', t.n); t.va = rand(8, 16); tone(300, .06, 'square', .1); tone(380, .06, 'square', .1, .09); say('a ' + t.n + '!', t.x, top); break;
      case 'star': confetti(t.x, t.y, 24, 300); [1047, 1319, 1568].forEach((f, i) => tone(f, .3, 'sine', .08, i * .07)); break;
      case 'plane': t.vx = rand(500, 900) * (Math.random() < .5 ? -1 : 1); t.vy = -rand(200, 500); tone(400, .4, 'sine', .08, 0, 900); say('whee', t.x, top); break;
      case 'castle': confetti(t.x, top, 45); tone(523, .15, 'square', .08); tone(784, .4, 'square', .08, .15); say('ta-daa', t.x, top); break;
    }
  }

  /* ---------- secret combos: drop one toy on another ---------- */
  const COMBOS = {
    'duck+piano': ['Duck Recital', 'something that quacks meets something with keys'],
    'car+f1': ['Street Race', 'two things with wheels'],
    'cake+rocket': ['Rocket Candle', 'dessert, but make it dangerous'],
    'guitar+record': ['Disco Mode', 'strings meet vinyl'],
    'guitar+piano': ['Jam Session', 'two instruments'],
    'cake+duck': ['Cake Thief', 'someone is hungry'],
    'car+duck': ['No Licence', 'let the bird drive'],
    'castle+star': ['Royal Fireworks', 'wish upon a building'],
    'castle+rocket': ['Space Castle', 'real estate, upward'],
    'dice+pad': ['Cheat Code', 'two things you play with'],
    'plane+star': ['Shooting Stars', 'fly into something shiny'],
    'balloon+any': ['Up, Up, Away', 'give anything a balloon'],
  };
  const found = new Set();
  try { JSON.parse(localStorage.getItem('charan-secrets') || '[]').forEach(k => COMBOS[k] && found.add(k)); } catch {}
  let disco = 0, race = null;
  const keyFor = (a, b) => {
    const k = [a.name, b.name].sort().join('+');
    if (COMBOS[k]) return k;
    return (a.name === 'balloon') !== (b.name === 'balloon') ? 'balloon+any' : null;
  };
  const partner = t => toys.find((o, i) => o !== t && active(o, i) && keyFor(t, o) && Math.hypot(o.x - t.x, o.y - t.y) < (size(o) + size(t)) * .28);
  const later = (ms, fn) => setTimeout(fn, ms);
  function count() { $('#secrets').textContent = `secrets ${found.size}/${Object.keys(COMBOS).length}`; }
  function discover(k) {
    const fresh = !found.has(k); found.add(k); count();
    try { localStorage.setItem('charan-secrets', JSON.stringify([...found])); } catch {}
    say((fresh ? 'NEW! ' : '') + COMBOS[k][0], W / 2, H * .3);
    if (fresh && found.size === Object.keys(COMBOS).length) later(1800, () => { for (let i = 0; i < 6; i++) later(i * 250, () => confetti(rand(.1, .9) * W, H * .3, 60, 600)); say('ALL FOUND. certified legend.', W / 2, H * .45); song(); });
  }
  const tune = (notes, gap, type = 'triangle') => notes.forEach((n, i) => tone(n, gap * 1.4, type, .12, i * gap));
  const fling = (t, vx, vy, spin = 0) => { t.vx = vx; t.vy = vy; t.va = spin; };
  function grow(t, k, ms) { t.big = k; later(ms, () => t.big = 1); }
  function combo(a, b) {
    const k = keyFor(a, b); if (!k) return;
    wake(); discover(k); confetti((a.x + b.x) / 2, (a.y + b.y) / 2, 30);
    const get = n => a.name === n ? a : b;
    a.pop = b.pop = 1;
    fling(a, -260, -220, -5); fling(b, 260, -220, 5);
    switch (k) {
      case 'duck+piano': [0, 2, 4, 2, 4, 5, 4].forEach((n, i) => later(i * 230, () => { clip('piano_' + ['c4', 'e4', 'g4', 'b4', 'c5', 'c5'][n]); tone(700, .1, 'sawtooth', .07, 0, 1200); get('duck').vy = -260; say('quack', get('duck').x, get('duck').y - 40); })); break;
      case 'car+f1': startRace(get('car'), get('f1')); break;
      case 'cake+rocket': { const r = get('rocket'); tone(80, 1.6, 'sawtooth', .12, 0, 900); fling(r, 0, -1600); r.a = 0; for (let i = 0; i < 6; i++) later(500 + i * 220, () => { confetti(rand(.2, .8) * W, rand(.1, .4) * H, 55, 560); tone(rand(150, 300), .25, 'square', .1, 0, 50); }); break; }
      case 'guitar+record': disco = 7; song(); break;
      case 'guitar+piano': [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]].forEach((c, i) => later(i * 600, () => { c.forEach(f => tone(f, .7, 'triangle', .09)); toys.forEach(t => { t.vy -= 220; t.va += rand(-3, 3); }); })); break;
      case 'cake+duck': { const d = get('duck'), c = get('cake'); c.shown = false; grow(d, 1.9, 6000); tune([300, 240, 180], .12, 'square'); say('nom nom BURP', d.x, d.y - 80); later(6000, () => { c.shown = true; c.born = performance.now(); say('cake is back', c.x, c.y - 50); }); break; }
      case 'car+duck': { const d = get('duck'), c = get('car'); clip('v8', .5); c.drive = 2.2; fling(c, 800, -100); d.ride = c; later(4500, () => d.ride = null); say('HE HAS NO LICENCE', W / 2, H * .42); break; }
      case 'castle+star': for (let i = 0; i < 9; i++) later(i * 260, () => { confetti(rand(.1, .9) * W, rand(.1, .5) * H, 45, 500); tone(rand(500, 1200), .3, 'sine', .08); }); break;
      case 'castle+rocket': { const c = get('castle'); c.fly = 3; tone(60, 2.5, 'sawtooth', .14, 0, 400); say('bye bye castle', c.x, c.y - 90); break; }
      case 'dice+pad': { const k2 = Math.random() < .5 ? .5 : 1.6; toys.forEach(t => grow(t, k2, 6000)); tune([523, 523, 659, 784, 1047], .09, 'square'); say(k2 < 1 ? 'tiny mode' : 'BIG mode', W / 2, H * .42); break; }
      case 'plane+star': for (let i = 0; i < 22; i++) later(i * 110, () => { confetti(rand(0, W), rand(0, H * .4), 9, 200); tone(1600 - i * 40, .18, 'sine', .06); }); break;
      case 'balloon+any': { const bl = get('balloon'), o = bl === a ? b : a; o.lift = 6; bl.rideOn = o; later(6000, () => bl.rideOn = null); tune([392, 523, 659, 784], .1); break; }
    }
  }

  /* ---------- the race: mash the screen to beat the F1 car ---------- */
  function startRace(car, f1) {
    if (race) return;
    if (scene !== 'toys') toToys(scene); gravity = false; $('#gravity').textContent = 'drop everything';
    race = { car, f1, t: -3, v: 0, said: 4 };
    car.shown = f1.shown = true; car.ride = f1.ride = null;
    car.x = f1.x = size(car); f1.y = H * .42; car.y = H * .66; car.a = f1.a = 0;
  }
  function runRace(dt) {
    const r = race, goal = W - size(r.car) * .6; r.t += dt;
    for (const c of [r.car, r.f1]) { c.a = 0; c.va = c.vx = c.vy = c.drive = 0; }
    r.f1.y = H * .42; r.car.y = H * .66;
    if (r.t < 0) { const n = Math.ceil(-r.t); if (n < r.said) { r.said = n; say(String(n), W / 2, H * .54); tone(440, .15, 'square', .12); } return; }
    if (r.said) { r.said = 0; say('GO! TAP TAP TAP', W / 2, H * .54); tone(880, .3, 'square', .14); clip('v8', .5); }
    const track = goal - size(r.car);
    r.f1.x += track / 6 * (.75 + .5 * Math.sin(r.t * 2.3) ** 2) * dt;
    r.v *= Math.exp(-dt * 1.5); r.car.x += r.v * dt;
    if (r.car.x >= goal || r.f1.x >= goal) {
      const won = r.car.x >= r.f1.x; race = null;
      say(won ? 'YOU WIN!!' : 'lost to an F1 car. fair.', W / 2, H * .54);
      if (won) { for (let i = 0; i < 4; i++) later(i * 200, () => confetti(W * .7, H * .5, 50, 500)); tune([523, 659, 784, 1047], .12, 'square'); }
      else tune([300, 260, 200], .2, 'sawtooth');
    }
  }
  function finishLine() {
    const x = W - size(race.car) * .25, q = 14;
    for (let y = H * .3, i = 0; y < H * .76; y += q, i++) for (let c = 0; c < 2; c++) { ctx.fillStyle = (i + c) % 2 ? '#1d1b1a' : '#fff'; ctx.fillRect(x + c * q, y, q, q); }
  }

  /* ---------- draw your own toy ---------- */
  const pad = $('#pad'), pg = pad.getContext('2d');
  let ink = '#1d1b1a', pen = null, strokes = 0, made = [];
  const at = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
  pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); pen = at(e); strokes++; pg.fillStyle = ink; pg.beginPath(); pg.arc(...pen, 6, 0, 7); pg.fill(); });
  pad.addEventListener('pointermove', e => { if (!pen) return; const p = at(e); pg.strokeStyle = ink; pg.lineWidth = 12; pg.lineCap = 'round'; pg.beginPath(); pg.moveTo(...pen); pg.lineTo(...p); pg.stroke(); pen = p; });
  pad.addEventListener('pointerup', () => pen = null);
  pad.addEventListener('pointercancel', () => pen = null);
  const wipe = () => { pg.clearRect(0, 0, pad.width, pad.height); strokes = 0; };
  document.querySelectorAll('.dot').forEach(b => b.onclick = () => { ink = b.dataset.c; document.querySelectorAll('.dot').forEach(o => o.classList.toggle('on', o === b)); });
  $('#draw').onclick = () => { $('#studio').hidden = false; $('#book').hidden = true; };
  $('#wipe').onclick = wipe;
  $('#shut').onclick = () => $('#studio').hidden = true;
  $('#alive').onclick = () => {
    if (!strokes) return;
    wake();
    const toy = { name: 'mine', scale: 1.15, frames: Doodle.cutout(pad), x: W / 2, y: H * .5, vx: rand(-300, 300), vy: -500, a: 0, va: rand(-4, 4), pop: 1, born: performance.now(), shown: true, p: rand(0, 9), drive: 0, shake: 0 };
    toys.push(toy); made.push(toy);
    if (made.length > 6) toys.splice(toys.indexOf(made.shift()), 1);
    wipe(); $('#studio').hidden = true; confetti(toy.x, toy.y, 50); tune([392, 494, 587, 784], .09); say("IT'S ALIVE", toy.x, toy.y - 90);
  };

  $('#secrets').onclick = () => {
    const book = $('#book'); book.hidden = !book.hidden; $('#studio').hidden = true;
    $('#list').innerHTML = Object.entries(COMBOS).map(([k, [name, hint]]) => `<li class="${found.has(k) ? 'got' : ''}">${found.has(k) ? name : '??? : ' + hint}</li>`).join('');
  };
  $('#closebook').onclick = () => $('#book').hidden = true;

  // thrown toys knock into each other
  function bump() {
    for (let i = 0; i < toys.length; i++) for (let j = i + 1; j < toys.length; j++) {
      const a = toys[i], b = toys[j];
      if (!active(a, i) || !active(b, j) || a === held || b === held || a.ride || b.ride || a.rideOn || b.rideOn) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = (size(a) + size(b)) * .3;
      if (d >= min) continue;
      const nx = dx / d, ny = dy / d, push = (min - d) * .5, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      a.x -= nx * push * .3; a.y -= ny * push * .3; b.x += nx * push * .3; b.y += ny * push * .3;
      if (rel > 120) { a.vx -= nx * rel * .8; a.vy -= ny * rel * .8; b.vx += nx * rel * .8; b.vy += ny * rel * .8; a.va -= 2; b.va += 2; a.pop = b.pop = .6; tone(rand(180, 320), .07, 'square', .05); }
    }
  }

  /* ---------- drag, throw, shake ---------- */
  let held = null, grab = { x: 0, y: 0, moved: 0, dir: 0, flips: 0, last: 0 };
  canvas.addEventListener('pointerdown', e => {
    wake();
    if (race) { if (race.t > 0) race.v += (W - size(race.car) * 1.6) * .075; return; }
    for (let i = toys.length - 1; i >= 0; i--) {
      const t = toys[i], r = size(t) * .44;
      if (active(t, i) && Math.abs(e.clientX - t.x) < r && Math.abs(e.clientY - t.y) < r) {
        held = t; t.drive = 0; t.vx = t.vy = 0; canvas.setPointerCapture(e.pointerId);
        grab = { x: t.x - e.clientX, y: t.y - e.clientY, moved: 0, dir: 0, flips: 0, last: performance.now() };
        return;
      }
    }
    if (e.clientY < 80) { swing = 1; tune([659, 784, 988], .07); return; }
    firework(e.clientX, e.clientY);
    if (scene === 'talk') next();
  });
  canvas.addEventListener('pointermove', e => {
    canvas.style.cursor = held ? 'grabbing' : toys.some((t, i) => active(t, i) && Math.hypot(e.clientX - t.x, e.clientY - t.y) < size(t) * .45) ? 'grab' : 'default';
    if (!held) return;
    const nx = e.clientX + grab.x, ny = e.clientY + grab.y, dx = nx - held.x, dy = ny - held.y, now = performance.now();
    const dt = Math.max(.008, (now - grab.last) / 1000); grab.last = now;
    grab.moved += Math.hypot(dx, dy);
    held.vx = held.vx * .5 + dx / dt * .5; held.vy = held.vy * .5 + dy / dt * .5;
    held.x = nx; held.y = ny; held.a = Math.max(-.5, Math.min(.5, held.vx * .0004));
    // quick back-and-forth = a shake
    const dir = Math.sign(dx);
    if (dir && Math.abs(dx) > 7) { if (grab.dir && dir !== grab.dir) grab.flips++; grab.dir = dir; }
    if (grab.flips >= 4) { grab.flips = 0; held.shake = 1; confetti(held.x, held.y, 26); say(pick(['hey!!', 'stoppp', 'dizzy...', 'wheee', 'aaaa']), held.x, held.y - size(held) * .5); tone(rand(300, 800), .12, 'square', .08); }
  });
  function drop(e) {
    if (!held) return;
    const t = held; held = null;
    if (performance.now() - grab.last > 90) t.vx = t.vy = 0;
    t.vx = Math.max(-1800, Math.min(1800, t.vx)); t.vy = Math.max(-1800, Math.min(1800, t.vy));
    t.va = t.vx * .004;
    if (grab.moved < 8 && e.type === 'pointerup') poke(t, e.clientX);
    else if (e.type === 'pointerup') { const o = partner(t); if (o) combo(t, o); }
  }
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  // shaking the phone itself rattles everything (where the browser allows it)
  let jolt = 0;
  addEventListener('devicemotion', e => {
    const a = e.acceleration; if (!a || Math.abs(a.x) + Math.abs(a.y) < 22 || performance.now() - jolt < 700) return;
    jolt = performance.now(); toys.forEach(t => { t.vx += rand(-700, 700); t.vy += rand(-800, 400); t.va += rand(-8, 8); });
  });

  /* ---------- skies and depth layers ---------- */
  const SKIES = { peach: [255, 225, 200, 255, 176, 150], blue: [30, 134, 255, 140, 228, 255], purple: [30, 12, 66, 98, 44, 140] };
  const sky = [...SKIES.peach];
  let layers = [], tiltX = 0, tiltY = 0, lookX = 0, lookY = 0, swing = 0, partied = false;
  const PAD = 50;   // spare edge so shifted layers never show a gap
  function layer(depth, paint) {
    const c = document.createElement('canvas'); c.width = (W + PAD * 2) * dpr; c.height = (H + PAD * 2) * dpr;
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.lineCap = g.lineJoin = 'round'; paint(g, W + PAD * 2, H + PAD * 2);
    return { c, depth };
  }
  function buildLayers() {
    layers = [
      layer(8, (g, w, h) => {   // far: little stars
        for (let i = 0; i < w * h / 14000; i++) {
          const x = rand(0, w), y = rand(0, h * .8), s = rand(3, 7);
          g.strokeStyle = i % 3 ? '#fff' : '#ffd23f'; g.lineWidth = 2; g.beginPath();
          g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke();
        }
      }),
      layer(20, (g, w, h) => {   // middle: clouds
        const n = Math.max(4, w / 260 | 0);
        for (let i = 0; i < n; i++) {
          const x = (i + rand(.2, .8)) * w / n, y = rand(.14, .62) * h, s = rand(22, 40);
          g.fillStyle = 'rgba(255,255,255,.38)'; g.beginPath();
          [[-1.3, .25, .7], [-.4, -.2, 1], [.6, 0, .85], [1.4, .3, .6]].forEach(([dx, dy, r]) => { g.moveTo(x + dx * s + r * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); });
          g.fill();
        }
      }),
      layer(40, (g, w, h) => {   // near: two rows of hills
        [[.84, 'rgba(53,168,90,.34)'], [.9, 'rgba(36,87,214,.3)']].forEach(([top, col], n) => {
          g.beginPath(); g.moveTo(0, h);
          for (let x = 0; x <= w + 40; x += 40) g.lineTo(x, h * top + Math.sin(x / 130 + n * 2) * 28 + rand(-3, 3));
          g.lineTo(w, h); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(29,27,26,.35)'; g.lineWidth = 3; g.stroke();
        });
      }),
    ];
  }
  function drawBackdrop(dt) {
    const mood = scene === 'candles' ? (lit ? 'purple' : 'blue') : scene === 'start' || scene === 'talk' || !partied ? 'peach' : 'blue';
    const k = Math.min(1, dt * 2.5);
    SKIES[mood].forEach((v, i) => sky[i] += (v - sky[i]) * k);
    const g = ctx.createLinearGradient(0, 0, 0, H), c = i => `rgb(${sky[i] | 0},${sky[i + 1] | 0},${sky[i + 2] | 0})`;
    g.addColorStop(0, c(0)); g.addColorStop(1, c(3));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(bg, 0, 0, W, H);
    lookX += (tiltX - lookX) * Math.min(1, dt * 6); lookY += (tiltY - lookY) * Math.min(1, dt * 6);
    layers.forEach(l => ctx.drawImage(l.c, -PAD + lookX * l.depth, -PAD + lookY * l.depth, W + PAD * 2, H + PAD * 2));
  }
  const clamp1 = v => Math.max(-1, Math.min(1, v));
  addEventListener('pointermove', e => { if (calm || e.pointerType !== 'mouse') return; tiltX = clamp1(1 - e.clientX / W * 2); tiltY = clamp1(1 - e.clientY / H * 2) * .5; });
  let restBeta = null;
  addEventListener('deviceorientation', e => {
    if (calm || e.gamma == null) return;
    if (restBeta === null) restBeta = e.beta;
    const turn = screen.orientation?.angle || 0, lr = e.gamma, fb = e.beta - restBeta;
    const [x, y] = turn === 90 ? [fb, -lr] : turn === 270 ? [-fb, lr] : [lr, fb];
    tiltX = clamp1(x / 25); tiltY = clamp1(y / 25) * .6;
  });
  async function askTilt() {   // iPhones only allow this from a tap
    try { if (!calm) await window.DeviceOrientationEvent?.requestPermission?.(); } catch {}
  }

  /* ---------- bunting and fireworks ---------- */
  function drawBunting(dt, t) {
    swing = Math.max(0, swing - dt * .6);
    const n = Math.max(7, W / 58 | 0), sag = i => 4 + Math.sin((i % 7) / 7 * Math.PI) * 24;
    ctx.strokeStyle = '#1d1b1a'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i <= n; i++) ctx[i ? 'lineTo' : 'moveTo'](i * W / n, sag(i));
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const w = W / n * .72;
      ctx.save(); ctx.translate((i + .5) * W / n, (sag(i) + sag(i + 1)) / 2);
      if (!calm) ctx.rotate(Math.sin(t * 1.4 + i) * .05 + Math.sin(t * 11 + i * .8) * .55 * swing);
      ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 1); ctx.lineTo(1, 32); ctx.closePath();
      ctx.fillStyle = COLORS[i % 5]; ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  let bursts = [];
  function firework(x, y, quiet) {
    if (bursts.length > 14) bursts.shift();
    bursts.push({ x, y, t: 0, c: pick(COLORS), d: pick(COLORS), r: rand(55, 95), a: rand(0, 6) });
    if (!quiet) { tone(rand(500, 900), .25, 'sine', .06, 0, 120); }
  }
  function drawFireworks(dt) {
    bursts = bursts.filter(b => (b.t += dt) < .9);
    bursts.forEach(b => {
      const p = calm ? .7 : 1 - (1 - b.t / .9) ** 3;
      ctx.save(); ctx.globalAlpha = 1 - (b.t / .9) ** 2; ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = b.a + i * Math.PI / 6, far = b.r * p * (i % 2 ? .7 : 1), near = far * .55, col = i % 2 ? b.d : b.c;
        const x = b.x + Math.cos(a) * far, y = b.y + Math.sin(a) * far + p * p * 14;
        for (const [width, ink] of [[9, '#fff'], [5, col]]) {
          ctx.lineWidth = width; ctx.strokeStyle = ink; ctx.beginPath();
          ctx.moveTo(b.x + Math.cos(a) * near, b.y + Math.sin(a) * near); ctx.quadraticCurveTo((b.x + x) / 2 + 4, (b.y + y) / 2 - 4, x, y); ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  /* ---------- candles ---------- */
  const cakeCtx = $('#cake canvas').getContext('2d');
  let lit = 31, mic = null, micTry = 0, cakeFrame = 0;
  function drawCake() {
    cakeCtx.clearRect(0, 0, 400, 400); cakeCtx.drawImage(frames('bigcake', lit)[cakeFrame], 0, 0, 400, 400);
  }
  setInterval(() => { if (scene === 'candles') { cakeFrame = calm ? 0 : (cakeFrame + 1) % 3; drawCake(); } }, 170);
  function hush() {   // cut the music so the mic hears him, not the song
    clearTimeout(songTimer);
    if (!ac) return;
    master.disconnect(); master = ac.createGain(); master.connect(ac.destination); master.gain.value = sound ? 1 : 0;
  }
  function stopMic() {
    micTry++;
    if (!mic) return;
    clearInterval(mic.timer); mic.source.disconnect(); mic.stream.getTracks().forEach(t => t.stop()); mic = null;
  }
  function candles() {
    show('candles'); hush(); lit = 31; drawCake();
    $('#cake').classList.remove('out'); $('#mic').hidden = false;
    $('#wish').textContent = 'make a wish, Charan'; $('#blowhint').textContent = 'blow into your mic, or tap the flames';
  }
  function putOut(i) {
    if (!(lit >> i & 1)) return;
    lit &= ~(1 << i); drawCake(); tone(500, .18, 'sine', .07, 0, 120);
    if (lit) return;
    stopMic(); $('#cake').classList.add('out'); $('#mic').hidden = true;
    $('#wish').textContent = 'yayyy!'; $('#blowhint').textContent = 'wish locked in.';
    for (let n = 0; n < 7; n++) setTimeout(() => { if (scene !== 'candles') return; firework(rand(.1, .9) * W, rand(.15, .6) * H); confetti(rand(.1, .9) * W, H * .35, 35, 480); }, n * 260);
    tune([523, 659, 784, 1047], .12);
    setTimeout(() => { if (scene === 'candles') { show('gift'); $('#download').focus({ preventScroll: true }); } }, 2800);
  }
  const nextLit = () => [0, 1, 2, 3, 4].find(i => lit >> i & 1);
  $('#cake').onclick = e => {
    wake(); if (!lit) return;
    const box = e.currentTarget.querySelector('canvas').getBoundingClientRect();
    let i = nextLit();
    if (e.detail) {   // real tap: take the lit candle nearest the finger
      const x = (e.clientX - box.left) / box.width * 224 - 12;
      for (let n = 0; n < 5; n++) if (lit >> n & 1 && Math.abs(60 + n * 20 - x) < Math.abs(60 + i * 20 - x)) i = n;
    }
    putOut(i);
  };
  $('#mic').onclick = async () => {
    wake(); stopMic(); const mine = micTry;
    const hint = $('#blowhint'), button = $('#mic');
    const fail = why => { hint.textContent = why + ' tap the flames instead.'; button.hidden = true; };
    if (!navigator.mediaDevices?.getUserMedia || !ac) return fail("the mic doesn't work in this browser.");
    button.hidden = true; hint.textContent = 'allow the mic...';
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { if (mine === micTry) fail(e.name === 'NotFoundError' ? 'no mic found.' : "couldn't use the mic."); return; }
    if (mine !== micTry || scene !== 'candles' || !lit) return stream.getTracks().forEach(t => t.stop());
    const source = ac.createMediaStreamSource(stream), ear = ac.createAnalyser(); ear.fftSize = 1024; source.connect(ear);
    const data = new Uint8Array(ear.fftSize);
    let ticks = 0, floor = 0, loud = 0;
    hint.textContent = 'shh, listening...';
    mic = { stream, source, timer: setInterval(() => {
      ear.getByteTimeDomainData(data);
      const level = Math.sqrt(data.reduce((s, v) => s + ((v - 128) / 128) ** 2, 0) / data.length);
      if (++ticks <= 12) { floor += level / 12; if (ticks === 12) hint.textContent = 'now BLOW! (or tap the flames)'; return; }
      loud = level > Math.min(.35, Math.max(.1, floor * 3 + .03)) ? loud + 1 : 0;
      if (loud >= 4) { loud = 1; putOut(nextLit()); }
    }, 50) };
  };

  /* ---------- frame ---------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    const t = now / 1000, boil = calm ? 0 : (now / 170 | 0) % 3;
    drawBackdrop(dt, t);
    if (disco > 0) {
      disco -= dt; const beat = disco * 2.3 | 0;
      ctx.globalAlpha = calm ? .15 : .32; ctx.fillStyle = COLORS[beat % 5]; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      if (beat !== ((disco + dt) * 2.3 | 0)) toys.forEach(o => { o.vy -= 180; o.va += rand(-4, 4); o.pop = 1; });
    }
    if (race) { runRace(dt); if (race) finishLine(); }
    drawBunting(dt, t);
    bump();
    const near = held && partner(held);
    if (near) { ctx.setLineDash([9, 9]); ctx.lineWidth = 4; ctx.strokeStyle = '#2457d6'; ctx.beginPath(); ctx.arc(near.x, near.y, size(near) * .55, t * 2, t * 2 + 6.28); ctx.stroke(); ctx.setLineDash([]); }
    toys.forEach((o, i) => {
      if (!active(o, i) || now < o.born) return;
      const half = size(o) * .42;
      if (o.ride) { o.x = o.ride.x; o.y = o.ride.y - size(o.ride) * .42; o.vx = o.vy = o.va = 0; o.a = o.ride.a; }
      else if (o.rideOn) { o.x = o.rideOn.x; o.y = o.rideOn.y - size(o.rideOn) * .7; o.vx = o.vy = 0; o.a = Math.sin(t * 2) * .1; }
      else if (o.fly > 0) { o.fly -= dt; o.y -= H * .9 * dt; o.x += rand(-4, 4); if (o.fly <= 0) { o.y = H + size(o); o.vy = -700; } }
      else if (o !== held && !(race && (o === race.car || o === race.f1))) {
        if (o.lift > 0) { o.lift -= dt; o.vy -= (gravity ? 1900 : 260) * dt; }
        if (gravity) o.vy += 1500 * dt;
        else if (!o.drive && !calm) { o.vx += Math.sin(t * .7 + o.p) * 9 * dt; o.vy += Math.cos(t * .9 + o.p) * 11 * dt; }
        if (!gravity && !o.drive && !(o.lift > 0) && o.fx) { o.vx += (o.fx * W - o.x) * .6 * dt; o.vy += (o.fy * H - o.y) * .6 * dt; }
        const drag = Math.exp(-dt * (o.drive ? .15 : gravity ? .5 : 1.3)); o.vx *= drag; o.vy *= drag;
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.drive) { // cars leave one side and roll back in from the other
          if (o.x > W + size(o)) o.x = -size(o); if (o.x < -size(o)) o.x = W + size(o);
          o.drive -= dt * .45; if (o.drive <= 0) { o.drive = 0; o.vx *= .2; }
        } else {
          if (o.x < half) { o.x = half; o.vx = Math.abs(o.vx) * .7; }
          if (o.x > W - half) { o.x = W - half; o.vx = -Math.abs(o.vx) * .7; }
        }
        if (o.y < half && o.vy < 0) { o.y = half; o.vy = Math.abs(o.vy) * .7; }
        if (o.y > H - half && o.vy >= 0) { o.y = H - half; o.vy = o.vy > 90 ? -o.vy * .6 : 0; if (gravity) { o.vx *= .92; o.va *= .8; } }
        o.va *= Math.exp(-dt * 1.6); o.a += o.va * dt;
        // settle upright again
        if (Math.abs(o.va) < 1) o.a += (Math.sin(t + o.p) * .08 - Math.atan2(Math.sin(o.a), Math.cos(o.a))) * dt * 2;
      }
      o.pop = Math.max(0, o.pop - dt * 3); o.shake = Math.max(0, o.shake - dt * 1.5);
      const grow = Math.min(1, (now - o.born) / 260), back = grow < 1 ? grow * (1 + Math.sin(grow * Math.PI) * .5) : 1;
      const s = size(o) * back * (1 + Math.sin(o.pop * Math.PI) * .18 + (o === held ? .08 : 0));
      ctx.save(); ctx.translate(o.x + (o.shake ? rand(-7, 7) * o.shake : 0), o.y); ctx.rotate(o.a);
      if (o.drive && o.vx < 0) ctx.scale(-1, 1);
      ctx.drawImage(o.frames[boil], -s / 2, -s / 2, s, s); ctx.restore();
    });
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t -= dt; if (b.t <= 0 || b.y > H + 20) { bits.splice(i, 1); continue; }
      b.vy += 700 * dt; b.vx *= .985; b.vy *= .985; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.w * .25 * Math.sin(b.a * 2), b.w, b.w * .5 * Math.sin(b.a * 2) + 1); ctx.restore();
    }
    drawFireworks(dt);
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.font = `${Math.max(22, S * .24)}px Marker, cursive`;
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i]; w.t -= dt; w.y -= 50 * dt; if (w.t <= 0) { words.splice(i, 1); continue; }
      ctx.save(); ctx.translate(Math.max(70, Math.min(W - 70, w.x)), Math.max(30, w.y)); ctx.rotate(w.a); ctx.globalAlpha = Math.min(1, w.t * 2.5);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.strokeText(w.text, 0, 0); ctx.fillStyle = w.c; ctx.fillText(w.text, 0, 0); ctx.restore();
    }
  }

  /* ---------- what gets said ---------- */
  const LINES = ['hey.', 'so... somebody got a year older today.', "and a boring 'hbd' text wasn't gonna cut it.", 'I got a surprise for you.'];
  let scene = 'start', step = 0, timer, lastTap = 0, rain;
  let from = 'gift';   // where the back button returns to
  function toToys(origin) {
    from = origin; clearTimeout(timer); show('toys');
    $('#back').textContent = origin === 'gift' ? 'back to the present' : 'go back';
  }
  function show(id) { scene = id; document.body.dataset.scene = id; if (id !== 'candles') stopMic(); document.querySelectorAll('.scene').forEach(s => s.hidden = s.id !== id); clearInterval(rain); }
  function talk() {
    const p = $('#line'); p.textContent = LINES[step];
    p.style.animation = 'none'; p.offsetWidth; p.style.animation = '';
    reveal(step === 0 ? 3 : 4); tone(440 + step * 110, .18, 'triangle', .14); tone(660 + step * 130, .2, 'triangle', .1, .1);
    clearTimeout(timer); timer = setTimeout(next, step ? 3000 : 1900);
  }
  function next() {
    if (performance.now() - lastTap < 350) return; lastTap = performance.now();
    clearTimeout(timer);
    if (++step < LINES.length) talk(); else party();
  }
  function party() {
    partied = true; show('party'); reveal(toys.length); song(); document.body.classList.add('partied'); count();
    let n = 0;
    $('#party h2').innerHTML = ['Happy', 'Birthday', 'Charan!'].reduce((html, word) =>
      html + `<span>${[...word].map(ch => `<b aria-hidden="true" style="color:${COLORS[n % 5]};animation-delay:${n * .045}s,${.8 + n++ * .09}s">${ch}</b>`).join('')}</span> `, '');
    const boom = () => confetti(rand(.1, .9) * W, rand(.15, .5) * H, 45, 480);
    for (let i = 0; i < 5; i++) setTimeout(boom, i * 220);
    rain = setInterval(boom, 2600);
  }
  const giftArt = Doodle.sticker('present', 0, 360), gc = $('#present canvas').getContext('2d');
  let gf = 0;
  setInterval(() => { if (scene === 'party') { gc.clearRect(0, 0, 360, 360); gc.drawImage(giftArt[gf = (gf + 1) % 3], 0, 0); } }, 170);
  gc.drawImage(giftArt[0], 0, 0);
  $('#present').onclick = () => {
    const p = $('#present'); if (p.classList.contains('going')) return;
    wake(); p.classList.add('going'); $('#poke').textContent = 'uh oh...';
    navigator.vibrate?.([60, 40, 80, 40, 120, 40, 220]);
    for (let i = 0; i < 14; i++) tone(110 + i * 28, .08, 'square', .1, i * .08);
    setTimeout(() => {
      const r = p.getBoundingClientRect(); confetti(r.x + r.width / 2, r.y + r.height / 2, 180, 800); tone(200, .35, 'square', .18, 0, 50);
      toys.forEach(t => { t.vx += (t.x - W / 2) * 1.8; t.vy += (t.y - H / 2) * 1.8; t.va += rand(-9, 9); });
      p.classList.remove('going'); $('#poke').textContent = "that's yours. tap it!";
      if (scene === 'party') candles();
    }, 1300);
  };

  $('#begin').onclick = async () => { wake(); await askTilt(); if (scene !== 'start') return; step = 0; lastTap = performance.now(); show('talk'); talk(); };
  $('#play').onclick = () => toToys('gift');
  $('#back').onclick = () => { race = null; show(from); if (from === 'talk') talk(); };
  $('#gravity').onclick = e => {
    wake(); gravity = !gravity; e.currentTarget.textContent = gravity ? 'float again' : 'drop everything';
    toys.forEach(t => { t.va += rand(-3, 3); if (!gravity) t.vy -= rand(250, 700); });
    tone(gravity ? 600 : 200, .4, 'sine', .1, 0, gravity ? 100 : 700);
  };
  $('#sound').onclick = e => {
    sound = !sound; wake(); e.currentTarget.textContent = sound ? 'sound: on' : 'sound: off';
    if (master) master.gain.value = sound ? 1 : 0;
  };
  $('#copy').onclick = async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText($('#download').href); b.textContent = 'copied!'; }
    catch { b.textContent = 'hold the red button to copy'; }
  };
  addEventListener('keydown', e => { if (scene === 'talk' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); } });
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 150); });

  layout(); reveal(5); requestAnimationFrame(frame);
})();
