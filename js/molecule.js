/* molecule.js — интерактивная витражная молекула на Three.js.
   Fallback: статичное изображение при отсутствии WebGL или prefers-reduced-motion. */
(function () {
  'use strict';

  var holder = document.getElementById('molecule-canvas-holder');
  if (!holder) return;

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function showFallback() {
    var img = document.getElementById('molecule-fallback');
    if (img) img.hidden = false;
  }

  if (reducedMotion || typeof THREE === 'undefined') {
    showFallback();
    return;
  }

  try {
    var canvas = document.createElement('canvas');
    var gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
      showFallback();
      return;
    }
  } catch (e) {
    showFallback();
    return;
  }

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 16);

  var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  holder.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  var isMobile = window.matchMedia('(max-width: 767px)').matches;

  // Материалы: фиолетовое стекло + золотые грани
  var glassMat = new THREE.MeshPhongMaterial({
    color: 0x6B2FA0,
    emissive: 0x2a1150,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.82,
    shininess: 90,
    specular: 0xb9a2e8,
    flatShading: true
  });

  var goldMat = new THREE.LineBasicMaterial({ color: 0xD4AF37, transparent: true, opacity: 0.85 });

  var group = new THREE.Group();
  scene.add(group);

  function makeNode(radius, detail) {
    var geo = new THREE.IcosahedronGeometry(radius, detail);
    var mesh = new THREE.Mesh(geo, glassMat);
    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), goldMat);
    mesh.add(edges);
    return mesh;
  }

  // Центральное ядро
  var core = makeNode(2.4, 1);
  group.add(core);

  // Спутниковые узлы по вершинам воображаемой молекулы
  var satellitePositions = [
    [4.2, 1.4, 0.8], [-4.4, 1.0, -1.2], [3.4, -2.6, 1.6], [-3.2, -2.8, -1.4],
    [0.8, 4.0, -2.2], [-1.2, -4.2, 2.0], [1.0, 2.2, 4.0], [-0.6, -1.6, -4.2]
  ];
  if (isMobile) satellitePositions = satellitePositions.slice(0, 5);

  var satellites = [];
  satellitePositions.forEach(function (pos, i) {
    var s = makeNode(0.75 + (i % 3) * 0.16, 0);
    s.position.set(pos[0], pos[1], pos[2]);
    s.userData.base = { x: pos[0], y: pos[1], z: pos[2] };
    group.add(s);
    satellites.push(s);

    // Золотая связь с ядром
    var linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(pos[0], pos[1], pos[2])
    ]);
    group.add(new THREE.Line(linkGeo, goldMat));
  });

  // Свет
  scene.add(new THREE.AmbientLight(0x8a7bd8, 0.55));
  var keyLight = new THREE.PointLight(0xD4AF37, 1.1, 60);
  keyLight.position.set(8, 6, 10);
  scene.add(keyLight);
  var rimLight = new THREE.PointLight(0x9D5FD4, 1.4, 50);
  rimLight.position.set(-9, -5, 8);
  scene.add(rimLight);

  // Указатель: лёгкий параллакс
  var pointer = { x: 0, y: 0 };
  var target = { x: 0, y: 0 };
  window.addEventListener('pointermove', function (e) {
    target.x = (e.clientX / window.innerWidth - 0.5) * 0.5;
    target.y = (e.clientY / window.innerHeight - 0.5) * 0.4;
  }, { passive: true });

  function resize() {
    var w = holder.clientWidth || 1;
    var h = holder.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  window.addEventListener('resize', resize);

  var clock = new THREE.Clock();
  var running = true;
  var fallbackHidden = false;

  function hideFallback() {
    if (fallbackHidden) return;
    fallbackHidden = true;
    var img = document.getElementById('molecule-fallback');
    if (img) img.hidden = true;
  }

  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
  });

  function animate() {
    requestAnimationFrame(animate);
    if (!running) return;

    var t = clock.getElapsedTime();
    pointer.x += (target.x - pointer.x) * 0.04;
    pointer.y += (target.y - pointer.y) * 0.04;

    group.rotation.y = t * 0.16 + pointer.x * 1.4;
    group.rotation.x = pointer.y * 1.1 + Math.sin(t * 0.3) * 0.06;

    core.rotation.y = t * 0.3;
    core.rotation.x = t * 0.18;

    satellites.forEach(function (s, i) {
      var b = s.userData.base;
      s.position.y = b.y + Math.sin(t * 0.9 + i * 1.7) * 0.35;
      s.position.x = b.x + Math.cos(t * 0.7 + i * 2.1) * 0.22;
      s.rotation.y = t * 0.5 + i;
    });

    renderer.render(scene, camera);
    hideFallback();
  }

  // Если canvas так и не заработал в течение 3 секунд — показываем картинку
  var fallbackTimer = setTimeout(function () {
    if (!renderer.domElement || renderer.domElement.width === 0) showFallback();
  }, 3000);
  renderer.domElement.addEventListener('webglcontextlost', function () {
    clearTimeout(fallbackTimer);
    showFallback();
  });

  animate();
})();
