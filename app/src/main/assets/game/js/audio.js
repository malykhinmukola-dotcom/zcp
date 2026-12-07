// Synthesized Web Audio API Soundscape for Russian Railway & Urban Parkour
window.SoundEngine = (function () {
  let ctx = null;
  let masterGain = null;
  let windGain = null;
  let windFilter = null;
  let motorOsc1 = null;
  let motorOsc2 = null;
  let motorGain = null;
  let motorFilter = null;
  let noiseBuffer = null;

  let enabled = true;
  let initialized = false;
  let clackTimer = 0;
  let stepTimer = 0;

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? 0.55 : 0;
    masterGain.connect(ctx.destination);

    // Pre-generate 2s white noise buffer for wind, sparks, footsteps, clatter
    const sr = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, sr * 2, sr);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous wind rush loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSrc.start();

    // Continuous electric traction motor hum
    motorOsc1 = ctx.createOscillator();
    motorOsc2 = ctx.createOscillator();
    motorOsc1.type = 'sawtooth';
    motorOsc2.type = 'triangle';
    motorOsc1.frequency.value = 85;
    motorOsc2.frequency.value = 170;

    motorFilter = ctx.createBiquadFilter();
    motorFilter.type = 'lowpass';
    motorFilter.frequency.value = 340;

    motorGain = ctx.createGain();
    motorGain.gain.value = 0.0;

    motorOsc1.connect(motorFilter);
    motorOsc2.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(masterGain);
    motorOsc1.start();
    motorOsc2.start();

    initialized = true;
  }

  function setEnabled(val) {
    enabled = !!val;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(enabled ? 0.55 : 0.0, ctx.currentTime, 0.04);
    }
  }

  function isEnabled() {
    return enabled;
  }

  function playClackPair(intensity = 0.6) {
    if (!initialized || !enabled || !ctx) return;
    const now = ctx.currentTime;
    // Authentic Russian rail joint double "тук-тук"
    [0, 0.095].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 115 : 102, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.055);
      g.gain.setValueAtTime(0.24 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.08);

      // Metallic transient
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14 * intensity, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(masterGain);
      nSrc.start(t);
      nSrc.stop(t + 0.045);
    });
  }

  function playSpark() {
    if (!initialized || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    nSrc.connect(hp);
    hp.connect(g);
    g.connect(masterGain);
    nSrc.start(now);
    nSrc.stop(now + 0.15);
  }

  function playGrab(release = false) {
    if (!initialized || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(release ? 240 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(release ? 120 : 420, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  function playJump(land = false, surface = 'concrete') {
    if (!initialized || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = surface === 'metal' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(land ? (surface === 'metal' ? 160 : 95) : 140, now);
    osc.frequency.exponentialRampToValueAtTime(land ? 38 : 65, now + 0.09);
    g.gain.setValueAtTime(land ? 0.22 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function playFootstep(surface = 'concrete') {
    if (!initialized || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = surface === 'metal' ? 920 : (surface === 'ballast' ? 1600 : 620);
    filt.Q.value = surface === 'metal' ? 2.5 : 1.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(surface === 'metal' ? 0.12 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    nSrc.connect(filt);
    filt.connect(g);
    g.connect(masterGain);
    nSrc.start(now);
    nSrc.stop(now + 0.065);
  }

  function update(dt, playerSpeed, nearestTrainSpeed, nearestTrainDist, isRailVehicle, isWalking, surface) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;

    // Wind rush scales with player speed (m/s)
    const speedFactor = Math.min(1, Math.max(0, (playerSpeed - 4) / 36));
    windGain.gain.setTargetAtTime(enabled ? speedFactor * 0.32 : 0, now, 0.08);
    windFilter.frequency.setTargetAtTime(320 + speedFactor * 1400, now, 0.08);

    // Electric traction motor hum from nearest/ridden train
    const prox = Math.max(0, 1 - nearestTrainDist / 48);
    const trainFactor = Math.min(1, Math.abs(nearestTrainSpeed) / 28) * prox;
    motorGain.gain.setTargetAtTime(enabled ? trainFactor * 0.14 : 0, now, 0.1);
    const freq = 65 + Math.abs(nearestTrainSpeed) * 6.2;
    motorOsc1.frequency.setTargetAtTime(freq, now, 0.08);
    motorOsc2.frequency.setTargetAtTime(freq * 2.02, now, 0.08);
    motorFilter.frequency.setTargetAtTime(220 + Math.abs(nearestTrainSpeed) * 28, now, 0.1);

    // Rail clatter "тук-тук" cadence when riding or close to moving rail transport
    if (isRailVehicle && Math.abs(nearestTrainSpeed) > 2.5 && nearestTrainDist < 34) {
      const interval = Math.max(0.28, 12.5 / Math.max(3, Math.abs(nearestTrainSpeed)));
      clackTimer += dt;
      if (clackTimer >= interval) {
        clackTimer = 0;
        playClackPair(prox * 0.85);
      }
    }

    // Footsteps
    if (isWalking) {
      stepTimer += dt;
      if (stepTimer >= 0.34) {
        stepTimer = 0;
        playFootstep(surface);
      }
    } else {
      stepTimer = 0.25;
    }
  }

  return {
    init,
    setEnabled,
    isEnabled,
    playSpark,
    playGrab,
    playJump,
    playFootstep,
    update
  };
})();
