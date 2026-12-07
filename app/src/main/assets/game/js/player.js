// First-Person Parkour & Transport Surfing Player Controller + 3D Hands + GoPro Action-Cam
window.GamePlayer = (function () {
  const pos = new THREE.Vector3(4.5, 1.3, 12);
  const vel = new THREE.Vector3(0, 0, 0);
  let yaw = -0.4;
  let pitch = -0.05;

  let isGrounded = true;
  let isCrouching = false;
  let slideTimer = 0;
  let standingVehicle = null;
  let currentSurface = 'concrete';
  let grabbed = null; // { vehicle, localOffset, label }
  let nearGrab = null;

  let gripStamina = 100;
  let infiniteStamina = false;
  let goproMode = false;

  // View-space 3D animated hands/gloves
  let handsGroup = null;
  let leftArm = null;
  let rightArm = null;
  let bobPhase = 0;
  let landTilt = 0;
  let crouchBlend = 0;
  let grabBlend = 0;
  let wireHitCooldown = 0;

  // Input state
  const input = {
    moveX: 0,
    moveY: 0,
    sprint: false
  };

  function buildFirstPersonHands(camera) {
    handsGroup = new THREE.Group();
    const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x1e252d });
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0x14171a });
    const accentMat = new THREE.MeshLambertMaterial({ color: 0xe63946 });

    function makeArm(sideSign) {
      const arm = new THREE.Group();
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.42), sleeveMat);
      forearm.position.set(0, -0.02, 0.14);
      arm.add(forearm);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), gloveMat);
      palm.position.set(0, -0.01, -0.14);
      arm.add(palm);

      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.025, 0.06), accentMat);
      knuckle.position.set(0, 0.03, -0.16);
      arm.add(knuckle);

      // Fingers curl
      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.10), gloveMat);
      fingers.position.set(0, -0.03, -0.24);
      fingers.rotation.x = 0.45;
      arm.add(fingers);

      arm.position.set(sideSign * 0.30, -0.27, -0.38);
      return arm;
    }

    leftArm = makeArm(-1);
    rightArm = makeArm(1);
    handsGroup.add(leftArm);
    handsGroup.add(rightArm);
    camera.add(handsGroup);
  }

  function init(camera) {
    buildFirstPersonHands(camera);
  }

  function teleport(loc) {
    grabbed = null;
    standingVehicle = null;
    pos.set(loc.x, loc.y, loc.z);
    vel.set(0, 0, 0);
    yaw = loc.yaw || 0;
    pitch = -0.04;
    isGrounded = false;
  }

  function rotateLook(dx, dy) {
    yaw -= dx;
    pitch = Math.max(-1.42, Math.min(1.42, pitch - dy));
  }

  function triggerJump() {
    if (grabbed) {
      // Jump cleanly off grabbed coupler/ladder with vehicle velocity
      const vSpeed = grabbed.vehicle.speed;
      grabbed = null;
      vel.y = 8.4;
      vel.z += vSpeed;
      isGrounded = false;
      if (window.SoundEngine) SoundEngine.playJump(false, 'metal');
      return;
    }

    if (isGrounded) {
      const carryZ = standingVehicle ? standingVehicle.speed : 0;
      vel.y = isCrouching ? 7.2 : 8.5;
      vel.z += carryZ;
      standingVehicle = null;
      isGrounded = false;
      if (window.SoundEngine) SoundEngine.playJump(false, currentSurface);
      return;
    }

    // Mid-air Mantle assist if near a roof or platform edge
    const mantleY = findMantleHeight();
    if (mantleY !== null) {
      vel.y = 7.4;
      pos.y = Math.max(pos.y, mantleY - 0.35);
      if (window.SoundEngine) SoundEngine.playGrab(false);
    }
  }

  function findMantleHeight() {
    const r = 0.65;
    for (let i = 0; i < GameWorld.colliders.length; i++) {
      const c = GameWorld.colliders[i];
      if (pos.x + r > c.minX && pos.x - r < c.maxX && pos.z + r > c.minZ && pos.z - r < c.maxZ) {
        if (c.maxY > pos.y + 0.1 && c.maxY <= pos.y + 1.65) {
          return c.maxY;
        }
      }
    }
    for (let i = 0; i < GameVehicles.vehicles.length; i++) {
      const v = GameVehicles.vehicles[i];
      for (let j = 0; j < v.roofBoxes.length; j++) {
        const rb = v.roofBoxes[j];
        const topY = v.y + rb.maxY;
        if (Math.abs(pos.x - v.x) < rb.halfW + 0.7 && pos.z > v.z + rb.zMin - 0.7 && pos.z < v.z + rb.zMax + 0.7) {
          if (topY > pos.y + 0.1 && topY <= pos.y + 1.9) {
            return topY;
          }
        }
      }
    }
    return null;
  }

  function toggleGrab() {
    if (grabbed) {
      const vSpeed = grabbed.vehicle.speed;
      grabbed = null;
      vel.z += vSpeed * 0.85;
      vel.y = 3.2;
      if (window.SoundEngine) SoundEngine.playGrab(true);
      if (window.AndroidBridge) AndroidBridge.vibrate(15);
      return true;
    }
    if (nearGrab && (infiniteStamina || gripStamina > 8)) {
      grabbed = {
        vehicle: nearGrab.vehicle,
        localOffset: nearGrab.localOffset,
        label: nearGrab.label
      };
      vel.set(0, 0, 0);
      standingVehicle = null;
      isGrounded = false;
      if (window.SoundEngine) SoundEngine.playGrab(false);
      if (window.AndroidBridge) AndroidBridge.vibrate(28);
      return true;
    }
    return false;
  }

  function setCrouch(active) {
    isCrouching = !!active;
    if (isCrouching && isGrounded && Math.hypot(vel.x, vel.z) > 4.5) {
      slideTimer = 0.45;
    }
  }

  function toggleCrouch() {
    setCrouch(!isCrouching);
    return isCrouching;
  }

  function findNearestGrab() {
    let best = null;
    let bestDist = 3.2;
    const chestY = pos.y + 1.05;
    for (let i = 0; i < GameVehicles.vehicles.length; i++) {
      const v = GameVehicles.vehicles[i];
      for (let j = 0; j < v.grabPoints.length; j++) {
        const gp = v.grabPoints[j];
        const wx = v.x + gp.x;
        const wy = v.y + gp.y;
        const wz = v.z + gp.z;
        const d = Math.hypot(wx - pos.x, wy - chestY, wz - pos.z);
        if (d < bestDist) {
          bestDist = d;
          best = {
            vehicle: v,
            localOffset: new THREE.Vector3(gp.x, gp.y - 1.05, gp.z),
            label: gp.label,
            dist: d
          };
        }
      }
    }
    nearGrab = best;
  }

  function resolveCollisions(prevY) {
    const r = 0.36;
    const playerHeight = isCrouching ? 0.95 : 1.75;
    let groundedNow = false;
    let floorY = -999;
    let floorSurface = 'concrete';
    let onVeh = null;

    // 1. Check Ramps (Escalators & Overpass Stairs)
    for (let i = 0; i < GameWorld.ramps.length; i++) {
      const rm = GameWorld.ramps[i];
      if (pos.x >= rm.minX && pos.x <= rm.maxX && pos.z >= rm.z1 && pos.z <= rm.z2) {
        const t = (pos.z - rm.z1) / (rm.z2 - rm.z1);
        const ry = rm.y1 + t * (rm.y2 - rm.y1);
        if (pos.y <= ry + 0.55 && prevY >= ry - 0.85 && vel.y <= 1.5) {
          if (ry > floorY) {
            floorY = ry;
            floorSurface = rm.surface;
          }
        }
      }
    }

    // 2. Check World Boxes (Platforms, Buildings, Bridges, Garages, Metro Hall)
    for (let i = 0; i < GameWorld.colliders.length; i++) {
      const c = GameWorld.colliders[i];
      if (pos.x + r > c.minX && pos.x - r < c.maxX && pos.z + r > c.minZ && pos.z - r < c.maxZ) {
        // Landing on top surface
        if (prevY >= c.maxY - 0.45 && pos.y <= c.maxY + 0.1 && vel.y <= 0.5) {
          if (c.maxY > floorY) {
            floorY = c.maxY;
            floorSurface = c.surface;
          }
        } else if (pos.y < c.maxY - 0.35 && pos.y + playerHeight > c.minY + 0.1) {
          // Horizontal push-out (wall collision)
          const dx1 = (c.maxX + r) - pos.x;
          const dx2 = pos.x - (c.minX - r);
          const dz1 = (c.maxZ + r) - pos.z;
          const dz2 = pos.z - (c.minZ - r);
          const minPen = Math.min(dx1, dx2, dz1, dz2);
          if (minPen === dx1) { pos.x = c.maxX + r; vel.x = Math.max(0, vel.x); }
          else if (minPen === dx2) { pos.x = c.minX - r; vel.x = Math.min(0, vel.x); }
          else if (minPen === dz1) { pos.z = c.maxZ + r; vel.z = Math.max(0, vel.z); }
          else { pos.z = c.minZ - r; vel.z = Math.min(0, vel.z); }
        }
      }
    }

    // 3. Check Vehicle Roofs & Car Bodies (with Momentum Inheritance!)
    for (let i = 0; i < GameVehicles.vehicles.length; i++) {
      const v = GameVehicles.vehicles[i];
      for (let j = 0; j < v.roofBoxes.length; j++) {
        const rb = v.roofBoxes[j];
        const minX = v.x - rb.halfW;
        const maxX = v.x + rb.halfW;
        const minY = v.y + rb.minY;
        const maxY = v.y + rb.maxY;
        const minZ = v.z + rb.zMin;
        const maxZ = v.z + rb.zMax;

        if (pos.x + r > minX && pos.x - r < maxX && pos.z + r > minZ && pos.z - r < maxZ) {
          if (prevY >= maxY - 0.55 && pos.y <= maxY + 0.15 && vel.y <= 0.5) {
            if (maxY > floorY) {
              floorY = maxY;
              floorSurface = 'metal';
              onVeh = v;
            }
          } else if (pos.y < maxY - 0.4 && pos.y + playerHeight > minY) {
            const dx1 = (maxX + r) - pos.x;
            const dx2 = pos.x - (minX - r);
            if (dx1 < dx2) { pos.x = maxX + r; } else { pos.x = minX - r; }
          }
        }
      }
    }

    if (floorY > -900) {
      if (!isGrounded && vel.y < -5.5) {
        landTilt = Math.min(0.18, Math.abs(vel.y) * 0.012);
        if (window.SoundEngine) SoundEngine.playJump(true, floorSurface);
        if (window.AndroidBridge && Math.abs(vel.y) > 9) AndroidBridge.vibrate(22);
      }
      pos.y = floorY;
      vel.y = 0;
      groundedNow = true;
      currentSurface = floorSurface;
      standingVehicle = onVeh;
    } else {
      standingVehicle = null;
    }

    isGrounded = groundedNow;

    // World safety floor
    if (pos.y < -16) {
      teleport(GameWorld.teleports.station);
    }
    pos.x = Math.max(-110, Math.min(72, pos.x));
    pos.z = Math.max(-248, Math.min(248, pos.z));
  }

  function update(dt, camera) {
    if (wireHitCooldown > 0) wireHitCooldown -= dt;
    findNearestGrab();

    // Update Grip Stamina
    if (grabbed) {
      const drain = infiniteStamina ? 0 : (3.5 + Math.abs(grabbed.vehicle.speed) * 0.35);
      gripStamina = Math.max(0, gripStamina - drain * dt);
      if (gripStamina <= 0 && !infiniteStamina) {
        toggleGrab();
      }
    } else {
      gripStamina = Math.min(100, gripStamina + 22 * dt);
    }

    if (grabbed) {
      // Lock player cleanly to grabbed vehicle anchor
      const v = grabbed.vehicle;
      pos.set(
        v.x + grabbed.localOffset.x,
        v.y + grabbed.localOffset.y,
        v.z + grabbed.localOffset.z
      );
      vel.set(0, 0, 0);
      standingVehicle = v;
      isGrounded = false;
    } else {
      // 1. Apply momentum inheritance BEFORE movement
      if (standingVehicle) {
        pos.z += standingVehicle.speed * dt;
        // High-speed aerodynamic wind pushback on Sapsan or express trains!
        if (standingVehicle.windForce > 0.5 && Math.abs(standingVehicle.speed) > 20) {
          const push = -Math.sign(standingVehicle.speed) * standingVehicle.windForce * (isCrouching ? 0.25 : 1.0);
          pos.z += push * dt;
        }
      }

      // 2. Player directional movement
      const mag = Math.hypot(input.moveX, input.moveY);
      const isSprinting = (mag > 0.72 || input.sprint) && !isCrouching;
      let moveSpeed = isCrouching ? 4.2 : (isSprinting ? 10.6 : 6.2);
      if (slideTimer > 0) {
        slideTimer -= dt;
        moveSpeed = 11.4;
      }

      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      // Forward = (-sinY, -cosY), Right = (cosY, -sinY)
      const wishX = (-sinY * input.moveY + cosY * input.moveX) * moveSpeed;
      const wishZ = (-cosY * input.moveY - sinY * input.moveX) * moveSpeed;

      if (isGrounded) {
        vel.x = wishX;
        vel.z = wishZ;
      } else {
        // Preserve horizontal inertia while allowing air control
        vel.x += (wishX - vel.x) * Math.min(1, dt * 3.2);
        vel.z += (wishZ - vel.z) * Math.min(1, dt * 1.4);
      }

      // Gravity
      vel.y -= 21.5 * dt;

      const prevY = pos.y;
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      pos.z += vel.z * dt;

      resolveCollisions(prevY);

      // 3. Check Overhead Wires / Catenary Gantries hazard when surfing roofs!
      if (standingVehicle && !isCrouching && wireHitCooldown <= 0) {
        const headY = pos.y + 1.65;
        for (let i = 0; i < GameWorld.gantries.length; i++) {
          const g = GameWorld.gantries[i];
          if (pos.x >= g.minX && pos.x <= g.maxX && Math.abs(pos.z - g.z) < 0.75) {
            if (headY >= g.yBottom && pos.y <= g.yTop) {
              wireHitCooldown = 1.2;
              vel.y = 3.2;
              vel.z = -standingVehicle.dir * 5.0;
              standingVehicle = null;
              isGrounded = false;
              landTilt = 0.22;
              if (window.SoundEngine) SoundEngine.playSpark();
              if (window.AndroidBridge) AndroidBridge.vibrate(65);
              break;
            }
          }
        }
      }
    }

    // Camera FOV & GoPro Action-Cam Effects
    const targetFov = goproMode ? 110 : 75;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
      camera.updateProjectionMatrix();
    }

    crouchBlend += ((isCrouching ? 1 : 0) - crouchBlend) * Math.min(1, dt * 12);
    grabBlend += ((grabbed ? 1 : 0) - grabBlend) * Math.min(1, dt * 12);
    landTilt *= Math.max(0, 1 - dt * 8);

    const walkSpeed = Math.hypot(vel.x, vel.z);
    const activeVehSpeed = standingVehicle ? Math.abs(standingVehicle.speed) : (grabbed ? Math.abs(grabbed.vehicle.speed) : 0);
    const totalSpeed = Math.hypot(walkSpeed, activeVehSpeed);

    if (isGrounded && walkSpeed > 0.8) {
      bobPhase += dt * (walkSpeed * 1.35);
    }

    const bobAmp = goproMode ? 0.065 : 0.032;
    const bobY = (isGrounded && walkSpeed > 0.8) ? Math.sin(bobPhase * 2) * bobAmp : 0;
    const bobX = (isGrounded && walkSpeed > 0.8) ? Math.cos(bobPhase) * bobAmp * 0.6 : 0;

    // High-speed wind shake in GoPro mode
    const shakeAmp = (goproMode ? 0.012 : 0.004) * Math.min(1, activeVehSpeed / 25);
    const shakeX = (Math.random() - 0.5) * shakeAmp;
    const shakeY = (Math.random() - 0.5) * shakeAmp;

    const eyeHeight = 1.65 - crouchBlend * 0.78;
    camera.position.set(pos.x + bobX + shakeX, pos.y + eyeHeight + bobY + shakeY, pos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch - landTilt * 0.7;
    camera.rotation.z = (-input.moveX * (goproMode ? 0.045 : 0.015)) + landTilt * (Math.sin(bobPhase) >= 0 ? 0.5 : -0.5);

    // Animate 3D First-Person Hands/Gloves
    if (handsGroup) {
      const pump = (isGrounded && walkSpeed > 0.8) ? Math.sin(bobPhase) * Math.min(0.14, walkSpeed * 0.014) : 0;
      const idle = Math.sin(performance.now() * 0.0025) * 0.008;

      // Reach forward on grab, pump on sprint, tuck on crouch
      leftArm.position.set(
        -0.28 + grabBlend * 0.12,
        -0.26 + idle + pump * 0.6 + grabBlend * 0.16 - crouchBlend * 0.05,
        -0.38 - pump - grabBlend * 0.18
      );
      leftArm.rotation.x = grabBlend * 0.55 - pump * 1.4;

      rightArm.position.set(
        0.28 - grabBlend * 0.12,
        -0.26 + idle - pump * 0.6 + grabBlend * 0.16 - crouchBlend * 0.05,
        -0.38 + pump - grabBlend * 0.18
      );
      rightArm.rotation.x = grabBlend * 0.55 + pump * 1.4;
    }

    // Update synthesized audio engine
    let nearestDist = 999;
    let nearestSpeed = 0;
    let nearestIsRail = true;
    for (let i = 0; i < GameVehicles.vehicles.length; i++) {
      const v = GameVehicles.vehicles[i];
      const d = Math.hypot(v.x - pos.x, v.y - pos.y, v.z - pos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestSpeed = v.speed;
        nearestIsRail = v.kind === 'rail';
      }
    }
    if (window.SoundEngine) {
      SoundEngine.update(
        dt,
        totalSpeed,
        nearestSpeed,
        nearestDist,
        nearestIsRail,
        isGrounded && walkSpeed > 1.0 && !grabbed,
        currentSurface
      );
    }

    return {
      kmh: Math.round(totalSpeed * 3.6),
      vehicleName: grabbed ? grabbed.vehicle.type : (standingVehicle ? standingVehicle.type : null),
      isGrabbed: !!grabbed,
      nearGrabLabel: nearGrab ? nearGrab.label : null,
      gripStamina,
      isCrouching,
      goproMode
    };
  }

  return {
    init,
    update,
    teleport,
    rotateLook,
    triggerJump,
    toggleGrab,
    setCrouch,
    toggleCrouch,
    setMove: (mx, my, sprint) => { input.moveX = mx; input.moveY = my; input.sprint = !!sprint; },
    setGoPro: (v) => { goproMode = !!v; },
    getGoPro: () => goproMode,
    setInfiniteStamina: (v) => { infiniteStamina = !!v; },
    getInfiniteStamina: () => infiniteStamina,
    pos
  };
})();
