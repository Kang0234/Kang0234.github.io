/* ============================================================
   🌸 二次元图墙：瀑布流点击 → 太空HUD详情页
   左图 + 右上标题 + 下评论区（复用 kang-comments）
   ============================================================ */
(function () {
  function openDetail(src, title, id) {
    if (document.querySelector('.sat-detail-overlay')) return;
    var imgId = id || ('img-' + Math.random().toString(36).slice(2, 8));
    var overlay = document.createElement('div');
    overlay.className = 'sat-detail-overlay';
    overlay.innerHTML =
      '<div class="sat-detail">'
      + '<div class="sat-detail-left">'
      + '<img src="' + src + '" alt="' + title + '">'
      + '</div>'
      + '<div class="sat-detail-right">'
      + '<button class="sat-detail-close">&times;</button>'
      + '<div class="sat-detail-title">🖼 ' + title + '</div>'
      + '<div class="sat-detail-meta">[ 图墙作品 #' + imgId + ' ] · 点击图片放大 · 评论可互动</div>'
      + '<div class="sat-detail-comments" id="sat-comments-' + imgId + '">'
      + '<div class="kang-comments" data-path="/album/' + imgId + '"></div>'
      + '</div>'
      + '</div>'
      + '</div>';
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { overlay.classList.add('show'); });

    var cmtBox = document.getElementById('sat-comments-' + imgId);
    if (cmtBox && window.KangComments && KangComments.mount) {
      KangComments.mount(cmtBox.querySelector('.kang-comments'), { path: '/album/' + imgId });
    }

    var closeBtn = overlay.querySelector('.sat-detail-close');
    function close() {
      overlay.classList.remove('show');
      setTimeout(function () { overlay.remove(); document.body.style.overflow = ''; }, 300);
    }
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
  }

  // 委托点击：任何 .album-item 点击打开详情
  document.addEventListener('click', function (e) {
    var item = e.target.closest ? e.target.closest('.album-item') : null;
    if (!item) return;
    var src = item.getAttribute('data-src');
    var title = item.getAttribute('data-title') || '二次元图片';
    if (!src) return;
    // 生成唯一 id（用 src 哈希）
    var id = 'a' + Math.abs(src.split('/').pop().replace(/\D/g, '')) || 'x';
    openDetail(src, title, id);
  });

  window.KangAlbum = { openDetail: openDetail };
})();
