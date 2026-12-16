/* 三张游戏卡片上的小戏。各用自己游戏的图拆层实时拼；滚到才动，移上去（手机点一下）加快一拍；
   系统开了「减少动态」就不搭台，留静态图。不震屏、不闪白。 */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var DIR = 'cards/';
  var HOVER_SPEED = 1.7;                       // 移上去时快多少

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function easeOut(x) { x = clamp01(x); return 1 - (1 - x) * (1 - x); }
  function lerp(a, b, n) { return a + (b - a) * clamp01(n); }

  // 一个台子：ratio 是这出戏的画幅（宽/高），用 cover 的方式铺满卡片。
  function Stage(shot, ratio, bg) {
    var el = document.createElement('div');
    el.className = 'stage';
    el.style.aspectRatio = String(ratio);
    el.style.backgroundImage = 'url(' + DIR + bg + ')';
    shot.appendChild(el);
    var st = { el: el, shot: shot, ratio: ratio, W: 0, H: 0, t: 0, speed: 1, on: false };
    st.measure = function () {
      var w = shot.clientWidth, h = shot.clientHeight;
      if (w / h > ratio) { st.W = w; st.H = w / ratio; } else { st.H = h; st.W = h * ratio; }
      el.style.width = st.W + 'px'; el.style.height = st.H + 'px';
    };
    st.measure();
    return st;
  }
  // 一个演员：hf 是身高占台子高度的比例，fw/fh 是一格的宽高，frames 是横排几格。
  function actor(st, file, hf, fw, fh, frames) {
    var el = document.createElement('i');
    el.className = 'act';
    if (file) { el.style.backgroundImage = 'url(' + DIR + file + ')'; el.style.backgroundSize = ((frames || 1) * 100) + '% 100%'; }
    st.el.appendChild(el);
    return { el: el, hf: hf, ar: fw / fh, frames: frames || 1 };
  }
  // 放到台上：中心在 (cx, cy)（都是 0～1），显示第 f 格。
  function put(st, a, cx, cy, opacity, f, extra, scale) {
    a.el.style.opacity = opacity;
    if (!opacity) return;
    var h = a.hf * st.H * (scale || 1), w = h * a.ar;
    a.el.style.width = w + 'px'; a.el.style.height = h + 'px';
    if (a.frames > 1) a.el.style.backgroundPosition = ((f % a.frames) * 100 / (a.frames - 1)) + '% 0';
    a.el.style.transform = 'translate3d(' + (cx * st.W - w / 2) + 'px,' + (cy * st.H - h / 2) + 'px,0)' + (extra || '');
  }
  function once(t, t0, len, frames) { return t >= t0 && t < t0 + len ? Math.min(frames - 1, Math.floor((t - t0) / len * frames)) : -1; }

  /* ———— 万魔狩：猎人走进来，灰狼扑到，两刀砍翻，接着赶路 ———— */
  function hunter(shot) {
    var st = Stage(shot, 3 / 2, 'h_bg.jpg');
    var U = 0.44, FEET = 0.82, LOOP = 7;       // 猎人身高、脚线、一轮几秒
    var T = { stop: 2.0, wolfIn: 1.2, wolfStop: 2.05, hit1: 2.25, hit2: 2.85, len: 0.5, gone: 3.75, go: 3.9, out: 6.4 };
    var STOP_X = 0.36, WOLF_X = 0.62, IMPACT = 0.18;
    var k = U / 320;
    var wolf = actor(st, 'h_wolf_run.webp', 265 * k, 461, 265, 6), hurt = actor(st, 'h_wolf_hurt.webp', 287 * k, 461, 287, 6);
    var walk = actor(st, 'h_hunter_walk.webp', U, 260, 320, 6), atk = actor(st, 'h_hunter_atk.webp', 341 * k, 316, 341, 6);
    var slash = actor(st, 'h_slash.webp', 288 * k, 1, 1, 6), spark = actor(st, 'h_hitspark.webp', 240 * k, 1, 1, 6);
    function feet(a) { return FEET - a.hf / 2; }
    st.draw = function (t) {
      t %= LOOP;
      var uw = U / st.ratio;                    // 猎人身高换成横向比例
      var a1 = once(t, T.hit1, T.len, 6), a2 = once(t, T.hit2, T.len, 6), af = a1 >= 0 ? a1 : a2;
      var hx = t < T.stop ? lerp(-0.12, STOP_X, t / T.stop) : t < T.go ? STOP_X : lerp(STOP_X, 1.15, (t - T.go) / (T.out - T.go));
      var moving = t < T.stop || (t >= T.go && t < T.out);
      put(st, walk, hx, feet(walk), af < 0 && t < T.out ? 1 : 0, moving ? Math.floor(t * 9) : 0);
      put(st, atk, hx + uw * 0.08, feet(atk), af >= 0 ? 1 : 0, af);

      var i1 = T.hit1 + IMPACT, i2 = T.hit2 + IMPACT, wx = WOLF_X, wo = 0, wf = Math.floor(t * 10), pain = 0, tilt = 0, lift = 0, isHurt = false, sparkT = -1;
      if (t >= T.wolfIn && t < i1) { wo = 1; wx = lerp(1.2, WOLF_X, easeOut((t - T.wolfIn) / (T.wolfStop - T.wolfIn))); if (t > T.wolfStop) wf = 0; }
      else if (t >= i1 && t < i2) {
        var d1 = t - i1; wo = 1; sparkT = d1; isHurt = d1 < 0.3; pain = 1 - clamp01(d1 / 0.32);
        wx = WOLF_X + uw * (0.34 * easeOut(d1 / 0.16) - 0.14 * easeOut((d1 - 0.3) / 0.25));
        tilt = 13 * pain; lift = U * 0.05 * Math.sin(Math.PI * clamp01(d1 / 0.3)); wf = Math.floor(t * 5) % 2;
      } else if (t >= i2 && t < T.gone) {
        var d2 = t - i2, n = d2 / (T.gone - i2); sparkT = d2; isHurt = true; pain = 1 - clamp01(d2 / 0.4);
        wx = WOLF_X + uw * (0.2 + 0.62 * easeOut(n)); lift = U * 0.2 * Math.sin(Math.PI * clamp01(n * 1.1));
        tilt = 13 + 16 * easeOut(n); wo = 1 - clamp01((n - 0.45) / 0.55);
      }
      var lean = ' scaleX(-1)' + (tilt ? ' rotate(' + (-tilt) + 'deg)' : '');
      var glow = pain > 0 ? 'brightness(' + (1 + 0.45 * pain) + ') saturate(' + (1 + 1.3 * pain) + ')' : '';
      wolf.el.style.filter = glow; hurt.el.style.filter = glow;
      put(st, wolf, wx, feet(wolf) - lift, isHurt ? 0 : wo, wf, lean);
      put(st, hurt, wx, feet(hurt) - lift, isHurt ? wo : 0, 3, lean);
      put(st, spark, WOLF_X - uw * 0.26, FEET - U * 0.42, sparkT >= 0 && sparkT < 0.26 ? 1 : 0, Math.min(5, Math.floor(sparkT / 0.26 * 6)));
      var s1 = once(t, i1 - 0.04, 0.3, 6), s2 = once(t, i2 - 0.04, 0.3, 6);
      put(st, slash, WOLF_X - uw * 0.25, FEET - U * 0.5, s1 >= 0 || s2 >= 0 ? 1 : 0, s1 >= 0 ? s1 : s2, s2 >= 0 ? ' scaleY(-1)' : '');
    };
    return st;
  }

  /* ———— 最后一盏灯：小飞机在港口上空，影怪从海上飘来，被机枪打散 ———— */
  function lamp(shot) {
    var st = Stage(shot, 16 / 9, 'l_bg.jpg');
    var LOOP = 7.6, PLANE_X = 0.33, PLANE_H = 0.27, SHOT_GAP = 0.15, SHOT_SPEED = 1.5, SHOTS = 8;
    // 两只影怪：哪张图、身高、从哪飘到哪、几点进场、挨打的时刻（最后一下打散）
    var FOES = [
      { a: actor(st, 'l_fluff.webp', 0.36, 1, 1, 8), fps: 8, y: 0.36, x0: 1.16, x1: 0.74, t0: 0.2, t1: 1.6, hits: [1.9, 2.4, 2.9] },
      { a: actor(st, 'l_fast.webp', 0.20, 224, 84, 6), fps: 10, y: 0.60, x0: 1.2, x1: 0.72, t0: 3.6, t1: 4.8, hits: [5.0, 5.5] }
    ];
    var tower = actor(st, 'l_tower.webp', 0.56, 180, 480, 1), glass = actor(st, 'l_glass.webp', 0.56, 180, 480, 1);
    var shots = []; for (var i = 0; i < SHOTS; i++) { var s = actor(st, '', 0.008, 9, 1, 1); s.el.className += ' tracer'; shots.push(s); }
    var body = actor(st, 'l_plane.webp', PLANE_H, 240, 144, 1), scarf = actor(st, 'l_scarf.webp', PLANE_H, 240, 144, 4), prop = actor(st, 'l_prop.webp', PLANE_H * 88 / 144, 32, 88, 1);
    var burst = actor(st, 'l_burst.webp', 0.2, 1, 1, 1);
    function planeY(t) { return (t < 3.1 ? 0.40 : t < 3.9 ? lerp(0.40, 0.57, easeOut((t - 3.1) / 0.8)) : t < 6.2 ? 0.57 : lerp(0.57, 0.40, easeOut((t - 6.2) / 1.2))) + 0.012 * Math.sin(t * 2.4); }
    st.draw = function (t) {
      t %= LOOP;
      put(st, tower, 0.085, 0.60, 1, 0); put(st, glass, 0.085, 0.60, 0.55 + 0.45 * Math.sin(t * 1.7) * Math.sin(t * 1.7), 0);
      var py = planeY(t), pw = PLANE_H * 240 / 144 / st.ratio, tiltDeg = 2.2 * Math.sin(t * 2.4 + 1);
      var rot = ' rotate(' + tiltDeg + 'deg)';
      put(st, body, PLANE_X, py, 1, 0, rot); put(st, scarf, PLANE_X, py, 1, Math.floor(t * 10), rot);
      put(st, prop, PLANE_X + pw * 0.408, py + PLANE_H * 0.09, 0.75, 0, Math.floor(t * 30) % 2 ? ' scaleY(-1)' : '');
      var noseX = PLANE_X + pw * 0.46, used = 0, burstAt = null;
      FOES.forEach(function (f) {
        var last = f.hits[f.hits.length - 1], x = lerp(f.x0, f.x1, easeOut((t - f.t0) / (f.t1 - f.t0))), y = f.y + 0.015 * Math.sin(t * 3 + f.y * 9), o = t >= f.t0 && t < last + 0.5 ? 1 : 0, pain = 0, sc = 1;
        f.hits.forEach(function (h, n) {
          var d = t - h; if (d < 0) return;
          if (d < 0.3) { pain = 1 - d / 0.3; burstAt = { x: x - f.a.hf * f.a.ar / st.ratio * 0.38, y: y, d: d }; }
          x += 0.035 * (n === f.hits.length - 1 ? easeOut(d / 0.5) * 2.2 : easeOut(d / 0.12) - easeOut((d - 0.12) / 0.3));
        });
        if (t >= last) { var n2 = (t - last) / 0.5; o = 1 - clamp01(n2); sc = 1 - 0.35 * easeOut(n2); }
        f.a.el.style.filter = pain > 0 ? 'brightness(' + (1 + 0.5 * pain) + ')' : '';
        put(st, f.a, x, y, o, Math.floor(t * f.fps), '', sc);
        // 机枪：从第一下命中前一点开到最后一下，曳光弹飞到影怪跟前就没
        var fire0 = f.hits[0] - 0.45;
        for (var k = 0; fire0 + k * SHOT_GAP < last && used < SHOTS; k++) {
          var age = t - (fire0 + k * SHOT_GAP), sx = noseX + age * SHOT_SPEED;
          if (age >= 0 && sx < x - 0.05 && sx < 1.05) put(st, shots[used++], sx, py + PLANE_H * 0.16, 1, 0);
        }
      });
      for (; used < SHOTS; used++) shots[used].el.style.opacity = 0;
      if (burstAt) put(st, burst, burstAt.x, burstAt.y, 1 - burstAt.d / 0.3, 0, ' rotate(' + (burstAt.d * 200) + 'deg)', 0.6 + 0.6 * easeOut(burstAt.d / 0.3)); else burst.el.style.opacity = 0;
    };
    return st;
  }

  /* ———— 绝杀暗局：炮口对准一格，开炮，打空留坑、打中就把藏着的阵具炸出来 ———— */
  function seal(shot) {
    var st = Stage(shot, 3 / 2, 's_board.jpg');
    var G = { x0: 0.186, y0: 0.146, cw: 0.0789, ch: 0.0866 };     // 棋盘格子在图上的位置
    var LOOP = 8.4, FLY = 0.32, AIM = 0.55, MUZZLE = { x: 0.5, y: 0.79 };
    function cell(c, r) { return { x: G.x0 + (c + 0.5) * G.cw, y: G.y0 + (r + 0.5) * G.ch }; }
    // 藏着的阵具：图、占哪几格（从 c 起 n 格，在第 r 行）、一格图的宽高
    function piece(file, c, n, r, fw, fh) {
      var hf = n * G.cw * st.ratio * 1.05 / (fw / fh), a = actor(st, file, hf, fw, fh, 1);
      return { a: a, x: G.x0 + (c + n / 2) * G.cw, y: G.y0 + (r + 1) * G.ch - hf / 2 };
    }
    var P = { chariot: piece('s_piece-chariot-h.webp', 4, 3, 3, 433, 160), drum: piece('s_piece-drum-h.webp', 0, 3, 5, 490, 137), banner: piece('s_piece-banner-h.webp', 5, 2, 1, 267, 171) };
    var SHOTS = [ { t: 1.0, c: 2, r: 2 }, { t: 2.7, c: 5, r: 3, p: 'chariot' }, { t: 4.4, c: 1, r: 5, p: 'drum' }, { t: 6.1, c: 6, r: 1, p: 'banner' } ];
    SHOTS.forEach(function (s) { s.decal = actor(st, s.p ? 's_decal-hit.webp' : 's_decal-miss.webp', G.ch * (s.p ? 1.25 : 0.9), 1, 1, 1); });
    var mark = actor(st, 's_mark-sure.webp', G.ch * 1.05, 1, 1, 1), shell = actor(st, 's_fx-shell.webp', 0.13, 1, 1, 1), boom = actor(st, 's_explode.webp', 0.34, 1, 1, 6);
    var cannon = actor(st, 's_cannon-mine.webp', 0.36, 344, 500, 1);
    st.draw = function (t) {
      t %= LOOP;
      var fade = 1 - clamp01((t - (LOOP - 0.7)) / 0.5), aim = 0, recoil = 0, mk = 0, mc = null, sh = null, bm = null;
      SHOTS.forEach(function (s) {
        var c = cell(s.c, s.r), d = t - s.t, land = d - FLY;
        if (d >= -AIM && land < 0) { mk = clamp01((d + AIM) / 0.15); mc = c; aim = Math.atan2(c.x - MUZZLE.x, (MUZZLE.y - c.y) / st.ratio) * 180 / Math.PI * 0.45 * easeOut((d + AIM) / 0.25); }
        if (d >= 0 && d < 0.2) recoil = Math.sin(Math.PI * d / 0.2);
        if (d >= 0 && land < 0) sh = { x: lerp(MUZZLE.x, c.x, d / FLY), y: lerp(MUZZLE.y, c.y, d / FLY), ang: Math.atan2((c.y - MUZZLE.y) / st.ratio, c.x - MUZZLE.x) * 180 / Math.PI + 45 };
        if (land >= 0 && land < 0.5) bm = { c: c, f: Math.floor(land / 0.5 * 6), big: !!s.p };
        put(st, s.decal, c.x, c.y, land >= 0.08 ? fade * (s.p ? 0.95 : 0.8) : 0, 0);
        if (s.p) put(st, P[s.p].a, P[s.p].x, P[s.p].y, fade * clamp01((land - 0.12) / 0.35), 0);
      });
      if (mc) put(st, mark, mc.x, mc.y, mk, 0, '', 1 + 0.06 * Math.sin(t * 9)); else mark.el.style.opacity = 0;
      if (sh) put(st, shell, sh.x, sh.y, 1, 0, ' rotate(' + sh.ang + 'deg)'); else shell.el.style.opacity = 0;
      if (bm) put(st, boom, bm.c.x, bm.c.y - 0.03, 1, bm.f, '', bm.big ? 1 : 0.6); else boom.el.style.opacity = 0;
      cannon.el.style.transformOrigin = '50% 62%';
      put(st, cannon, MUZZLE.x, MUZZLE.y + 0.125 + 0.012 * recoil, 1, 0, ' rotate(' + aim + 'deg)');
    };
    return st;
  }

  var MAKE = { hunter: hunter, lamp: lamp, seal: seal }, stages = [], raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var any = false;
    stages.forEach(function (st) { if (!st.on) return; any = true; st.t += dt * st.speed; st.draw(st.t); });
    if (any) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var shot = e.target, st = shot.__stage;
      if (e.isIntersecting && !st) {                       // 第一次滚到才搭台、才去拿图
        st = shot.__stage = MAKE[shot.dataset.scene](shot); stages.push(st); st.draw(0);
        shot.classList.add('live');
        shot.addEventListener('pointerenter', function () { st.speed = HOVER_SPEED; });
        shot.addEventListener('pointerleave', function () { st.speed = 1; });
      }
      if (st) { st.on = e.isIntersecting; if (st.on) kick(); }
    });
  }, { rootMargin: '120px' });
  document.querySelectorAll('.shot[data-scene]').forEach(function (n) { io.observe(n); });
  window.addEventListener('resize', function () { stages.forEach(function (st) { st.measure(); st.draw(st.t); }); });
  window.__cards = { stages: stages, hold: function (name, t) { stages.forEach(function (st) { if (st.shot.dataset.scene === name) { st.on = false; st.t = t; st.draw(t); } }); } };
})();
