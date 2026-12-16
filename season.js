/* 节日气氛：按访客当天的日期自动换装，到日子出现、过了自动撤，不用每次上传。
   都很轻：飘落的小东西、标题下的一句问候、卡片上沿一串小灯。不挡内容、不闪；系统开了「减少动态」时只留静止的装饰。
   调试：地址后面加 ?season=xmas / newyear / cny / halloween / none 可以预览某个节日。 */
(function () {
  'use strict';

  // 春节是农历，逐年写明（公历 月, 日）
  var CNY = { 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11], 2033: [1, 31], 2034: [2, 19], 2035: [2, 8], 2036: [1, 28] };
  var DAY = 86400000;

  var SEASONS = {
    xmas: {
      zh: '圣诞快乐', en: 'Merry Christmas',
      lights: ['#ff6b5e', '#ffd98a', '#7fd39a'],
      fall: { kind: 'snow', count: 46, colors: ['#ffffff', '#e8f1ff'], speed: [14, 34], size: [1.4, 3.6], drift: 18 }
    },
    newyear: {
      zh: '新年快乐', en: 'Happy New Year',
      lights: ['#ffd98a', '#fff3c2', '#f1b860'],
      fall: { kind: 'spark', count: 30, colors: ['#ffe9a8', '#fff6d8', '#f1c36b'], speed: [-22, -8], size: [1.2, 2.6], drift: 10 }
    },
    cny: {
      zh: '新春快乐', en: 'Happy Lunar New Year',
      lights: ['#ff5a4d', '#ffd36b', '#ff5a4d'],
      fall: { kind: 'petal', count: 26, colors: ['#ff8d86', '#ffc2bd', '#ffd9a0'], speed: [18, 38], size: [3.2, 6], drift: 34 }
    },
    halloween: {
      zh: '万圣节快乐', en: 'Happy Halloween',
      lights: ['#ff9a3c', '#b58cff', '#ff9a3c'],
      fall: { kind: 'petal', count: 20, colors: ['#ff9a3c', '#d9722a', '#8f5cd6'], speed: [16, 34], size: [3.4, 6.4], drift: 40 }
    }
  };

  function between(d, m1, d1, m2, d2) {                     // 含头含尾；跨年的区间也行
    var a = m1 * 100 + d1, b = m2 * 100 + d2, x = (d.getMonth() + 1) * 100 + d.getDate();
    return a <= b ? (x >= a && x <= b) : (x >= a || x <= b);
  }
  function pick(now) {
    var c = CNY[now.getFullYear()];
    if (c) {
      var t = new Date(now.getFullYear(), c[0] - 1, c[1]).getTime(), n = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      if (n >= t - 7 * DAY && n <= t + 15 * DAY) return 'cny';   // 小年前后到元宵
    }
    if (between(now, 12, 10, 12, 26)) return 'xmas';
    if (between(now, 12, 27, 1, 3)) return 'newyear';
    if (between(now, 10, 24, 11, 1)) return 'halloween';
    return '';
  }

  var forced = /[?&]season=(xmas|newyear|cny|halloween|none)/.exec(location.search);
  var name = forced ? (forced[1] === 'none' ? '' : forced[1]) : pick(new Date());
  window.__season = { name: name, pick: pick };
  if (!name) return;
  var S = SEASONS[name], root = document.documentElement;
  root.setAttribute('data-season', name);

  // 标题下的一句问候
  var title = document.querySelector('.title');
  if (title) {
    var hi = document.createElement('p');
    hi.className = 'greet';
    hi.innerHTML = '<span class="l-zh"></span><span class="l-en"></span>';
    hi.children[0].textContent = S.zh; hi.children[1].textContent = S.en;
    title.appendChild(hi);
  }

  // 卡片上沿的一串小灯：一根垂下来的线，灯泡慢慢轮流亮一点
  Array.prototype.forEach.call(document.querySelectorAll('.shot'), function (shot, k) {
    var row = document.createElement('i'), n = 11;
    row.className = 'lights'; row.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < n; i++) {
      var b = document.createElement('b'), u = (i + 0.5) / n;
      b.style.left = (u * 100) + '%';
      b.style.top = (Math.sin(u * Math.PI) * 58 + (i % 2 ? 6 : 0)) + '%';   // 线中间垂得低一点
      b.style.color = S.lights[(i + k) % S.lights.length];
      b.style.animationDelay = (-(i * 0.9 + k * 1.3) % 6) + 's';
      row.appendChild(b);
    }
    shot.appendChild(row);
  });

  // 飘落的小东西：只画在第一屏，页面不在前台或第一屏滚出去就停
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = document.querySelector('.hero');
  if (reduce || !hero || !S.fall) return;
  var F = S.fall, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.className = 'fall'; cv.setAttribute('aria-hidden', 'true');
  hero.insertBefore(cv, hero.querySelector('.shade'));
  var W = 0, H = 0, dpr = 1, ps = [], last = 0, raf = 0, seen = true;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawn(p, fresh) {
    var up = F.speed[0] < 0;
    p.x = rnd(0, W); p.y = fresh ? rnd(0, H) : (up ? H + 8 : -8);
    p.r = rnd(F.size[0], F.size[1]); p.v = rnd(F.speed[0], F.speed[1]) * (0.6 + p.r / F.size[1] * 0.6);
    p.ph = rnd(0, 6.28); p.w = rnd(0.4, 1.1); p.rot = rnd(0, 6.28); p.sp = rnd(-0.9, 0.9);
    p.c = F.colors[(Math.random() * F.colors.length) | 0]; p.a = rnd(0.45, 0.95);
    return p;
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = hero.clientWidth; H = hero.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var want = Math.round(F.count * Math.min(1, Math.max(0.45, W / 1400)));
    while (ps.length < want) ps.push(spawn({}, true));
    ps.length = want;
  }
  function frame(t) {
    raf = 0;
    var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      p.y += p.v * dt; p.ph += p.w * dt; p.rot += p.sp * dt;
      var x = p.x + Math.sin(p.ph) * F.drift;
      if (p.y > H + 10 || p.y < -10) spawn(p, false);
      ctx.globalAlpha = F.kind === 'spark' ? p.a * (0.55 + 0.45 * Math.sin(p.ph * 2.2)) : p.a;
      ctx.fillStyle = p.c;
      if (F.kind === 'petal') {                              // 一片小叶／花瓣：会慢慢翻
        ctx.save(); ctx.translate(x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.ph)));
        ctx.beginPath(); ctx.moveTo(-p.r, 0); ctx.quadraticCurveTo(0, -p.r * 0.9, p.r, 0); ctx.quadraticCurveTo(0, p.r * 0.9, -p.r, 0); ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(x, p.y, p.r, 0, 6.2832); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  size(); kick();
  window.addEventListener('resize', size);
  document.addEventListener('visibilitychange', kick);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; kick(); }).observe(hero);
})();
