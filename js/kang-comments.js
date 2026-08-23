/**
 * kang0234 自建评论系统 v2 · 前端组件（账号系统版）
 * 功能：登录/自动注册弹窗、昵称锁定、回复、管理入口
 * 用法：<div id="kang-comments" data-path="/文章路径/"></div>
 */
(function () {
  'use strict';

  var CONFIG = {
    worker: 'https://comments.uyu.cc.cd',
    avatarBase: 'https://cravatar.cn/avatar/',
    defaultAvatar: '/image/avatar.jpg',
    adminUrl: 'https://comments.uyu.cc.cd/admin',
    siteKey: '0x4AAAAAAEEZt_u5vHWY-o10', // Cloudflare Turnstile Site Key
  };

  /* ============================================================
     🌐 全局 Turnstile（触发式预验证：打开登录/注册弹窗、聚焦评论框时才后台跑）
     拿到 token 后登录/注册/评论直接复用，避免"提交时才验证→超时"
     ============================================================ */
  var GLOBAL_TS = (function () {
    var widget = null;
    var token = '';
    var box = null;
    var warming = false;
    function init() {
      if (widget !== null || typeof window.turnstile === 'undefined') return;
      try {
        box = document.createElement('div');
        box.id = 'kang-global-ts';
        box.style.cssText = 'position:fixed;left:-9999px;top:0;width:300px;height:65px;opacity:0;pointer-events:none;overflow:hidden;z-index:-1';
        document.body.appendChild(box);
        widget = window.turnstile.render(box, {
          sitekey: CONFIG.siteKey, size: 'invisible', theme: 'light',
          callback: function (t) { token = t; },
          'expired-callback': function () { token = ''; },
          'error-callback': function () { token = ''; }
        });
        // invisible 模式：render 后主动 execute 触发自动验证（用户零操作）
        try { window.turnstile.execute(widget); } catch (e) { /* ignore */ }
      } catch (e) { /* ignore */ }
    }
    // 等待 turnstile 库就绪后渲染
    function ensureLibrary() {
      if (typeof window.turnstile !== 'undefined') { init(); return; }
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.defer = true;
      document.head.appendChild(s);
      var w = 0;
      (function wait() {
        if (typeof window.turnstile !== 'undefined') { init(); return; }
        if (w++ < 50) setTimeout(wait, 200);
      })();
    }
    // 触发式预热：用户开始交互（打开弹窗/聚焦评论框）时才加载并验证，不随页面加载
    function prewarm() {
      if (warming) return;
      warming = true;
      ensureLibrary();
    }
    // 获取 token：优先已就绪的全局 token，否则重新 execute 触发自动验证并等待
    function getToken(timeoutMs) {
      return new Promise(function (resolve) {
        if (token) { resolve(token); return; }
        if (!widget || typeof window.turnstile === 'undefined') { resolve(''); return; }
        // token 为空/已过期 → 重新 execute 触发 invisible 自动验证
        try { window.turnstile.reset(widget); window.turnstile.execute(widget); } catch (e) { /* ignore */ }
        var waited = 0;
        var timer = setInterval(function () {
          if (token) { clearInterval(timer); resolve(token); return; }
          try {
            var t = window.turnstile.getResponse(widget);
            if (t) { token = t; clearInterval(timer); resolve(t); return; }
          } catch (e) { /* ignore */ }
          if (waited >= (timeoutMs || 8000)) {
            clearInterval(timer); resolve('');
            try { window.turnstile.reset(widget); } catch (e) {}
          }
        }, 200);
      });
    }
    // 用完后重置全局 widget（token 单次有效，下一次登录/注册重新验证）
    function reset() {
      token = '';
      try { if (widget !== null && typeof window.turnstile !== 'undefined') window.turnstile.reset(widget); } catch (e) {}
    }

    /* ============================================================
       🔐 ALTCHA PoW 兜底：Turnstile 超时(默认10s) → 前端 WebWorker 算 SHA256
       返回 { type:'turnstile', token } 或 { type:'altcha', solution }
       ============================================================ */
    // 内联 WebWorker：SHA256 前导零搜索（PoW 只在浏览器 Worker，不在 CF Worker）
    function buildWorker() {
      var src = [
        // SHA-256 同步实现（精简）
        'function sha(str){var s=new TextEncoder().encode(str);function rotr(x,n){return (x>>>n)|(x<<(32-n));}',
        'var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];',
        'var h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];',
        'var l=s.length,b=l*8,pad=l+1;while(pad%64!==56)pad++;var e=new Uint8Array(pad+8);e.set(s);e[pad-1]=0x80;',
        'var dv=new DataView(e.buffer);dv.setUint32(pad+4,Math.floor(b/0x100000000));dv.setUint32(pad+8,b>>>0);',
        'var w=new Int32Array(64);for(var i=0;i<e.length;i+=64){for(var j=0;j<16;j++)w[j]=dv.getInt32(i+j*4);',
        'for(j=16;j<64;j++){var s0=rotr(w[j-15],7)^rotr(w[j-15],18)^(w[j-15]>>>3);var s1=rotr(w[j-2],17)^rotr(w[j-2],19)^(w[j-2]>>>10);w[j]=(w[j-16]+s0+w[j-7]+s1)|0;}',
        'var a=h[0],b0=h[1],c=h[2],d=h[3],e0=h[4],f=h[5],g=h[6],h0=h[7];',
        'for(j=0;j<64;j++){var S1=rotr(e0,6)^rotr(e0,11)^rotr(e0,25);var ch=(e0&f)^((~e0)&g);var t1=(h0+S1+ch+K[j]+w[j])|0;var S0=rotr(a,2)^rotr(a,13)^rotr(a,22);var maj=(a&b0)^(a&c)^(b0&c);var t2=(S0+maj)|0;h0=g;g=f;f=e0;e0=(d+t1)|0;d=c;c=b0;b0=a;a=(t1+t2)|0;}',
        'h[0]=(h[0]+a)|0;h[1]=(h[1]+b0)|0;h[2]=(h[2]+c)|0;h[3]=(h[3]+d)|0;h[4]=(h[4]+e0)|0;h[5]=(h[5]+f)|0;h[6]=(h[6]+g)|0;h[7]=(h[7]+h0)|0;}',
        'return h.map(function(x){return (x>>>0).toString(16).padStart(8,"0");}).join("");}',
        // PoW 搜索：找 number 使 sha(challenge+":"+number) 前缀零 >= zeros
        'onmessage=function(ev){var d=ev.data,ch=d.challenge,zeros=d.zeros,max=d.maxNumber;',
        'for(var n=0;n<=max;n++){var hsh=sha(ch+":"+n);var z=0;for(var k=0;k<hsh.length;k++){var hx=parseInt(hsh[k],16);if(hx===0){z+=4;}else{z+=4-Math.floor(Math.log2(hx));break;}}',
        'if(z>=zeros){postMessage({n:n,hash:hsh});return;}}postMessage({n:-1});};'
      ].join('');
      return new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
    }

    // 拉 ALTCHA challenge + WebWorker 计算 → 返回 solution 对象
    function solveAltcha() {
      return new Promise(function (resolve) {
        fetch('/api/altcha/challenge').then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok || !j.challenge) { resolve(null); return; }
          var c = j.challenge;
          var w = buildWorker();
          var timer = setTimeout(function () { try { w.terminate(); } catch (e) {} resolve(null); }, 20000);
          w.onmessage = function (ev) {
            clearTimeout(timer);
            try { w.terminate(); } catch (e) {}
            if (ev.data.n < 0) { resolve(null); return; }
            resolve({ algorithm: 'SHA-256', challenge: c.challenge, salt: c.salt, number: ev.data.n, signature: c.signature });
          };
          w.onerror = function () { clearTimeout(timer); resolve(null); };
          w.postMessage({ challenge: c.challenge, zeros: c.numberOfZeros || 14, maxNumber: c.maxNumber || 16777216 });
        }).catch(function () { resolve(null); });
      });
    }

    // 统一入口：仅 CF Turnstile（ALTCHA 兜底已移除）
    // Turnstile 正常几秒出 token；超时则返回 none（由调用方提示重试）
    function ensureToken(timeoutMs) {
      var tms = timeoutMs || 30000;
      return new Promise(function (resolve) {
        getToken(tms).then(function (tk) {
          if (tk) { resolve({ type: 'turnstile', token: tk }); return; }
          resolve({ type: 'none' });
        });
      });
    }

    return { getToken: getToken, reset: reset, ensureToken: ensureToken, prewarm: prewarm };
  })();

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(ts) {
    var d = new Date(ts), now = new Date(), diff = (now - d) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
    if (diff < 86400 && now.getDate() === d.getDate()) return Math.floor(diff / 3600) + ' 小时前';
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function html(text) {
    return esc(text).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function avatar(hash) { return hash ? CONFIG.avatarBase + hash + '?d=identicon' : CONFIG.defaultAvatar; }

  function getToken() { try { return localStorage.getItem('kc_token') || ''; } catch (e) { return ''; } }
  function setToken(t) { try { localStorage.setItem('kc_token', t); } catch (e) {} }
  function clearToken() { try { localStorage.removeItem('kc_token'); } catch (e) {} }

  function api(path, opt) {
    opt = opt || {};
    opt.headers = Object.assign({ 'Content-Type': 'application/json' }, opt.headers || {});
    var t = getToken();
    if (t) opt.headers['Authorization'] = 'Bearer ' + t;
    return fetch(CONFIG.worker + path, opt).then(function (r) { return r.json(); });
  }

  function init(el) {
    var path = el.getAttribute('data-path') || location.pathname;
    var me = null; // 当前用户
    el.classList.add('kc-root');
    el.innerHTML =
      '<div class="kc-panel">'
      + '<div class="kc-head">'
      + '<div class="kc-title">💬 评论 <span class="kc-title-note">期待你的小脚印</span></div>'
      + '<div class="kc-userbar"></div>'
      + '</div>'
      + '<form class="kc-form" autocomplete="off">'
      + '<div class="kc-login-hint" style="display:none"><i class="fa fa-lock"></i> 请登录后再发表评论</div>'
      + '<div class="kc-form-box">'
      + '<textarea class="kc-input kc-content" maxlength="1000" rows="4" placeholder="登录后即可评论～" required disabled></textarea>'
      + '<div class="kc-turnstile" style="position:absolute;left:-9999px;top:0;width:300px;height:65px;opacity:0;pointer-events:none;overflow:hidden"></div>'
      + '<div class="kc-verify-tip" style="display:none"><i class="fa fa-circle-o-notch fa-spin"></i> 正在过人机验证…</div>'
      + '<div class="kc-form-foot">'
      + '<button type="submit" class="kc-submit" disabled><i class="fa fa-paper-plane"></i> 发表评论</button>'
      + '</div>'
      + '</div>'
      + '<div class="kc-msg"></div>'
      + '</form>'
      + '</div>'
      + '<div class="kc-list"></div>';

    var msg = el.querySelector('.kc-msg');
    var userbar = el.querySelector('.kc-userbar');
    var textarea = el.querySelector('.kc-content');
    var submitBtn = el.querySelector('.kc-submit');
    var tsBox = el.querySelector('.kc-turnstile');
    var tsWidget = null;

    /* ---------- Turnstile 人机验证（隐形模式：不显示窗口，提交时自动执行） ---------- */
    var tsToken = '';
    var tsVerifying = false;
    function renderTs() {
      if (tsWidget !== null || !window.turnstile) return;
      try {
        tsWidget = window.turnstile.render(tsBox, {
          sitekey: CONFIG.siteKey, size: 'invisible', theme: 'light',
          callback: function (token) { tsToken = token; setVerifyTip(false); },
          'expired-callback': function () { tsToken = ''; },
          'error-callback': function () { tsToken = ''; setVerifyTip(false); },
          'timeout-callback': function () { tsToken = ''; setVerifyTip(false); }
        });
        // invisible 模式：render 后主动 execute 触发自动验证
        try { window.turnstile.execute(tsWidget); } catch (e) { /* ignore */ }
      } catch (e) {
        tsBox.innerHTML = '<span class="kc-ts-error">人机验证加载失败，请刷新重试</span>';
        setVerifyTip(false);
      }
    }
    function setVerifyTip(on) {
      var tip = el.querySelector('.kc-verify-tip');
      if (tip) tip.style.display = on ? 'flex' : 'none';
    }
    // 获取验证 token：render 后自动运行（Invisible 模式自动完成，Managed 模式用户点复选框）
    // 返回 Promise<token>，未就绪时最多等 8 秒
    // 人机验证：仅 CF Turnstile（ALTCHA 兜底已移除）→ 返回 {type, token}
    function execTurnstile() {
      return new Promise(function (resolve) {
        // 全局预验证：Turnstile 30 秒内拿到则用；超时返回 none
        GLOBAL_TS.ensureToken(30000).then(function (res) {
          if (res && res.type === 'turnstile' && res.token) { resolve({ type: 'turnstile', token: res.token }); return; }
          // 全局不可用时，退到本地 widget Turnstile（短等）
          if (!window.turnstile || tsWidget === null) { resolve({ type: 'none' }); return; }
          if (tsToken) { resolve({ type: 'turnstile', token: tsToken }); return; }
          setVerifyTip(true);
          var waited = 0;
          var timer = setInterval(function () {
            if (tsToken) { clearInterval(timer); setVerifyTip(false); resolve({ type: 'turnstile', token: tsToken }); return; }
            try {
              var t = window.turnstile.getResponse(tsWidget);
              if (t) { tsToken = t; clearInterval(timer); setVerifyTip(false); resolve({ type: 'turnstile', token: t }); return; }
            } catch (e) { /* ignore */ }
            if (waited >= 6000) {
              clearInterval(timer); setVerifyTip(false);
              try { window.turnstile.reset(tsWidget); } catch (e) {}
              resolve({ type: 'none' });
            }
          }, 200);
        });
      });
    }
    function loadTurnstile() {
      if (typeof window.turnstile !== 'undefined') { renderTs(); return; }
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      s.onerror = function () { tsBox.innerHTML = '<span class="kc-ts-error">人机验证加载失败，请刷新页面重试</span>'; };
      // 轮询等待 turnstile 就绪（不使用全局 onload 回调名，避免多实例冲突）
      var wait = 0;
      (function waitTs() {
        if (typeof window.turnstile !== 'undefined') { renderTs(); return; }
        if (wait++ < 40) setTimeout(waitTs, 200);
      })();
      document.head.appendChild(s);
    }
    // 触发式加载：页面加载不验证；用户聚焦评论框时才预热 Turnstile（后台跑，输入时 token 就绪）
    // 若用户不评论，则完全不加载 Turnstile，减少首屏开销
    textarea.addEventListener('focus', function () { GLOBAL_TS.prewarm(); loadTurnstile(); });

    function showMsg(text, isErr) {
      msg.textContent = text;
      msg.className = 'kc-msg' + (isErr ? ' kc-msg-err' : ' kc-msg-ok');
      msg.style.display = 'block';
      setTimeout(function () { msg.style.display = 'none'; }, 4000);
    }

    /* ---------- 用户状态条 ---------- */
    function renderUserbar() {
      if (!me) {
        userbar.innerHTML =
          '<button type="button" class="kc-login-btn"><i class="fa fa-user-circle-o"></i> 登录 / 注册</button>'
          + '<a class="kc-admin-link" href="' + CONFIG.adminUrl + '" target="_blank">管理后台</a>';
        textarea.disabled = true;
        textarea.placeholder = '登录后即可评论～';
        submitBtn.disabled = true;
        return;
      }
      userbar.innerHTML =
        '<span class="kc-me"><img class="kc-me-avatar" src="' + avatar(me.avatarHash) + '" onerror="this.src=\'' + CONFIG.defaultAvatar + '\'">'
        + '<b>' + esc(me.nickname) + '</b>'
        + (me.role === 'admin' ? '<em class="kc-admin-badge">管理员</em>' : '')
        + '<button type="button" class="kc-logout"><i class="fa fa-sign-out"></i> 退出</button></span>';
      textarea.disabled = false;
      textarea.placeholder = '写下你想说的话吧～';
      submitBtn.disabled = false;
    }

    /* ---------- 登录/注册弹窗 ---------- */
    function openModal() {
      if (document.querySelector('.kc-modal')) return;
      // 打开弹窗即后台预热 Turnstile（用户填表单时 token 就绪；Turnstile 卡住则提交时 ALTCHA 兜底）
      GLOBAL_TS.prewarm();
      var m = document.createElement('div');
      m.className = 'kc-modal';
      m.innerHTML =
        '<div class="kc-modal-card">'
        + '<button type="button" class="kc-modal-close">&times;</button>'
        + '<div class="kc-page kc-page-login">'
        + '<h3 class="kc-modal-title">🌸 登录</h3>'
        + '<input type="text" class="kc-input kc-l-nick" maxlength="20" placeholder="昵称">'
        + '<input type="password" class="kc-input kc-l-pw" placeholder="密码">'
        + '<div class="kc-l-turnstile" style="position:absolute;left:-9999px;top:0;width:300px;height:65px;opacity:0;pointer-events:none;overflow:hidden"></div>'
        + '<div class="kc-m-msg kc-l-msg"></div>'
        + '<button type="button" class="kc-submit kc-l-submit"><i class="fa fa-sign-in"></i> 登录</button>'
        + '<div class="kc-page-toggle" style="text-align:center;margin-top:14px"><button type="button" class="kc-to-register" style="background:none;border:none;color:#c23b7e;cursor:pointer;font-size:14px">没有账号？点击注册</button></div>'
        + '</div>'
        + '<div class="kc-page kc-page-register" style="display:none">'
        + '<h3 class="kc-modal-title">✨ 注册</h3>'
        + '<input type="email" class="kc-input kc-r-email" placeholder="邮箱（用于找回密码）">'
        + '<input type="text" class="kc-input kc-r-nick" maxlength="20" placeholder="昵称（注册后不可修改）">'
        + '<input type="password" class="kc-input kc-r-pw" placeholder="密码（至少 6 位）">'
        + '<div class="kc-r-turnstile" style="position:absolute;left:-9999px;top:0;width:300px;height:65px;opacity:0;pointer-events:none;overflow:hidden"></div>'
        + '<div class="kc-m-msg kc-r-msg"></div>'
        + '<button type="button" class="kc-submit kc-r-submit"><i class="fa fa-user-plus"></i> 注册并登录</button>'
        + '<div class="kc-page-toggle" style="text-align:center;margin-top:14px"><button type="button" class="kc-to-login" style="background:none;border:none;color:#c23b7e;cursor:pointer;font-size:14px">已有账号？去登录</button></div>'
        + '</div>'
        + '</div>';
      document.body.appendChild(m);

      var pageLogin = m.querySelector('.kc-page-login');
      var pageRegister = m.querySelector('.kc-page-register');
      function showLogin() { pageLogin.style.display = ''; pageRegister.style.display = 'none'; renderLoginTurnstile(); }
      function showRegister() { pageLogin.style.display = 'none'; pageRegister.style.display = ''; renderRegTurnstile(); }
      m.querySelector('.kc-to-register').addEventListener('click', showRegister);
      m.querySelector('.kc-to-login').addEventListener('click', showLogin);

      // 图形验证码已移除（改为 Turnstile + ALTCHA PoW 兜底，见下方 renderLoginTurnstile/ensureToken）
      var loginTsWidget = null;
      var loginTsToken = '';

      function renderLoginTurnstile() {
        if (loginTsWidget !== null || !window.turnstile) return;
        var box = m.querySelector('.kc-l-turnstile');
        if (!box) return;
        try {
        loginTsWidget = window.turnstile.render(box, {
          sitekey: CONFIG.siteKey, theme: 'light', size: 'invisible',
          callback: function (token) { loginTsToken = token; },
          'expired-callback': function () { loginTsToken = ''; },
          'error-callback': function () { loginTsToken = ''; }
        });
        // invisible 模式：主动 execute 触发自动验证
        try { window.turnstile.execute(loginTsWidget); } catch (e) { /* ignore */ }
        } catch (e) { box.innerHTML = '<span style="color:#e53935;font-size:13px">人机验证加载失败，请刷新页面</span>'; }
      }

      var regTsWidget = null;
      var regTsToken = '';

      function renderRegTurnstile() {
        if (regTsWidget !== null || !window.turnstile) return;
        try {
        regTsWidget = window.turnstile.render(m.querySelector('.kc-r-turnstile'), {
          sitekey: CONFIG.siteKey, theme: 'light', size: 'invisible',
          callback: function (token) { regTsToken = token; },
          'expired-callback': function () { regTsToken = ''; },
          'error-callback': function () { regTsToken = ''; }
        });
        // invisible 模式：主动 execute 触发自动验证
        try { window.turnstile.execute(regTsWidget); } catch (e) { /* ignore */ }
        } catch (e) { m.querySelector('.kc-r-turnstile').innerHTML = '<span style="color:#e53935;font-size:13px">人机验证加载失败，请刷新页面</span>'; }
      }
      if (typeof window.turnstile === 'undefined') {
        var _wait = 0;
        (function _waitTs() { if (typeof window.turnstile !== 'undefined') return; if (_wait++ < 40) setTimeout(_waitTs, 200); })();
      }

      var loginMsg = m.querySelector('.kc-l-msg');
      var regMsg = m.querySelector('.kc-r-msg');
      function setLoginMsg(t) { loginMsg.textContent = t; loginMsg.style.display = t ? 'block' : 'none'; }
      function setRegMsg(t) { regMsg.textContent = t; regMsg.style.display = t ? 'block' : 'none'; }
      function authSuccess(data) {
        setToken(data.token);
        me = { id: data.id, email: data.email, nickname: data.nickname, role: data.role };
        m.remove();
        renderUserbar();
      }

      function doLogin() {
        var n = m.querySelector('.kc-l-nick').value.trim();
        var p = m.querySelector('.kc-l-pw').value;
        if (!n) { setLoginMsg('请输入昵称'); return; }
        if (!p) { setLoginMsg('请输入密码'); return; }
        var btn = m.querySelector('.kc-l-submit');
        btn.disabled = true; btn.innerHTML = '<i class="fa fa-circle-o-notch fa-spin"></i> 验证中…';
        // 人机验证：仅 CF Turnstile（ALTCHA 兜底已移除）
        GLOBAL_TS.ensureToken(30000).then(function (v) {
          if (v && v.type === 'turnstile' && v.token) { loginTsToken = v.token; btn.innerHTML = '登录中…'; doLoginSubmit('turnstile'); return; }
          // 全局不可用 → 本地 widget
          var _waited = 0;
          (function _waitTs() {
            if (loginTsToken) { btn.innerHTML = '登录中…'; doLoginSubmit('turnstile'); return; }
            try { var _t = window.turnstile ? window.turnstile.getResponse(loginTsWidget) : ''; if (_t) { loginTsToken = _t; btn.innerHTML = '登录中…'; doLoginSubmit('turnstile'); return; } } catch (e) {}
            if (_waited++ >= 40) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-sign-in"></i> 登录'; setLoginMsg('人机验证超时，请重试'); return; }
            setTimeout(_waitTs, 200);
          })();
        });
        return;
        function doLoginSubmit() {
          var body = { nickname: n, password: p, turnstile: loginTsToken };
          api('/api/login', { method: 'POST', body: JSON.stringify(body) })
          .then(function (res) {
            btn.disabled = false; btn.innerHTML = '<i class="fa fa-sign-in"></i> 登录';
            if (!res.ok) { setLoginMsg(res.error || '登录失败'); GLOBAL_TS.reset(); if (window.turnstile && loginTsWidget !== null) window.turnstile.reset(loginTsWidget); return; }
            GLOBAL_TS.reset();
            authSuccess(res.data);
            showMsg('欢迎回来，' + res.data.nickname + '！🎉');
          })
          .catch(function () { btn.disabled = false; btn.innerHTML = '<i class="fa fa-sign-in"></i> 登录'; setLoginMsg('网络异常，请稍后再试'); });
        }
      }
      m.querySelector('.kc-l-submit').addEventListener('click', doLogin);
      m.querySelector('.kc-l-pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });

      function doRegister() {
        var email = m.querySelector('.kc-r-email').value.trim();
        var n = m.querySelector('.kc-r-nick').value.trim();
        var p = m.querySelector('.kc-r-pw').value;
        if (!email) { setRegMsg('请输入邮箱'); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setRegMsg('邮箱格式不正确'); return; }
        if (!n) { setRegMsg('请输入昵称'); return; }
        if (!p || p.length < 6) { setRegMsg('密码至少 6 位'); return; }
        var btn = m.querySelector('.kc-r-submit');
        btn.disabled = true; btn.innerHTML = '<i class="fa fa-circle-o-notch fa-spin"></i> 验证中…';
        // 人机验证：仅 CF Turnstile（ALTCHA 兜底已移除）
        GLOBAL_TS.ensureToken(30000).then(function (v) {
          if (v && v.type === 'turnstile' && v.token) { regTsToken = v.token; btn.innerHTML = '注册中…'; doRegisterSubmit(); return; }
          var _rwaited = 0;
          (function _rwaitTs() {
            if (regTsToken) { btn.innerHTML = '注册中…'; doRegisterSubmit(); return; }
            try { var _t = window.turnstile ? window.turnstile.getResponse(regTsWidget) : ''; if (_t) { regTsToken = _t; btn.innerHTML = '注册中…'; doRegisterSubmit(); return; } } catch (e) {}
            if (_rwaited++ >= 40) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-user-plus"></i> 注册并登录'; setRegMsg('人机验证超时，请重试'); return; }
            setTimeout(_rwaitTs, 200);
          })();
        });
        return;
        function doRegisterSubmit() {
          var body = { email: email, nickname: n, password: p, turnstile: regTsToken };
          api('/api/register', { method: 'POST', body: JSON.stringify(body) })
          .then(function (res) {
            btn.disabled = false; btn.innerHTML = '<i class="fa fa-user-plus"></i> 注册';
            if (!res.ok) { setRegMsg(res.error || '注册失败'); GLOBAL_TS.reset(); if (window.turnstile && regTsWidget !== null) window.turnstile.reset(regTsWidget); return; }
            GLOBAL_TS.reset();
            setRegMsg('✅ 验证邮件已发送至 ' + email + '，请查收并点击链接完成验证');
            setTimeout(function () {
              showLogin();
              setLoginMsg('请先查收邮箱完成验证，再登录');
            }, 2000);
          })
          .catch(function () { btn.disabled = false; btn.innerHTML = '<i class="fa fa-user-plus"></i> 注册'; setRegMsg('网络异常，请稍后再试'); });
        }
      }
      m.querySelector('.kc-r-submit').addEventListener('click', doRegister);
      m.querySelector('.kc-r-pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') doRegister(); });

      m.querySelector('.kc-modal-close').addEventListener('click', function () { m.remove(); });
      m.addEventListener('click', function (e) { if (e.target === m) m.remove(); });

      setTimeout(function () { m.querySelector('.kc-l-nick').focus(); }, 50);
    }

    userbar.addEventListener('click', function (e) {
      if (e.target.closest('.kc-login-btn')) openModal();
      if (e.target.closest('.kc-logout')) {
        api('/api/logout', { method: 'POST' }).catch(function () {});
        clearToken(); me = null; renderUserbar();
      }
    });

    /* ---------- 加载评论 ---------- */
    function loadComments() {
      fetch(CONFIG.worker + '/api/comments?path=' + encodeURIComponent(path))
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.ok) { el.querySelector('.kc-list').innerHTML = '<div class="kc-empty kc-error">😢 评论加载失败，请稍后再试</div>'; return; }
          renderList(res.data || []);
        })
        .catch(function () { el.querySelector('.kc-list').innerHTML = '<div class="kc-empty kc-error">😢 评论加载失败，请稍后再试</div>'; });
    }

    function renderList(list) {
      var wrap = el.querySelector('.kc-list');
      if (!list.length) { wrap.innerHTML = '<div class="kc-empty">🫧 还没有评论，来抢个沙发吧～</div>'; return; }
      var byId = {};
      list.forEach(function (c) { byId[c.id] = c; });
      var out = '';
      list.forEach(function (c) {
        var replyName = c.reply_to && byId[c.reply_to] ? byId[c.reply_to].nickname : '';
        out += '<div class="kc-item" data-id="' + c.id + '">'
          + '<img class="kc-avatar" src="' + avatar(c.avatarHash) + '" alt="' + esc(c.nickname) + '" onerror="this.src=\'' + CONFIG.defaultAvatar + '\'">'
          + '<div class="kc-body">'
          + '<div class="kc-meta"><span class="kc-name">' + esc(c.nickname) + '</span>'
          + '<span class="kc-time">' + fmt(c.created_at) + '</span></div>'
          + '<div class="kc-content">' + (replyName ? '<span class="kc-reply-tag">回复 @' + esc(replyName) + '</span> ' : '') + html(c.content) + '</div>'
          + '<div class="kc-actions"><a href="javascript:;" class="kc-reply-btn" data-id="' + c.id + '" data-name="' + esc(c.nickname) + '"><i class="fa fa-reply"></i> 回复</a></div>'
          + '</div></div>';
      });
      wrap.innerHTML = out;
    }

    /* ---------- 提交评论 ---------- */
    var submitLock = false;
    el.querySelector('.kc-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!me) { showLoginHint(); openModal(); return; }
      var content = textarea.value.trim();
      if (!content) { showMsg('评论内容不能为空～', true); return; }
      if (submitLock) return;
      var btn = submitBtn;
      // 发送键转圈（验证中）
      btn.disabled = true; btn.innerHTML = '<i class="fa fa-circle-o-notch fa-spin"></i> 提交中…';
      // 隐形验证：仅 CF Turnstile（ALTCHA 兜底已移除）
      execTurnstile().then(function (v) {
        if (!v || v.type === 'none') {
          btn.disabled = false; btn.innerHTML = '<i class="fa fa-paper-plane"></i> 发表评论';
          showMsg('人机验证未通过，请重试～', true);
          return;
        }
        var body = { path: path, content: content, reply_to: el.getAttribute('data-reply') ? parseInt(el.getAttribute('data-reply')) : null, turnstile: v.token };
        submitLock = true;
        api('/api/comments', { method: 'POST', body: JSON.stringify(body) }).then(function (res) {
          submitLock = false;
          btn.disabled = false; btn.innerHTML = '<i class="fa fa-paper-plane"></i> 发表评论';
          if (!res.ok) { showMsg(res.error || '提交失败', true); GLOBAL_TS.reset(); if (window.turnstile && tsWidget !== null) window.turnstile.reset(tsWidget); return; }
          showMsg('评论成功啦！🎉');
          el.setAttribute('data-reply', '');
          textarea.value = '';
          GLOBAL_TS.reset();
          if (window.turnstile && tsWidget !== null) window.turnstile.reset(tsWidget);
          loadComments();
        }).catch(function () {
          submitLock = false;
          btn.disabled = false; btn.innerHTML = '<i class="fa fa-paper-plane"></i> 发表评论';
          showMsg('网络异常，请稍后再试', true);
        });
      });
    });
    // 未登录提示（右下角"请登录"角标）
    var loginHint = el.querySelector('.kc-login-hint');
    function showLoginHint() {
      if (!loginHint) return;
      loginHint.style.display = 'block';
      setTimeout(function () { loginHint.style.display = 'none'; }, 2600);
    }

    /* ---------- 回复 ---------- */
    el.addEventListener('click', function (e) {
      var btn = e.target.closest('.kc-reply-btn');
      if (!btn) return;
      if (!me) { openModal(); return; }
      el.setAttribute('data-reply', btn.getAttribute('data-id'));
      var note = el.querySelector('.kc-title-note');
      note.textContent = '回复 @' + btn.getAttribute('data-name') + '（点击取消）';
      note.style.cursor = 'pointer';
      note.onclick = function () {
        el.setAttribute('data-reply', '');
        note.textContent = '期待你的小脚印';
        note.onclick = null;
      };
      textarea.focus();
    });

    /* ---------- 启动：检查登录态 ---------- */
    api('/api/me').then(function (res) {
      if (res.ok) me = res.data;
      renderUserbar();
      loadComments();
    }).catch(function () { renderUserbar(); loadComments(); });
  }

  function boot() {
    document.querySelectorAll('#kang-comments, .kang-comments').forEach(function (el) {
      if (!el.getAttribute('data-kc-init')) {
        el.setAttribute('data-kc-init', '1');
        init(el);
      }
    });
  }
  // 暴露 mount：供动态创建的元素（如土星图墙详情弹窗）挂载评论区
  function mount(el, opts) {
    if (!el) return;
    if (opts && opts.path) el.setAttribute('data-path', opts.path);
    if (!el.getAttribute('data-kc-init')) {
      el.setAttribute('data-kc-init', '1');
      init(el);
    }
  }
  window.KangComments = window.KangComments || {};
  window.KangComments.mount = mount;
  window.KangComments.boot = boot;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
