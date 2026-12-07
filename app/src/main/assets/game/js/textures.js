// 100% Procedural CanvasTextures for Russian Urban & Railway Sandbox
window.ProcTextures = (function () {
  const cache = {};

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function toTex(canvas, repeatX = 1, repeatY = 1, srgb = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function addNoise(ctx, w, h, alpha = 0.06) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const amt = Math.floor(alpha * 255);
    for (let i = 0; i < d.length; i += 4) {
      const n = ((Math.random() - 0.5) * amt) | 0;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function getPanelBuilding(nightMode = false) {
    const key = nightMode ? 'panel_night' : 'panel_day';
    if (cache[key]) return cache[key];
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // Precast concrete base
    ctx.fillStyle = '#9aa1a8';
    ctx.fillRect(0, 0, w, h);

    // Panel grid seams (4x5 panels)
    const cols = 4, rows = 5;
    const pw = w / cols, ph = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * pw;
        const y = r * ph;
        // Subtle shade variation per panel
        const v = 148 + ((r * 7 + col * 13) % 16);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

        // Panel seam
        ctx.strokeStyle = '#60666d';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);

        // Window
        const wx = x + 22, wy = y + 20, ww = pw - 44, wh = ph - 42;
        ctx.fillStyle = '#333b42';
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

        const lit = ((r * 11 + col * 17) % 5 === 0) || ((r + col) % 4 === 1);
        if (nightMode && lit) {
          const warm = (r + col) % 2 === 0 ? '#ffd88a' : '#ffeed0';
          ctx.fillStyle = warm;
        } else {
          const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          grad.addColorStop(0, '#2a3d4d');
          grad.addColorStop(1, '#1a252e');
          ctx.fillStyle = grad;
        }
        ctx.fillRect(wx, wy, ww, wh);

        // Window frame mullions
        ctx.fillStyle = '#cfd5db';
        ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
        ctx.fillRect(wx, wy + wh * 0.35, ww, 3);

        // Balcony on alternating columns
        if (col === 1 || col === 2) {
          ctx.fillStyle = '#7f878e';
          ctx.fillRect(x + 12, y + ph - 24, pw - 24, 20);
          ctx.fillStyle = '#5f676e';
          ctx.fillRect(x + 12, y + ph - 24, pw - 24, 4);
        }
      }
    }
    addNoise(ctx, w, h, 0.05);
    const tex = toTex(c, 2, 3);
    cache[key] = tex;
    return tex;
  }

  function getBrickGarage() {
    if (cache.brick) return cache.brick;
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7d6f67';
    ctx.fillRect(0, 0, w, h);
    const bh = 16, bw = 32;
    for (let y = 0; y < h; y += bh) {
      const offset = ((y / bh) % 2) * (bw / 2);
      for (let x = -bw; x < w + bw; x += bw) {
        const shade = 115 + ((x * 3 + y * 5) % 30);
        ctx.fillStyle = `rgb(${shade + 24}, ${shade - 10}, ${shade - 22})`;
        ctx.fillRect(x + offset + 2, y + 2, bw - 3, bh - 3);
      }
    }
    addNoise(ctx, w, h, 0.07);
    cache.brick = toTex(c, 3, 1);
    return cache.brick;
  }

  function getPlatformConcrete() {
    if (cache.platform) return cache.platform;
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7c8288';
    ctx.fillRect(0, 0, w, h);
    // Slab joints
    ctx.strokeStyle = '#5c6166';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    // Yellow safety tactile lines near both edges
    ctx.fillStyle = '#e8b923';
    ctx.fillRect(0, 12, w, 14);
    ctx.fillRect(0, h - 26, w, 14);
    // Subtle dark edge strip
    ctx.fillStyle = '#4f5459';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 10, w, 10);
    addNoise(ctx, w, h, 0.08);
    cache.platform = toTex(c, 10, 1);
    return cache.platform;
  }

  function getBallast() {
    if (cache.ballast) return cache.ballast;
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#524c46';
    ctx.fillRect(0, 0, w, h);
    // Crushed granite stones
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const s = 2 + Math.random() * 4;
      const g = 62 + Math.floor(Math.random() * 58);
      ctx.fillStyle = `rgb(${g + 6},${g},${g - 5})`;
      ctx.fillRect(x, y, s, s * 0.8);
    }
    cache.ballast = toTex(c, 2, 40);
    return cache.ballast;
  }

  function getAsphalt(withTramRails = false) {
    const key = withTramRails ? 'asphalt_tram' : 'asphalt';
    if (cache[key]) return cache[key];
    const w = 512, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#33373d';
    ctx.fillRect(0, 0, w, h);
    addNoise(ctx, w, h, 0.08);

    // Side curbs & lane markings
    ctx.fillStyle = '#d7dce0';
    ctx.fillRect(24, 0, 8, h);
    ctx.fillRect(w - 32, 0, 8, h);

    // Center double line or tram tracks
    if (withTramRails) {
      // Concrete tramway bed in center
      ctx.fillStyle = '#484d54';
      ctx.fillRect(w * 0.5 - 90, 0, 180, h);
      // 4 steel tram rail grooves
      ctx.fillStyle = '#9aa3ad';
      const rails = [w * 0.5 - 65, w * 0.5 - 22, w * 0.5 + 22, w * 0.5 + 65];
      rails.forEach(rx => {
        ctx.fillRect(rx - 3, 0, 6, h);
        ctx.fillStyle = '#1d2024';
        ctx.fillRect(rx + 3, 0, 3, h);
        ctx.fillStyle = '#9aa3ad';
      });
    } else {
      ctx.fillStyle = '#e0e3e6';
      ctx.fillRect(w * 0.5 - 8, 0, 5, h);
      ctx.fillRect(w * 0.5 + 3, 0, 5, h);
    }

    // Dashed lane dividers
    ctx.fillStyle = '#d0d4d8';
    for (let y = 16; y < h; y += 64) {
      ctx.fillRect(w * 0.23, y, 6, 32);
      ctx.fillRect(w * 0.77, y, 6, 32);
    }

    const tex = toTex(c, 1, 18);
    cache[key] = tex;
    return tex;
  }

  function getMetroMarble() {
    if (cache.marble) return cache.marble;
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dfd8cc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(130,115,100,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      let x = Math.random() * w, y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (Math.random() - 0.5) * 60;
        y += h / 6;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    addNoise(ctx, w, h, 0.03);
    cache.marble = toTex(c, 2, 2);
    return cache.marble;
  }

  function getMetroGranite() {
    if (cache.granite) return cache.granite;
    const w = 256, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#55585c';
    ctx.fillRect(0, 0, w, h);
    const ts = 64;
    for (let y = 0; y < h; y += ts) {
      for (let x = 0; x < w; x += ts) {
        const dark = ((x / ts + y / ts) % 2) === 0;
        ctx.fillStyle = dark ? '#383b40' : '#6f7378';
        ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
      }
    }
    addNoise(ctx, w, h, 0.05);
    cache.granite = toTex(c, 12, 3);
    return cache.granite;
  }

  function getED4MSide() {
    if (cache.ed4m) return cache.ed4m;
    const w = 1024, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // Light grey RZD base
    ctx.fillStyle = '#cfd4d8';
    ctx.fillRect(0, 0, w, h);

    // Lower dark grey skirt & corrugation ribs
    ctx.fillStyle = '#5f666d';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    ctx.strokeStyle = '#a8b0b8';
    ctx.lineWidth = 2;
    for (let y = h * 0.58; y < h * 0.71; y += 6) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Iconic RZD Crimson-Red band
    ctx.fillStyle = '#c81922';
    ctx.fillRect(0, h * 0.50, w, h * 0.12);
    // Thin dark accent line
    ctx.fillStyle = '#40454a';
    ctx.fillRect(0, h * 0.48, w, 4);

    // Doors at both ends
    [40, w - 125].forEach(dx => {
      ctx.fillStyle = '#a9b1b8';
      ctx.fillRect(dx, 32, 85, h * 0.68);
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 3;
      ctx.strokeRect(dx, 32, 85, h * 0.68);
      ctx.beginPath(); ctx.moveTo(dx + 42.5, 32); ctx.lineTo(dx + 42.5, 32 + h * 0.68); ctx.stroke();
      ctx.fillStyle = '#1f2b36';
      ctx.fillRect(dx + 12, 48, 22, 54);
      ctx.fillRect(dx + 51, 48, 22, 54);
    });

    // Passenger windows
    for (let wx = 165; wx < w - 180; wx += 88) {
      ctx.fillStyle = '#1b2733';
      ctx.fillRect(wx, 44, 68, 66);
      ctx.strokeStyle = '#6c757d';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, 44, 68, 66);
      // Window reflection highlight
      ctx.fillStyle = 'rgba(180,220,255,0.16)';
      ctx.fillRect(wx + 4, 48, 60, 14);
    }

    // Yellow safety stripe near bottom
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, h - 12, w, 6);

    cache.ed4m = toTex(c, 1, 1);
    return cache.ed4m;
  }

  function getMetroSide(modern = false) {
    const key = modern ? 'metro_moskva' : 'metro_nomernoy';
    if (cache[key]) return cache[key];
    const w = 1024, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    if (modern) {
      // Moskva style: silver-white, Moscow sky blue roof/stripe, red door accent
      ctx.fillStyle = '#dde2e7';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1466b8';
      ctx.fillRect(0, 0, w, 34);
      ctx.fillRect(0, h * 0.60, w, 26);
      ctx.fillStyle = '#d62828';
      ctx.fillRect(0, h * 0.72, w, 10);
      ctx.fillStyle = '#31363b';
      ctx.fillRect(0, h * 0.76, w, h * 0.24);
    } else {
      // Classic Nomernoy: iconic deep blue with crisp white stripe
      ctx.fillStyle = '#1b4f9c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#b9c4cf';
      ctx.fillRect(0, 0, w, 24);
      ctx.fillStyle = '#f2f5f8';
      ctx.fillRect(0, h * 0.56, w, 24);
      // Corrugation lines
      ctx.strokeStyle = '#133b75';
      ctx.lineWidth = 2;
      for (let y = h * 0.68; y < h * 0.94; y += 7) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    }

    // 4 double doors + windows
    const doorPositions = [90, 320, 560, 790];
    doorPositions.forEach(dx => {
      ctx.fillStyle = modern ? '#21262c' : '#143c78';
      ctx.fillRect(dx, 38, 92, h * 0.68);
      ctx.strokeStyle = '#9aa5b1';
      ctx.lineWidth = 3;
      ctx.strokeRect(dx, 38, 92, h * 0.68);
      ctx.fillStyle = '#16222d';
      ctx.fillRect(dx + 10, 52, 30, 62);
      ctx.fillRect(dx + 52, 52, 30, 62);
    });

    const winPositions = [20, 210, 445, 680, 910];
    winPositions.forEach(wx => {
      ctx.fillStyle = '#182430';
      ctx.fillRect(wx, 48, 86, 62);
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, 48, 86, 62);
    });

    cache[key] = toTex(c, 1, 1);
    return cache[key];
  }

  function getTramSide() {
    if (cache.tram) return cache.tram;
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f1efe9';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c8232c';
    ctx.fillRect(0, h * 0.54, w, h * 0.46);
    ctx.fillStyle = '#25292e';
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    for (let wx = 26; wx < w - 50; wx += 78) {
      ctx.fillStyle = '#1b2631';
      ctx.fillRect(wx, 38, 60, 82);
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, 38, 60, 82);
    }
    cache.tram = toTex(c, 1, 1);
    return cache.tram;
  }

  function getBusSide() {
    if (cache.bus) return cache.bus;
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d63b8';
    ctx.fillRect(0, 0, w, h);
    // White Moscow ribbon accent
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.bezierCurveTo(w * 0.35, h * 0.48, w * 0.65, h * 0.78, w, h * 0.56);
    ctx.lineTo(w, h * 0.70);
    ctx.bezierCurveTo(w * 0.65, h * 0.90, w * 0.35, h * 0.62, 0, h * 0.76);
    ctx.closePath();
    ctx.fill();
    // Large dark panoramic windows
    ctx.fillStyle = '#16202a';
    ctx.fillRect(18, 28, w - 36, 98);
    ctx.strokeStyle = '#09437d';
    ctx.lineWidth = 5;
    for (let x = 90; x < w - 40; x += 82) {
      ctx.beginPath(); ctx.moveTo(x, 28); ctx.lineTo(x, 126); ctx.stroke();
    }
    cache.bus = toTex(c, 1, 1);
    return cache.bus;
  }

  function getSapsanSide() {
    if (cache.sapsan) return cache.sapsan;
    const w = 1024, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2f5f7';
    ctx.fillRect(0, 0, w, h);
    // Dark continuous window band
    ctx.fillStyle = '#151c24';
    ctx.fillRect(40, 62, w - 80, 52);
    // Sleek red & grey speed stripes
    ctx.fillStyle = '#d31924';
    ctx.fillRect(0, 126, w, 20);
    ctx.fillStyle = '#5a626a';
    ctx.fillRect(0, 150, w, 12);
    ctx.fillStyle = '#2d3338';
    ctx.fillRect(0, 205, w, 51);
    // Individual window gloss dividers
    ctx.fillStyle = '#283440';
    for (let x = 60; x < w - 80; x += 68) {
      ctx.fillRect(x, 66, 48, 44);
    }
    cache.sapsan = toTex(c, 1, 1);
    return cache.sapsan;
  }

  function getBirchBark() {
    if (cache.birch) return cache.birch;
    const w = 128, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ebebe6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#262624';
    for (let i = 0; i < 65; i++) {
      const y = Math.random() * h;
      const x = Math.random() * w;
      const len = 10 + Math.random() * 34;
      ctx.fillRect(x, y, len, 2 + Math.random() * 3);
    }
    cache.birch = toTex(c, 1, 3);
    return cache.birch;
  }

  function getSign(text, bg = '#153e75', fg = '#ffffff', border = '#ffffff') {
    const key = `sign_${text}_${bg}_${fg}`;
    if (cache[key]) return cache[key];
    const w = 512, h = 128;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = fg;
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
    const tex = toTex(c, 1, 1);
    cache[key] = tex;
    return tex;
  }

  return {
    getPanelBuilding,
    getBrickGarage,
    getPlatformConcrete,
    getBallast,
    getAsphalt,
    getMetroMarble,
    getMetroGranite,
    getED4MSide,
    getMetroSide,
    getTramSide,
    getBusSide,
    getSapsanSide,
    getBirchBark,
    getSign
  };
})();
