/* ============================================================
   🌸 自定义右键菜单（二次元贴纸风）
   功能：复制 / 粘贴 / 重新加载
   ============================================================ */
(function () {
  if (document.getElementById('kang-ctx')) return;
  var menu = document.createElement('div');
  menu.id = 'kang-ctx';
  menu.innerHTML =
    '<div class="kcx-head">🌸 小破站菜单</div>'
    + '<button type="button" class="kcx-item" data-act="copy"><i class="fa fa-copy"></i> 复制</button>'
    + '<button type="button" class="kcx-item" data-act="paste"><i class="fa fa-clipboard"></i> 粘贴</button>'
    + '<div class="kcx-sep"></div>'
    + '<button type="button" class="kcx-item" data-act="reload"><i class="fa fa-refresh"></i> 重新加载</button>';
  document.body.appendChild(menu);

  var visible = false;
  function show(x, y) {
    var mw = 170, mh = 190;
    var px = Math.min(x, window.innerWidth - mw - 8);
    var py = Math.min(y, window.innerHeight - mh - 8);
    menu.style.left = px + 'px';
    menu.style.top = py + 'px';
    menu.classList.add('show');
    visible = true;
  }
  function hide() {
    menu.classList.remove('show');
    visible = false;
  }

  // ---- 复制：优先选中文本，否则复制当前链接 ----
  function doCopy() {
    var sel = window.getSelection();
    var text = sel && sel.toString() ? sel.toString().trim() : '';
    if (!text) text = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash('✅ 已复制'); }, function () { flash('❌ 复制失败'); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); flash('✅ 已复制'); } catch (e) { flash('❌ 复制失败'); }
      document.body.removeChild(ta);
    }
  }

  // ---- 粘贴：写入当前聚焦的输入框 / 文本域 / 可编辑区 ----
  function doPaste() {
    var target = document.activeElement;
    var ok = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (!navigator.clipboard || !navigator.clipboard.readText) { flash('⚠️ 浏览器限制，无法直接粘贴'); return; }
    navigator.clipboard.readText().then(function (t) {
      if (!t) { flash('⚠️ 剪贴板为空'); return; }
      if (ok) {
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          var s = target.selectionStart || 0, e = target.selectionEnd || 0;
          target.value = target.value.slice(0, s) + t + target.value.slice(e);
          target.selectionStart = target.selectionEnd = s + t.length;
          target.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (target.isContentEditable) {
          document.execCommand('insertText', false, t);
        }
        flash('✅ 已粘贴');
      } else {
        // 无聚焦输入框：弹提示让用户知道（不主动写剪贴板）
        flash('⚠️ 请先点击输入框，再粘贴');
      }
    }, function () { flash('❌ 读取剪贴板被拒绝'); });
  }

  // ---- 操作反馈（菜单上方小气泡） ----
  var flashEl = null;
  function flash(msg) {
    if (!flashEl) {
      flashEl = document.createElement('div');
      flashEl.id = 'kcx-flash';
      document.body.appendChild(flashEl);
    }
    flashEl.textContent = msg;
    flashEl.classList.add('show');
    clearTimeout(flashEl._t);
    flashEl._t = setTimeout(function () { flashEl.classList.remove('show'); }, 1600);
  }

  document.addEventListener('contextmenu', function (e) {
    // 放行输入框的默认右键（保留原生复制/粘贴菜单），其余走自定义菜单
    var t = e.target;
    var isInput = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    if (isInput) return;
    e.preventDefault();
    show(e.clientX, e.clientY);
  });
  menu.addEventListener('click', function (e) {
    var btn = e.target.closest('.kcx-item');
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    if (act === 'copy') doCopy();
    else if (act === 'paste') doPaste();
    else if (act === 'reload') location.reload();
    hide();
  });
  document.addEventListener('click', function (e) {
    if (visible && !menu.contains(e.target)) hide();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
})();
