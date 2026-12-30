/* Everything on screen is drawn here with a deliberately shaky "marker".
   Each doodle is drawn 3 times with different wobble, then flipped between,
   which gives that hand-animated flipbook jitter. */
const Doodle = (() => {
  const INK = '#1d1b1a', RED = '#ee4b3c', BLUE = '#2457d6', SUN = '#ffd23f', GREEN = '#35a85a', PINK = '#ff8fb1', SKY = '#8fd3ff', WHITE = '#fff', GREY = '#c9c7c2';
  let g, seed = 1;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const j = n => (r() - .5) * 2 * n;

  function shape(pts, fill, { close = true, w = 5 } = {}) {
    const trace = (amp, ox = 0, oy = 0) => {
      g.beginPath();
      const p = pts.map(([x, y]) => [x + j(amp) + ox, y + j(amp) + oy]);
      g.moveTo(...p[0]);
      for (let i = 1; i < p.length + (close ? 1 : 0); i++) {
        const [ax, ay] = p[i - 1], [bx, by] = p[i % p.length];
        g.quadraticCurveTo((ax + bx) / 2 + j(amp * 1.6), (ay + by) / 2 + j(amp * 1.6), bx, by);
      }
    };
    if (fill) { trace(1.5, 2.5, 2); g.fillStyle = fill; g.fill(); }   // colour slightly misses the lines
    g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round';
    g.lineWidth = w; trace(1.6); g.stroke();
    g.lineWidth = w * .3; trace(2.6); g.stroke();
  }
  const box = (x, y, w, h, fill, o) => shape([[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]], fill, o);
  const oval = (x, y, a, b, fill, o) => shape(Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * 6.283) * a * 1.03, y + Math.sin(i / 12 * 6.283) * b * 1.03]), fill, o);
  const line = (pts, w = 5) => shape(pts, null, { close: false, w });
  const dot = (x, y, s = 4) => { g.fillStyle = INK; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); };
  const wheel = (x, y, s) => { oval(x, y, s, s, INK); oval(x, y, s * .45, s * .45, GREY, { w: 3 }); };
  const star = (x, y, s, fill) => shape(Array.from({ length: 10 }, (_, i) => { const a = i * .628 - 1.571, d = i % 2 ? s * .46 : s; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }), fill);

  const art = {   // all drawn inside a 200 x 200 square
    piano() {
      box(30, 38, 140, 70, '#8a4b2a'); box(20, 104, 160, 44, WHITE); box(34, 148, 14, 36, '#8a4b2a'); box(152, 148, 14, 36, '#8a4b2a');
      for (let x = 43; x < 180; x += 23) line([[x, 108], [x, 146]], 3);
      [36, 59, 105, 128, 151].forEach(x => box(x, 104, 13, 26, INK, { w: 3 }));
      line([[60, 70], [78, 58], [96, 72]], 3); dot(58, 72, 6); dot(94, 74, 6);
    },
    car() {
      shape([[14, 132], [20, 104], [58, 98], [82, 68], [136, 70], [156, 98], [186, 108], [188, 140], [14, 142]], RED);
      shape([[88, 76], [108, 76], [108, 98], [70, 98]], SKY); shape([[118, 76], [134, 77], [146, 98], [118, 98]], SKY);
      line([[30, 118], [180, 120]], 9); wheel(52, 142, 24); wheel(150, 142, 24); dot(178, 114, 5);
    },
    f1() {
      box(8, 92, 24, 40, BLUE); box(12, 84, 34, 10, INK);
      shape([[30, 138], [34, 114], [72, 108], [88, 86], [106, 90], [110, 108], [186, 130], [188, 142]], BLUE);
      shape([[160, 142], [196, 138], [196, 152], [162, 152]], RED);
      oval(98, 98, 11, 11, SUN, { w: 4 }); line([[94, 98], [108, 96]], 4);
      wheel(50, 140, 26); wheel(148, 142, 24); line([[68, 126], [118, 128]], 6);
    },
    balloon(c) {
      line([[100, 130], [92, 146], [108, 162], [96, 190]], 3); oval(100, 72, 46, 58, c); shape([[92, 130], [108, 130], [100, 142]], c, { w: 3 });
      line([[76, 56], [82, 40], [94, 32]], 7);
    },
    cake(lit = true) {
      box(36, 112, 128, 60, PINK); box(52, 80, 96, 34, SUN);
      line([[36, 126], [52, 140], [70, 124], [88, 142], [106, 124], [124, 140], [142, 124], [164, 132]], 6);
      oval(100, 176, 82, 10, SKY);
      [74, 100, 126].forEach((x, i) => { box(x - 5, 52, 10, 28, [BLUE, GREEN, RED][i], { w: 3 }); if (lit) shape([[x, 26], [x + 8, 42], [x, 50], [x - 8, 42]], SUN, { w: 3 }); else line([[x, 50], [x - 5, 40], [x + 3, 32], [x - 2, 22]], 2); });
    },
    bigcake(mask = 31) {   // bit i set = candle i still lit
      oval(100, 182, 92, 11, SKY); box(30, 124, 140, 56, PINK); box(46, 90, 108, 36, SUN);
      line([[30, 138], [48, 154], [66, 136], [84, 156], [102, 136], [120, 154], [138, 136], [156, 154], [170, 140]], 6);
      [60, 80, 100, 120, 140].forEach((x, i) => {
        box(x - 4, 60, 8, 30, [BLUE, GREEN, RED, BLUE, GREEN][i], { w: 3 });
        if (mask >> i & 1) shape([[x, 32], [x + 8, 48], [x, 57], [x - 8, 48]], SUN, { w: 3 });
        else line([[x, 58], [x - 5, 48], [x + 3, 40], [x - 2, 30]], 2);
      });
    },
    guitar() {
      shape([[90, 20], [112, 20], [110, 34], [106, 36], [106, 96], [136, 108], [126, 134], [150, 160], [128, 188], [90, 190], [60, 170], [64, 144], [80, 128], [68, 106], [96, 96], [96, 36], [90, 34]], '#e8943a');
      oval(102, 136, 16, 16, INK); line([[98, 30], [99, 170]], 2); line([[104, 30], [106, 170]], 2); box(86, 164, 34, 10, '#8a4b2a', { w: 3 });
    },
    record() { oval(100, 100, 82, 82, INK); oval(100, 100, 60, 60, null, { w: 2 }); oval(100, 100, 32, 32, RED); dot(100, 100, 6); line([[46, 74], [62, 52], [84, 40]], 3); },
    pad() {
      shape([[54, 70], [146, 70], [180, 96], [190, 152], [166, 166], [136, 134], [64, 134], [34, 166], [10, 152], [20, 96]], BLUE);
      box(46, 94, 32, 11, WHITE, { w: 3 }); box(57, 83, 11, 32, WHITE, { w: 3 }); oval(138, 90, 9, 9, RED, { w: 3 }); oval(156, 106, 9, 9, SUN, { w: 3 }); oval(120, 106, 9, 9, GREEN, { w: 3 });
    },
    duck() {
      shape([[34, 112], [20, 90], [52, 104], [86, 108], [88, 66], [112, 46], [140, 56], [146, 76], [174, 84], [146, 98], [160, 130], [140, 164], [78, 170], [44, 148]], SUN);
      shape([[144, 76], [178, 84], [146, 97]], '#ff8c1a'); dot(124, 68, 5); line([[70, 128], [94, 146], [126, 134]], 4);
    },
    rocket() {
      shape([[100, 12], [128, 50], [132, 130], [68, 130], [72, 50]], WHITE); shape([[68, 96], [40, 146], [70, 136]], RED); shape([[132, 96], [160, 146], [130, 136]], RED);
      oval(100, 70, 17, 17, SKY); shape([[76, 134], [124, 134], [114, 164], [104, 150], [98, 188], [90, 152], [82, 166]], SUN); shape([[88, 14], [100, 12], [128, 50], [72, 50]], RED);
    },
    dice(n = 5) {
      box(42, 42, 116, 116, WHITE);
      const p = { 1: [[100, 100]], 2: [[70, 70], [130, 130]], 3: [[70, 70], [100, 100], [130, 130]], 4: [[70, 70], [130, 70], [70, 130], [130, 130]], 5: [[70, 70], [130, 70], [100, 100], [70, 130], [130, 130]], 6: [[70, 68], [130, 68], [70, 100], [130, 100], [70, 132], [130, 132]] };
      p[n].forEach(([x, y]) => dot(x, y, 10));
    },
    star() { star(100, 104, 80, SUN); dot(84, 100, 5); dot(116, 100, 5); line([[82, 120], [100, 132], [118, 120]], 4); },
    plane() { shape([[14, 92], [188, 40], [128, 168], [96, 126]], WHITE); line([[96, 126], [188, 40]], 4); shape([[96, 126], [92, 164], [112, 142]], GREY, { w: 3 }); },
    castle() {
      box(52, 106, 96, 72, GREY); [[28, 80], [142, 80]].forEach(([x, y]) => { box(x, y, 30, 98, GREY); shape([[x - 6, y], [x + 15, y - 40], [x + 36, y]], RED); });
      box(80, 74, 40, 34, GREY); shape([[74, 74], [100, 34], [126, 74]], BLUE); line([[100, 34], [100, 14]], 3); shape([[100, 14], [122, 20], [100, 28]], SUN, { w: 3 });
      shape([[86, 178], [86, 146], [100, 134], [114, 146], [114, 178]], '#8a4b2a');
    },
    present(lid) {
      box(42, 92, 116, 90, RED); box(88, 92, 24, 90, SUN);
      box(30, 66, 140, 30, RED); box(88, 66, 24, 30, SUN);
      shape([[100, 66], [62, 30], [46, 48], [66, 66]], SUN); shape([[100, 66], [138, 30], [154, 48], [134, 66]], SUN); oval(100, 62, 11, 9, SUN);
      dot(68, 134, 5); dot(134, 134, 5); line([[82, 160], [100, 170], [120, 160]], 4);
    },
  };

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  // returns 3 wobble frames with a cut-out sticker border
  function sticker(name, arg, size = 300) {
    return [0, 1, 2].map(f => {
      const c = canvas(size, size); g = c.getContext('2d'); seed = 11 + f * 977 + name.length * 131;
      const k = size / 224; g.setTransform(k, 0, 0, k, 12 * k, 12 * k); art[name](arg);
      const white = canvas(size, size), w = white.getContext('2d');
      w.drawImage(c, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#fff'; w.fillRect(0, 0, size, size);
      const out = canvas(size, size), o = out.getContext('2d'), b = size * .028;
      o.shadowColor = 'rgba(29,27,26,.28)'; o.shadowOffsetX = o.shadowOffsetY = size * .02;
      for (let a = 0; a < 6.28; a += .524) o.drawImage(white, Math.cos(a) * b, Math.sin(a) * b);
      o.shadowColor = 'transparent'; o.drawImage(c, 0, 0);
      return out;
    });
  }

  // turns a kid-style drawing into a wobbling sticker
  function cutout(src, size = 300) {
    return [0, 1, 2].map(f => {
      const white = canvas(size, size), w = white.getContext('2d');
      w.drawImage(src, 20, 20, size - 40, size - 40); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#fff'; w.fillRect(0, 0, size, size);
      const out = canvas(size, size), o = out.getContext('2d');
      o.translate(size / 2, size / 2); o.rotate((f - 1) * .025); o.translate(-size / 2, -size / 2);
      o.shadowColor = 'rgba(29,27,26,.28)'; o.shadowOffsetX = o.shadowOffsetY = 6;
      for (let a = 0; a < 6.28; a += .524) o.drawImage(white, Math.cos(a) * 9, Math.sin(a) * 9);
      o.shadowColor = 'transparent'; o.drawImage(src, 20, 20, size - 40, size - 40);
      return out;
    });
  }

  // squared notebook paper with grain, margin line and margin scribbles
  function paper(W, H, dpr, base) {
    const c = canvas(W * dpr, H * dpr); g = c.getContext('2d'); g.scale(dpr, dpr); seed = 5;
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(36,87,214,.14)'; g.lineWidth = 1;
    for (let x = 14; x < W; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + j(2), H); g.stroke(); }
    for (let y = 20; y < H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + j(2)); g.stroke(); }
    g.strokeStyle = 'rgba(238,75,60,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(44, 0); g.lineTo(46, H); g.stroke();
    for (let i = 0; i < W * H / 260; i++) { g.fillStyle = r() < .5 ? 'rgba(90,70,40,.08)' : 'rgba(255,255,255,.5)'; g.fillRect(r() * W, r() * H, 1.4, 1.4); }
    g.globalAlpha = .16;
    for (let i = 0; i < W * H / 42000; i++) {
      const x = r() * W, y = r() * H, s = 8 + r() * 12;
      if (i % 3 === 0) star(x, y, s, null);
      else if (i % 3 === 1) line([[x, y], [x + s, y - s], [x + s * 2, y], [x + s * 3, y - s]], 3);
      else { line([[x, y], [x, y - s * 2], [x + s, y - s * 1.6]], 3); oval(x - 4, y, 6, 4, INK, { w: 2 }); }
    }
    g.globalAlpha = 1;
    return c;
  }
  return { sticker, paper, cutout };
})();
