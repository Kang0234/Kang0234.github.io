/* ============================================================
   🎄 粒子圣诞树图墙 · Three.js
   200 张图片作为粒子螺旋分布在圣诞树表面
   粒子绕树流动 + 树顶星星 + 雪花飘落 + 星空
   点击粒子 → 太空 HUD 详情页(左图/右上标题/下评论区)
   ============================================================ */
(function () {
  var CONTAINER = document.getElementById('saturn-stage');
  if (!CONTAINER || typeof THREE === 'undefined') return;

  // ---------- 图片列表（200 竖图） ----------
  var IMAGES = [];
  for (var i = 1; i <= 200; i++) {
    var num = String(i).padStart(3, '0');
    IMAGES.push({ src: '/images/gallery-webp/img-' + num + '.webp', title: '二次元插画 · ' + i, id: 'img-' + num });
  }

  // ---------- 场景初始化 ----------
  var W = CONTAINER.clientWidth, H = CONTAINER.clientHeight;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(50, W / H, 1, 4000);
  camera.position.set(0, 45, 260);
  camera.lookAt(0, 110, 0);

  var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  CONTAINER.appendChild(renderer.domElement);

  // ---------- 星空背景 ----------
  var starGeo = new THREE.BufferGeometry();
  var starCount = 1200;
  var starPos = new Float32Array(starCount * 3);
  for (var s = 0; s < starCount; s++) {
    starPos[s * 3] = (Math.random() - 0.5) * 2200;
    starPos[s * 3 + 1] = (Math.random() - 0.5) * 1400;
    starPos[s * 3 + 2] = (Math.random() - 0.5) * 2200 - 300;
  }
  starGeo.addAttribute('position', new THREE.BufferAttribute(starPos, 3));
  var starMat = new THREE.PointsMaterial({ color: 0xaaccff, size: 1.6, transparent: true, opacity: 0.75 });
  scene.add(new THREE.Points(starGeo, starMat));

  // ---------- 灯光 ----------
  scene.add(new THREE.AmbientLight(0x3355aa, 0.8));
  var keyLight = new THREE.DirectionalLight(0xffeedd, 1.1);
  keyLight.position.set(300, 400, 300);
  scene.add(keyLight);
  var rimLight = new THREE.DirectionalLight(0x88ccff, 0.5);
  rimLight.position.set(-250, 150, -250);
  scene.add(rimLight);

  // ---------- 树组 ----------
  var treeGroup = new THREE.Group();
  scene.add(treeGroup);

  // 树干（棕色圆柱）
  var trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(10, 14, 50, 16),
    new THREE.MeshLambertMaterial({ color: 0x7a4a2b })
  );
  trunk.position.y = 22;
  treeGroup.add(trunk);

  // 树顶星星（金色）
  var starMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(7, 0),
    new THREE.MeshLambertMaterial({ color: 0xffd700, emissive: 0xffaa00, emissiveIntensity: 0.8 })
  );
  starMesh.position.y = 218;
  treeGroup.add(starMesh);

  // 树顶星光（点光源）
  var starGlow = new THREE.PointLight(0xffd700, 1.4, 160);
  starGlow.position.y = 218;
  treeGroup.add(starGlow);

  // ---------- 图片粒子：螺旋分布在圣诞树表面 ----------
  var particles = [];
  var TREE_HEIGHT = 200;      // 树高（树干顶 50 → 树顶 218）
  var TREE_RADIUS = 95;       // 底部半径
  var SPIRALS = 6;            // 螺旋圈数

  var texLoader = new THREE.TextureLoader();
  for (var p = 0; p < IMAGES.length; p++) {
    var img = IMAGES[p];
    var mat = new THREE.SpriteMaterial({
      map: texLoader.load(img.src),
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    var sprite = new THREE.Sprite(mat);
    var t = p / IMAGES.length;              // 0 底 → 1 顶
    var angle = p * (Math.PI * 2 * SPIRALS) / IMAGES.length;
    // 圆锥半径：底部大、顶部小（加轻微随机形成蓬松感）
    var r = TREE_RADIUS * (1 - t) * (0.75 + Math.random() * 0.35);
    var y = 50 + t * TREE_HEIGHT;
    sprite.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    var size = 22 + Math.random() * 10;
    sprite.scale.set(size, size, 1);
    sprite.userData = {
      baseR: r, baseY: y, baseAngle: angle,
      speed: 0.5 + Math.random() * 0.6,
      bobSpeed: 1 + Math.random() * 1.5,
      bobPhase: Math.random() * Math.PI * 2,
      img: img
    };
    treeGroup.add(sprite);
    particles.push(sprite);
  }

  // ---------- 雪花粒子（飘落） ----------
  var snowGeo = new THREE.BufferGeometry();
  var snowCount = 400;
  var snowPos = new Float32Array(snowCount * 3);
  for (var sn = 0; sn < snowCount; sn++) {
    snowPos[sn * 3] = (Math.random() - 0.5) * 600;
    snowPos[sn * 3 + 1] = Math.random() * 300;
    snowPos[sn * 3 + 2] = (Math.random() - 0.5) * 600;
  }
  snowGeo.addAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  var snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, transparent: true, opacity: 0.7 });
  var snow = new THREE.Points(snowGeo, snowMat);
  scene.add(snow);
  var snowSpeeds = new Float32Array(snowCount);
  for (var spd = 0; spd < snowCount; spd++) snowSpeeds[spd] = 0.4 + Math.random() * 0.8;

  // ---------- 地面光环（圣诞氛围） ----------
  var groundGlow = new THREE.Mesh(
    new THREE.RingGeometry(60, 130, 48),
    new THREE.MeshBasicMaterial({ color: 0x44aaff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.5;
  scene.add(groundGlow);

  // ---------- 交互 ----------
  var raycaster = new THREE.Raycaster();
  var mouse = new THREE.Vector2();
  var hovered = null;
  var raf = 0;

  function onMouseMove(e) {
    var rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }
  function onClick(e) {
    // 用事件自身坐标更新 mouse（不依赖 pointermove，兼容 touch/click）
    var rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    var hits = raycaster.intersectObjects(particles);
    if (hits.length) openDetail(hits[0].object.userData.img);
  }
  CONTAINER.addEventListener('pointermove', onMouseMove);
  var lastClick = 0;
  function onClickDedup(e) {
    var now = Date.now();
    if (now - lastClick < 400) return;  // 防抖：pointerup+click 双触发
    lastClick = now;
    onClick(e);
  }
  CONTAINER.addEventListener('pointerup', onClickDedup);
  CONTAINER.addEventListener('click', onClickDedup);

  // ---------- 动画循环 ----------
  var tNow = 0;
  function animate() {
    raf = requestAnimationFrame(animate);
    tNow += 0.016;
    // 树整体缓慢自转 + 粒子沿螺旋轨道流动
    treeGroup.rotation.y += 0.0018;
    var treeRot = treeGroup.rotation.y;
    for (var i = 0; i < particles.length; i++) {
      var sp = particles[i];
      var ud = sp.userData;
      var a = ud.baseAngle + treeRot * 3.2 + tNow * ud.speed * 0.3;
      var bobY = Math.sin(tNow * ud.bobSpeed + ud.bobPhase) * 3.5;
      sp.position.x = Math.cos(a) * ud.baseR;
      sp.position.z = Math.sin(a) * ud.baseR;
      sp.position.y = ud.baseY + bobY;
    }
    // 雪花飘落
    var snowAttr = snow.geometry.attributes.position;
    var spArr = snowAttr.array;
    for (var si = 0; si < snowCount; si++) {
      spArr[si * 3 + 1] -= snowSpeeds[si];
      if (spArr[si * 3 + 1] < -5) {
        spArr[si * 3 + 1] = 300;
        spArr[si * 3] = (Math.random() - 0.5) * 600;
        spArr[si * 3 + 2] = (Math.random() - 0.5) * 600;
      }
    }
    snowAttr.needsUpdate = true;
    // 星星闪烁
    starMesh.scale.setScalar(1 + Math.sin(tNow * 2.5) * 0.12);
    starMesh.rotation.y += 0.02;

    // 悬停检测
    raycaster.setFromCamera(mouse, camera);
    var hits = raycaster.intersectObjects(particles);
    if (hits.length) {
      var h = hits[0].object;
      if (hovered !== h) {
        if (hovered) hovered.scale.set(hovered.userData._sz || 20, hovered.userData._sz || 20, 1);
        hovered = h;
        h.userData._sz = h.scale.x;
        h.scale.set(h.scale.x * 1.7, h.scale.y * 1.7, 1);
        CONTAINER.style.cursor = 'pointer';
      }
    } else {
      if (hovered) { hovered.scale.set(hovered.userData._sz || 20, hovered.userData._sz || 20, 1); hovered = null; }
      CONTAINER.style.cursor = 'default';
    }

    // 相机轻微漂浮
    camera.position.x = Math.sin(tNow * 0.12) * 10;
    camera.position.y = 45 + Math.cos(tNow * 0.09) * 8;
    camera.lookAt(0, 110, 0);
    renderer.render(scene, camera);
  }
  animate();

  // 隐藏加载提示
  var loadingEl = document.getElementById('saturn-loading');
  if (loadingEl) { loadingEl.style.display = 'none'; }

  // ---------- 窗口缩放 ----------
  window.addEventListener('resize', function () {
    W = CONTAINER.clientWidth; H = CONTAINER.clientHeight;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H);
  });

  // ---------- 详情弹窗（太空 HUD） ----------
  function openDetail(img) {
    var overlay = document.createElement('div');
    overlay.className = 'sat-detail-overlay';
    overlay.innerHTML =
      '<div class="sat-detail">'
      + '<div class="sat-detail-left">'
      + '<img src="' + img.src + '" alt="' + img.title + '">'
      + '</div>'
      + '<div class="sat-detail-right">'
      + '<button class="sat-detail-close">&times;</button>'
      + '<div class="sat-detail-title">🎄 ' + img.title + '</div>'
      + '<div class="sat-detail-meta">[ 圣诞树挂饰 #' + img.id + ' ] · 点击挂饰获取 · 评论可互动</div>'
      + '<div class="sat-detail-comments" id="sat-comments-' + img.id + '">'
      + '<div class="kang-comments" data-path="/album/' + img.id + '"></div>'
      + '</div>'
      + '</div>'
      + '</div>';
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { overlay.classList.add('show'); });

    var cmtBox = document.getElementById('sat-comments-' + img.id);
    if (cmtBox && window.KangComments && KangComments.mount) {
      KangComments.mount(cmtBox.querySelector('.kang-comments'), { path: '/album/' + img.id });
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

  // 暴露接口
  window.SaturnGallery = { openDetail: openDetail, destroy: function () { cancelAnimationFrame(raf); CONTAINER.innerHTML = ''; } };
})();
