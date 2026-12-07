// Tactical HUD, Mobile Touch Controls, Sandbox Menu, Safety Disclaimer & APK Build Kit Exporter
window.GameUI = (function () {
  let activeStickTouchId = null;
  let stickOrigin = { x: 0, y: 0 };
  let activeLookTouchId = null;
  let lastLookPos = { x: 0, y: 0 };
  let menuOpen = false;
  let started = false;

  const el = {};

  function bindElements() {
    [
      'startOverlay', 'btnEnterSandbox', 'hud', 'goproOverlay',
      'stickZone', 'stickBase', 'stickKnob', 'lookZone',
      'btnJump', 'btnGrab', 'btnCrouch', 'btnGopro', 'btnMenu', 'btnSound',
      'pauseMenu', 'btnResume', 'btnExportApk', 'exportStatus',
      'speedSlider', 'speedVal', 'toggleInfStamina',
      'telemetrySpeed', 'telemetryVehicle', 'staminaFill', 'grabHint', 'wireWarn'
    ].forEach(id => { el[id] = document.getElementById(id); });
  }

  function setupTouchControls() {
    const maxR = 46;

    el.stickZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (activeStickTouchId !== null) return;
      const t = e.changedTouches[0];
      activeStickTouchId = t.identifier;
      const rect = el.stickBase.getBoundingClientRect();
      stickOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateStick(t.clientX, t.clientY, maxR);
    }, { passive: false });

    el.stickZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === activeStickTouchId) {
          updateStick(t.clientX, t.clientY, maxR);
        }
      }
    }, { passive: false });

    const endStick = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === activeStickTouchId) {
          activeStickTouchId = null;
          el.stickKnob.style.transform = 'translate(0px, 0px)';
          GamePlayer.setMove(0, 0, false);
        }
      }
    };
    el.stickZone.addEventListener('touchend', endStick);
    el.stickZone.addEventListener('touchcancel', endStick);

    function updateStick(cx, cy, r) {
      let dx = cx - stickOrigin.x;
      let dy = cy - stickOrigin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > r) {
        dx = (dx / dist) * r;
        dy = (dy / dist) * r;
      }
      el.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / r;
      const ny = -dy / r; // up on stick = +forward
      GamePlayer.setMove(nx, ny, dist > r * 0.78);
    }

    // Right screen drag for smooth 360 FPS Look
    el.lookZone.addEventListener('touchstart', (e) => {
      if (activeLookTouchId !== null) return;
      const t = e.changedTouches[0];
      activeLookTouchId = t.identifier;
      lastLookPos = { x: t.clientX, y: t.clientY };
    }, { passive: true });

    el.lookZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === activeLookTouchId) {
          const dx = t.clientX - lastLookPos.x;
          const dy = t.clientY - lastLookPos.y;
          lastLookPos = { x: t.clientX, y: t.clientY };
          GamePlayer.rotateLook(dx * 0.0046, dy * 0.0042);
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === activeLookTouchId) activeLookTouchId = null;
      }
    };
    el.lookZone.addEventListener('touchend', endLook);
    el.lookZone.addEventListener('touchcancel', endLook);

    // Mouse drag fallback for desktop/emulator mouse testing
    let mouseDown = false;
    el.lookZone.addEventListener('mousedown', (e) => {
      mouseDown = true;
      lastLookPos = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mousemove', (e) => {
      if (!mouseDown || menuOpen || !started) return;
      const dx = e.clientX - lastLookPos.x;
      const dy = e.clientY - lastLookPos.y;
      lastLookPos = { x: e.clientX, y: e.clientY };
      GamePlayer.rotateLook(dx * 0.004, dy * 0.0038);
    });
    window.addEventListener('mouseup', () => { mouseDown = false; });

    // Action Buttons
    const bindBtn = (btn, fn) => {
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
      btn.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    };

    bindBtn(el.btnJump, () => GamePlayer.triggerJump());
    bindBtn(el.btnGrab, () => GamePlayer.toggleGrab());
    bindBtn(el.btnCrouch, () => {
      const c = GamePlayer.toggleCrouch();
      el.btnCrouch.classList.toggle('active', c);
    });
    bindBtn(el.btnGopro, () => {
      const next = !GamePlayer.getGoPro();
      GamePlayer.setGoPro(next);
      el.btnGopro.classList.toggle('active', next);
      el.goproOverlay.classList.toggle('visible', next);
    });
    bindBtn(el.btnSound, () => {
      SoundEngine.init();
      const next = !SoundEngine.isEnabled();
      SoundEngine.setEnabled(next);
      el.btnSound.textContent = next ? '🔊' : '🔇';
    });
    bindBtn(el.btnMenu, () => setMenuOpen(true));
    bindBtn(el.btnResume, () => setMenuOpen(false));

    // Keyboard shortcuts (optional desktop/emulator hardware keyboard support)
    const keys = {};
    const updateKeys = () => {
      const mx = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
      const my = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
      GamePlayer.setMove(mx, my, !!keys['ShiftLeft']);
    };
    window.addEventListener('keydown', (e) => {
      if (!started) return;
      keys[e.code] = true;
      updateKeys();
      if (e.code === 'Space') GamePlayer.triggerJump();
      if (e.code === 'KeyE') GamePlayer.toggleGrab();
      if (e.code === 'KeyC') {
        const c = GamePlayer.toggleCrouch();
        el.btnCrouch.classList.toggle('active', c);
      }
      if (e.code === 'KeyG') el.btnGopro.click();
      if (e.code === 'Escape') setMenuOpen(!menuOpen);
    });
    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
      updateKeys();
    });
  }

  function setupSandboxMenu() {
    // Teleports
    document.querySelectorAll('[data-tp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-tp');
        if (GameWorld.teleports[key]) {
          GamePlayer.teleport(GameWorld.teleports[key]);
          setMenuOpen(false);
        }
      });
    });

    // Vehicle Spawner
    document.querySelectorAll('[data-spawn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kind = btn.getAttribute('data-spawn');
        GameVehicles.spawnVehicleNear(kind, GamePlayer.pos);
        setMenuOpen(false);
      });
    });

    // Traffic Speed Slider
    el.speedSlider.addEventListener('input', () => {
      const val = parseFloat(el.speedSlider.value);
      GameVehicles.setSpeedMultiplier(val);
      el.speedVal.textContent = val === 0 ? 'PAUSED' : `${val.toFixed(1)}x`;
    });

    // Time of Day
    document.querySelectorAll('[data-tod]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-tod]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        GameWorld.setTimeOfDay(btn.getAttribute('data-tod'));
      });
    });

    // Weather
    document.querySelectorAll('[data-weather]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-weather]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        GameWorld.setWeather(btn.getAttribute('data-weather'));
      });
    });

    // Infinite Grip Stamina
    el.toggleInfStamina.addEventListener('change', () => {
      GamePlayer.setInfiniteStamina(el.toggleInfStamina.checked);
    });

    // Download APK Build Kit via JSZip
    el.btnExportApk.addEventListener('click', exportApkBuildKit);
  }

  async function fetchTextAsset(relPath) {
    const resp = await fetch(relPath);
    return await resp.text();
  }

  async function exportApkBuildKit() {
    if (typeof JSZip === 'undefined') {
      el.exportStatus.textContent = 'JSZip library unavailable.';
      return;
    }
    el.btnExportApk.disabled = true;
    el.exportStatus.textContent = 'Bundling game & Capacitor Android build kit...';

    try {
      const zip = new JSZip();

      // 1. package.json for Capacitor cloud build
      zip.file('package.json', JSON.stringify({
        name: 'railsurf-3d',
        version: '1.0.0',
        description: '3D Russian Urban & Railway Parkour & Transport Surfing Sandbox',
        scripts: {
          build: 'echo "Static web game ready in www/"'
        },
        dependencies: {
          '@capacitor/android': '^6.1.2',
          '@capacitor/core': '^6.1.2'
        },
        devDependencies: {
          '@capacitor/cli': '^6.1.2'
        }
      }, null, 2));

      // 2. capacitor.config.json
      zip.file('capacitor.config.json', JSON.stringify({
        appId: 'com.sandbox.railsurf3d',
        appName: 'RailSurf 3D',
        webDir: 'www',
        server: {
          androidScheme: 'https'
        },
        android: {
          allowMixedContent: true
        }
      }, null, 2));

      // 3. GitHub Actions Workflow for automated APK compilation in the cloud
      zip.file('.github/workflows/android-apk.yml', `name: Build Android APK

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - name: Install Capacitor & Generate Android Project
        run: |
          npm install
          npx cap add android
          npx cap sync android
      - name: Build Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug
      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: RailSurf3D-debug-apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
`);

      zip.file('README.md', `# RailSurf 3D - APK Build Kit

1. Push this folder to a GitHub repository.
2. Open the **Actions** tab on GitHub and run **Build Android APK** (or push to \`main\`).
3. Download the compiled \`RailSurf3D-debug-apk\` artifact from the completed workflow run!
`);

      // 4. Bundle complete self-contained web game files under www/
      const files = [
        'index.html',
        'vendor/three.min.js',
        'vendor/jszip.min.js',
        'js/textures.js',
        'js/audio.js',
        'js/world.js',
        'js/vehicles.js',
        'js/player.js',
        'js/ui.js',
        'js/main.js'
      ];

      for (const f of files) {
        const content = await fetchTextAsset(f);
        zip.file(`www/${f}`, content);
      }

      const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
      const filename = 'RailSurf3D-APK-Build-Kit.zip';

      if (window.AndroidBridge && window.AndroidBridge.exportZip) {
        window.AndroidBridge.exportZip(base64, filename);
        el.exportStatus.textContent = 'Build Kit ready! Choose save location.';
      } else {
        const link = document.createElement('a');
        link.href = 'data:application/zip;base64,' + base64;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        el.exportStatus.textContent = 'Downloaded RailSurf3D-APK-Build-Kit.zip!';
      }
    } catch (err) {
      el.exportStatus.textContent = 'Export error: ' + err.message;
    } finally {
      el.btnExportApk.disabled = false;
    }
  }

  function setMenuOpen(open) {
    menuOpen = !!open;
    el.pauseMenu.classList.toggle('visible', menuOpen);
  }

  function updateHUD(telemetry) {
    if (!el.telemetrySpeed) return;
    el.telemetrySpeed.textContent = `${telemetry.kmh} KM/H`;
    el.telemetryVehicle.textContent = telemetry.vehicleName
      ? (telemetry.isGrabbed ? `GRABBED: ${telemetry.vehicleName}` : `SURFING: ${telemetry.vehicleName}`)
      : 'ON FOOT';
    el.staminaFill.style.width = `${Math.round(telemetry.gripStamina)}%`;
    el.staminaFill.style.background = telemetry.gripStamina < 25 ? '#ef4444' : '#38bdf8';

    el.btnGrab.classList.toggle('ready', !!telemetry.nearGrabLabel && !telemetry.isGrabbed);
    el.btnGrab.classList.toggle('active', telemetry.isGrabbed);
    el.btnGrab.querySelector('.btn-label').textContent = telemetry.isGrabbed ? 'RELEASE' : 'GRAB';

    if (telemetry.isGrabbed) {
      el.grabHint.textContent = 'LATCHED — TAP RELEASE OR JUMP TO DETACH';
      el.grabHint.classList.add('visible');
    } else if (telemetry.nearGrabLabel) {
      el.grabHint.textContent = `TAP GRAB: ${telemetry.nearGrabLabel.toUpperCase()}`;
      el.grabHint.classList.add('visible');
    } else {
      el.grabHint.classList.remove('visible');
    }
  }

  function init() {
    bindElements();
    setupTouchControls();
    setupSandboxMenu();

    el.btnEnterSandbox.addEventListener('click', () => {
      SoundEngine.init();
      started = true;
      el.startOverlay.classList.add('hidden');
      el.hud.classList.add('visible');
    });

    window.gameHandleBack = () => {
      if (!started) return;
      setMenuOpen(!menuOpen);
    };

    window.setSafeInsets = (top, right, bottom, left) => {
      const root = document.documentElement.style;
      root.setProperty('--safe-top', `${top}px`);
      root.setProperty('--safe-right', `${right}px`);
      root.setProperty('--safe-bottom', `${bottom}px`);
      root.setProperty('--safe-left', `${left}px`);
    };
  }

  return {
    init,
    updateHUD,
    isPaused: () => menuOpen || !started
  };
})();
