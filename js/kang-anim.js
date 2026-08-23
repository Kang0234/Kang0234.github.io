/* ============================================================
   🎬 kang-anim.js — 前端高级丝滑交互动画（GSAP 3.12.5）
   1. 文章卡片 3D 高级出场（ScrollTrigger · y+rotateX+交替朝向+封面推拉镜头）
   2. Hero 头像鼠标视差（lerp 0.08 + requestAnimationFrame）
   3. START:DASH 卡片 3D 倾斜（PC 鼠标 / 手机陀螺仪）+ 信息页动画重放
   ── 兼容 pjax（pjax:complete 重新初始化）／prefers-reduced-motion／移动端禁用
   ── 只改 transform / opacity，不触发重排；不触碰评论区 DOM
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 运行条件判断 ---------- */
  var isMobile = window.matchMedia('(max-width: 768px)').matches;          // 移动端禁用
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; // 动效降级
  var hasGsap = typeof window.gsap !== 'undefined' &&
                typeof window.ScrollTrigger !== 'undefined';               // GSAP 是否加载成功

  // GSAP 未加载 / 用户偏好减少动效 → 直接跳过（页面内容保持默认可见，优雅降级）
  if (!hasGsap || reduceMotion) return;

  gsap.registerPlugin(ScrollTrigger);

  /* ============================================================
     1. 文章卡片高级出场动画（GSAP 3D 组合入场）
     选择器：.post-thumb 的父级文章容器 article.post-list-thumb
     组合：y 60 + rotationX 12° + 左右交替 rotationY ∓4°（制造交错纵深）
          + 封面图内部 zoom 1.18→1（推拉镜头感），transformPerspective 900 景深
     0.9s power3.out；左右交替错开 0.12s；once:true；移动端禁用
     播完 clearProps 清除内联 transform，不破坏 hover / 懒加载
     ============================================================ */
  function initCardEntrance() {
    if (isMobile) return;
    var cards = document.querySelectorAll('article.post-list-thumb');
    if (!cards.length) return;

    // 先清除旧实例（pjax 切换后重建时用）
    cards.forEach(function (card) { gsap.killTweensOf(card); });

    cards.forEach(function (card, i) {
      // 左右交替：偶数卡片立即入场，奇数卡片错开 0.12s；左右朝向交替
      var stagger = (i % 2 === 0) ? 0 : 0.12;
      var tilt = (i % 2 === 0) ? -4 : 4;
      // 封面图推拉镜头：内部 1.18 倍缩放到 1（与卡片入场同步，更有冲击力）
      var img = card.querySelector('.post-thumb img');
      if (img) {
        gsap.fromTo(img,
          { scale: 1.18 },
          { scale: 1, duration: 1.4, ease: 'power3.out', delay: stagger, clearProps: 'transform' }
        );
      }
      gsap.fromTo(card,
        { opacity: 0, y: 60, rotationX: 12, rotationY: tilt, transformPerspective: 900 },
        {
          opacity: 1, y: 0, rotationX: 0, rotationY: 0,
          duration: 0.9,
          ease: 'power3.out',
          delay: stagger,
          clearProps: 'transform', // 播完清掉内联 transform，保证 hover 缩放等 CSS 效果正常
          scrollTrigger: {
            trigger: card,
            start: 'top 85%',   // 卡片顶部进入视口 85% 处触发
            once: true          // 只播一次，播完保持正常态
          }
        }
      );
    });
    ScrollTrigger.refresh();
  }

  /* ============================================================
     2. Hero 头像鼠标视差（lerp 0.08 + rAF）
     头像跟随鼠标 +10px；对话框反方向 -6px；社交栏同方向 +4px
     只改 transform；鼠标移出缓慢归位；移动端禁用
     ============================================================ */
  function initHeroParallax() {
    if (isMobile) return;
    var hero = document.querySelector('.headertop');
    if (!hero) return;
    var avatar = hero.querySelector('.header-tou img');
    var desc = hero.querySelector('.header-info .hi-desc');
    var social = hero.querySelector('.top-social_v2');
    if (!avatar) return;

    // 关闭主题自带 transition（否则会和逐帧 lerp 打架，产生拖影）
    avatar.style.transition = 'none';
    if (desc) desc.style.transition = 'none';
    if (social) social.style.transition = 'none';

    var tx = 0, ty = 0;   // 当前插值位置
    var rx = 0, ry = 0;   // 目标位置（归一化 -1 ~ 1）
    var raf = null;

    function loop() {
      // lerp 缓动：每帧向目标靠近 8%
      tx += (rx - tx) * 0.08;
      ty += (ry - ty) * 0.08;
      avatar.style.transform = 'translate3d(' + (tx * 10).toFixed(2) + 'px,' + (ty * 10).toFixed(2) + 'px,0)';
      if (desc)  desc.style.transform   = 'translate3d(' + (-tx * 6).toFixed(2) + 'px,' + (-ty * 6).toFixed(2) + 'px,0)';
      if (social) social.style.transform = 'translate3d(' + (tx * 4).toFixed(2) + 'px,' + (ty * 4).toFixed(2) + 'px,0)';
      // 接近目标后停止渲染，节省 CPU
      if (Math.abs(rx - tx) > 0.001 || Math.abs(ry - ty) > 0.001) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = null;
      }
    }

    function onMove(e) {
      var rect = hero.getBoundingClientRect();
      // 鼠标相对 hero 中心归一化：中心为 0，左右/上下边缘为 ±1
      rx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ry = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      if (raf === null) raf = requestAnimationFrame(loop);
    }
    function onLeave() {
      rx = 0; ry = 0; // 归位
      if (raf === null) raf = requestAnimationFrame(loop);
    }

    hero.addEventListener('mousemove', onMove, { passive: true });
    hero.addEventListener('mouseleave', onLeave);
  }

  /* ============================================================
     3. START:DASH 卡片 3D 视差 + 信息页动画重放
     PC：鼠标在卡片内移动 → 3D 倾斜跟随 + 立刻重放 h3/p 滑入动画
     （信息页保持显示，不闪断）
     手机：陀螺仪(deviceorientation) 驱动同一套 3D 倾斜
     只改 transform；移动端陀螺仪、PC 鼠标；prefers-reduced-motion 跳过
     ============================================================ */
  var dashState = [];      // 卡片状态池（供循环/重放使用）
  var dashRaf = null;      // 倾斜 lerp 循环句柄

  function initStartDash() {
    // 清掉旧状态与循环（pjax 重建时）
    dashState = [];
    if (dashRaf !== null) { cancelAnimationFrame(dashRaf); dashRaf = null; }

    var cards = document.querySelectorAll('.top-feature-v2 .the-feature');
    if (!cards.length) return;

    cards.forEach(function (card, i) {
      var a = card.querySelector('a');
      var st = {
        card: card,          // 整卡：倾斜 + 命中检测
        a: a,                // 内层 <a>（仅内容）
        h3: card.querySelector('.info h3'),
        p: card.querySelector('.info p'),
        tx: 0, ty: 0,        // 当前 lerp 位置
        rx: 0, ry: 0,        // 目标位置（-1 ~ 1）
        last: -1,            // 上次重放时间戳（-1=尚未入场，首次做完整重放）
        active: false        // 是否在交互中
      };
      dashState.push(st);

      /* ---- PC 鼠标驱动（绑在整卡上，倾斜后依然可命中） ---- */
      card.addEventListener('mouseenter', function () {
        st.last = -1;                        // 重新进入 → 完整滑入
        card.classList.add('dash-active');   // JS 驱动信息页常显（不依赖 :hover）
      });
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        st.rx = ((e.clientX - r.left) / r.width) * 2 - 1;   // 左右 -1..1
        st.ry = ((e.clientY - r.top) / r.height) * 2 - 1;   // 上下 -1..1
        if (!st.active) {
          st.active = true;
          if (st.card) st.card.style.transition = 'none';  // 暂停卡片 CSS 过渡，避免和 lerp 打架
          ensureDashLoop();
        }
        // 信息页动画重放：首次进入完整滑入(±110%)；持续移动时轻量重放(±22%)，
        // 文字始终停留在卡片内可读，不会被拽出屏幕
        var now = Date.now();
        var full = st.last < 0;
        if (now - st.last > 220) {
          st.last = now;
          replayDashInfo(st, full);
        }
      });
      card.addEventListener('mouseleave', function () {
        st.rx = 0; st.ry = 0;                 // 缓慢归位到静态姿态
        st.active = false;
        card.classList.remove('dash-active'); // 信息页收回去
        if (st.card) st.card.style.transition = ''; // 恢复 CSS 过渡，归位顺滑
      });
    });

    /* ---- 手机陀螺仪驱动 ---- */
    if (isMobile && !reduceMotion && typeof DeviceOrientationEvent !== 'undefined') {
      function startGyro() {
        window.addEventListener('deviceorientation', function (e) {
          if (e.gamma == null) return;
          dashState.forEach(function (st) {
            if (!st.card) return;
            // gamma：左右 ±30° → rx；beta：前后(基准 45°) → ry
            st.rx = Math.max(-1, Math.min(1, (e.gamma || 0) / 30));
            st.ry = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 30));
            if (!st.active) {
              st.active = true;
              if (st.card) st.card.style.transition = 'none';
              ensureDashLoop();
            }
          });
        });
      }
      // iOS 13+ 需要用户手势授权
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        var once = function () {
          DeviceOrientationEvent.requestPermission().then(function (res) {
            if (res === 'granted') startGyro();
          }).catch(function () {});
          document.removeEventListener('touchstart', once);
        };
        document.addEventListener('touchstart', once, { passive: true });
      } else {
        startGyro();
      }
    }
  }

  function ensureDashLoop() {
    if (dashRaf === null) dashRaf = requestAnimationFrame(dashLoop);
  }

  function dashLoop() {
    var running = false;
    dashState.forEach(function (st) {
      var el = st.card;   // 整卡倾斜：边框/背景/阴影一起 3D 转动
      if (!el) return;
      // lerp 缓动 0.14
      st.tx += (st.rx - st.tx) * 0.14;
      st.ty += (st.ry - st.ty) * 0.14;
      var settled = Math.abs(st.rx - st.tx) < 0.004 && Math.abs(st.ry - st.ty) < 0.004;
      if (!st.active && settled) {
        // 完全归位：清掉内联 transform，恢复 CSS 原样（nth-child 微旋转）
        el.style.transform = '';
        return;
      }
      // 整卡 3D 倾斜：绕 Y 跟随左右、绕 X 跟随上下，最大 ±14°，轻微放大+浮起
      var lift = st.active ? -8 : 0;
      el.style.transform =
        'translateY(' + lift + 'px)' +
        'rotateY(' + (st.tx * 14).toFixed(2) + 'deg)' +
        'rotateX(' + (-st.ty * 14).toFixed(2) + 'deg)' +
        'scale3d(1.04, 1.04, 1.04)';
      // 高光跟随鼠标（CSS 变量驱动帧上的 ::after 光斑）
      st.card.style.setProperty('--kx', (((st.tx + 1) / 2) * 100).toFixed(1) + '%');
      st.card.style.setProperty('--ky', (((st.ty + 1) / 2) * 100).toFixed(1) + '%');
      if (!settled) running = true;
    });
    dashRaf = running ? requestAnimationFrame(dashLoop) : null;
  }

  /* 重放信息页入场：full=true 从 ±110% 完整滑入；false 从 ±22% 轻量重放
     （轻量重放保证文字始终可见；播完清内联 transform 交给 dash-active 接管） */
  function replayDashInfo(st, full) {
    if (!st.h3 || !st.p || reduceMotion) return;
    gsap.killTweensOf([st.h3, st.p]);
    // 动画期间关掉 CSS 过渡，避免和 GSAP 打架
    st.h3.style.transition = 'none';
    st.p.style.transition = 'none';
    var from = full ? 110 : 22;
    var dur = full ? 0.5 : 0.3;
    gsap.fromTo(st.h3, { xPercent: -from }, { xPercent: 0, duration: dur, ease: 'power3.out', clearProps: 'transform,transition' });
    gsap.fromTo(st.p, { xPercent: from }, { xPercent: 0, duration: dur, ease: 'power3.out', delay: 0.05, clearProps: 'transform,transition' });
  }

  /* ---------- 统一初始化入口 ---------- */
  function initAll() {
    initCardEntrance();
    initHeroParallax();
    initStartDash();
  }

  // 首次加载
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // 图片懒加载完成后高度可能变化，刷新 ScrollTrigger 定位
  window.addEventListener('load', function () {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });
  document.querySelectorAll('article.post-list-thumb img').forEach(function (img) {
    if (!img.complete) {
      img.addEventListener('load', function () { ScrollTrigger.refresh(); });
    }
  });

  /* ---------- pjax 页面切换后重新初始化 ----------
     主题使用 jquery.pjax，#page 内的文章卡片/startdash 会被替换；
     卡片入场 + startdash 3D 需重建（hero 在 #page 外，无需重建） */
  if (window.jQuery) {
    jQuery(document).on('pjax:complete', function () {
      // 清掉旧的 ScrollTrigger 与卡片补间，避免重复触发
      if (window.ScrollTrigger) {
        ScrollTrigger.getAll().forEach(function (t) { t.kill(); });
      }
      initCardEntrance();
      initStartDash();
      // 新卡片图片懒加载后再刷一次定位
      setTimeout(function () { ScrollTrigger.refresh(); }, 400);
    });
  }
})();
