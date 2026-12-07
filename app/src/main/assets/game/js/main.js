// Main Game Loop & Three.js Renderer Setup
(function () {
  const canvas = document.getElementById('gameCanvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.12, 420);
  scene.add(camera);

  GameWorld.init(scene);
  GameVehicles.init(scene);
  GamePlayer.init(camera);
  GameUI.init();

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);

  let lastTime = performance.now();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!GameUI.isPaused()) {
      elapsed += dt;
      GameVehicles.update(dt);

      // Compute nearest commuter train distance to level crossing (Z = +92)
      let nearestCrossDist = 999;
      for (let i = 0; i < GameVehicles.vehicles.length; i++) {
        const v = GameVehicles.vehicles[i];
        if (v.x > 0 && v.x < 30) {
          const d = Math.abs(v.z - 92);
          if (d < nearestCrossDist) nearestCrossDist = d;
        }
      }

      GameWorld.update(dt, elapsed, GamePlayer.pos, nearestCrossDist);
      const telemetry = GamePlayer.update(dt, camera);
      GameUI.updateHUD(telemetry);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
