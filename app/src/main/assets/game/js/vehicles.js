// Iconic Procedural Russian Transport & AI Traffic Controller
window.GameVehicles = (function () {
  const vehicles = [];
  let sceneRef = null;
  let speedMultiplier = 1.0;

  function makeHeadlights(group, width, y, zFront, zRear, isHeadOnNorth) {
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d });
    const fZ = isHeadOnNorth ? zFront : zRear;
    const rZ = isHeadOnNorth ? zRear : zFront;
    [-width * 0.34, width * 0.34].forEach(lx => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), headMat);
      hl.position.set(lx, y, fZ);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.12), tailMat);
      tl.position.set(lx, y, rZ);
      group.add(tl);
    });
  }

  function addCouplerAndLadder(group, yCoupler, zEnd, dirSign, heightTop, width) {
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x262b30 });
    const gripMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    // SA-3 style Russian coupler (Сцепка)
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.75), metalMat);
    coupler.position.set(0, yCoupler, zEnd + dirSign * 0.38);
    group.add(coupler);

    // Rear ladder & grab rails (Лестница и поручни)
    const ladderX = width * 0.28;
    const ladL = new THREE.Mesh(new THREE.BoxGeometry(0.08, heightTop - yCoupler, 0.08), gripMat);
    ladL.position.set(ladderX - 0.22, (heightTop + yCoupler) / 2, zEnd + dirSign * 0.12);
    group.add(ladL);
    const ladR = ladL.clone();
    ladR.position.x = ladderX + 0.22;
    group.add(ladR);
    for (let ry = yCoupler + 0.4; ry < heightTop; ry += 0.45) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.06), gripMat);
      rung.position.set(ladderX, ry, zEnd + dirSign * 0.12);
      group.add(rung);
    }
  }

  function buildPantograph(group, yRoof, zPos) {
    const pGroup = new THREE.Group();
    pGroup.position.set(0, yRoof, zPos);
    const pMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), pMat);
    leg1.position.set(-0.4, 0.42, 0);
    leg1.rotation.z = -0.45;
    pGroup.add(leg1);
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), pMat);
    leg2.position.set(0.4, 0.42, 0);
    leg2.rotation.z = 0.45;
    pGroup.add(leg2);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.18), new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }));
    shoe.position.set(0, 0.95, 0);
    pGroup.add(shoe);

    // Arc spark sprite/mesh
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    spark.position.set(0, 1.0, 0);
    spark.visible = false;
    pGroup.add(spark);
    group.add(pGroup);
    return spark;
  }

  function createED4M(trackX, zStart, dir) {
    const root = new THREE.Group();
    const carCount = 3;
    const carLen = 17.5;
    const gap = 0.9;
    const totalLen = carCount * carLen + (carCount - 1) * gap;
    const width = 3.25;
    const roofY = 4.35;

    const sideMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getED4MSide() });
    const endMat = new THREE.MeshLambertMaterial({ color: 0x9aa3ad });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x717880 });
    const bogieMat = new THREE.MeshLambertMaterial({ color: 0x202428 });

    const sparks = [];
    const roofBoxes = [];
    const grabPoints = [];

    for (let c = 0; c < carCount; c++) {
      const cz = (c - (carCount - 1) / 2) * (carLen + gap);
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(width, 3.2, carLen),
        [sideMat, sideMat, roofMat, bogieMat, endMat, endMat]
      );
      car.position.set(0, 2.6, cz);
      root.add(car);

      // Roof walkway & HVAC pods
      const walkway = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, carLen - 0.6), new THREE.MeshLambertMaterial({ color: 0x4b5259 }));
      walkway.position.set(0, 4.25, cz);
      root.add(walkway);

      // Bogies
      [-carLen * 0.34, carLen * 0.34].forEach(bz => {
        const bog = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 2.4), bogieMat);
        bog.position.set(0, 0.68, cz + bz);
        root.add(bog);
      });

      if (c === 1) {
        sparks.push(buildPantograph(root, 4.28, cz - 4));
      }

      // Couplers & ladders on front and back of consist
      if (c === 0) {
        addCouplerAndLadder(root, 1.05, cz - carLen / 2, -1, 4.1, width);
        grabPoints.push({ x: 0, y: 1.9, z: cz - carLen / 2 - 0.4, label: 'Coupler / Ladder' });
        grabPoints.push({ x: width * 0.28, y: 3.1, z: cz - carLen / 2 - 0.2, label: 'Rear Ladder' });
      }
      if (c === carCount - 1) {
        addCouplerAndLadder(root, 1.05, cz + carLen / 2, 1, 4.1, width);
        grabPoints.push({ x: 0, y: 1.9, z: cz + carLen / 2 + 0.4, label: 'Coupler / Ladder' });
        grabPoints.push({ x: width * 0.28, y: 3.1, z: cz + carLen / 2 + 0.2, label: 'Rear Ladder' });
      }
      // Roof edge grab anchors on sides
      grabPoints.push({ x: -width / 2 - 0.1, y: 3.7, z: cz, label: 'Roof Edge' });
      grabPoints.push({ x: width / 2 + 0.1, y: 3.7, z: cz, label: 'Roof Edge' });

      roofBoxes.push({ halfW: width / 2, minY: 1.2, maxY: roofY, zMin: cz - carLen / 2, zMax: cz + carLen / 2 });
    }

    makeHeadlights(root, width, 1.5, totalLen / 2 + 0.05, -totalLen / 2 - 0.05, dir > 0);
    root.position.set(trackX, 0, zStart);
    sceneRef.add(root);

    return {
      type: 'Электричка ЭД4М',
      kind: 'rail',
      mesh: root,
      x: trackX,
      y: 0,
      z: zStart,
      dir,
      maxSpeed: 21, // ~75 km/h
      speed: 14 * dir,
      stationZ: 0,
      dwellTimer: 0,
      stoppedAtStation: false,
      loopLimit: 245,
      roofBoxes,
      grabPoints,
      sparks,
      sparkCooldown: 1.5,
      windForce: 0.35
    };
  }

  function createMetroTrain(trackX, zStart, dir, modern = false) {
    const root = new THREE.Group();
    const carCount = 3;
    const carLen = 16.0;
    const gap = 0.7;
    const totalLen = carCount * carLen + (carCount - 1) * gap;
    const width = 2.75;
    const baseY = -11.0;
    const roofY = 3.55;

    const sideMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getMetroSide(modern) });
    const endMat = new THREE.MeshLambertMaterial({ color: modern ? 0x1d252e : 0x18478f });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x5c646d });
    const bogieMat = new THREE.MeshLambertMaterial({ color: 0x1e2124 });

    const roofBoxes = [];
    const grabPoints = [];

    for (let c = 0; c < carCount; c++) {
      const cz = (c - (carCount - 1) / 2) * (carLen + gap);
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(width, 2.9, carLen),
        [sideMat, sideMat, roofMat, bogieMat, endMat, endMat]
      );
      car.position.set(0, 2.05, cz);
      root.add(car);

      if (c === 0) {
        addCouplerAndLadder(root, 0.85, cz - carLen / 2, -1, 3.4, width);
        grabPoints.push({ x: 0, y: 1.6, z: cz - carLen / 2 - 0.35, label: 'Metro Coupler' });
      }
      if (c === carCount - 1) {
        addCouplerAndLadder(root, 0.85, cz + carLen / 2, 1, 3.4, width);
        grabPoints.push({ x: 0, y: 1.6, z: cz + carLen / 2 + 0.35, label: 'Metro Coupler' });
      }
      grabPoints.push({ x: width / 2 + 0.1, y: 3.0, z: cz, label: 'Metro Roof Rail' });
      roofBoxes.push({ halfW: width / 2, minY: 0.7, maxY: roofY, zMin: cz - carLen / 2, zMax: cz + carLen / 2 });
    }

    makeHeadlights(root, width, 1.3, totalLen / 2 + 0.05, -totalLen / 2 - 0.05, dir > 0);
    root.position.set(trackX, baseY, zStart);
    sceneRef.add(root);

    return {
      type: modern ? 'Метро «Москва»' : 'Метро «Номерной»',
      kind: 'rail',
      mesh: root,
      x: trackX,
      y: baseY,
      z: zStart,
      dir,
      maxSpeed: 19,
      speed: 14 * dir,
      stationZ: -20,
      dwellTimer: 0,
      stoppedAtStation: false,
      loopLimit: 245,
      roofBoxes,
      grabPoints,
      sparks: [],
      sparkCooldown: 99,
      windForce: 0.25
    };
  }

  function createTram(trackX, zStart, dir) {
    const root = new THREE.Group();
    const carLen = 13.5;
    const width = 2.55;
    const roofY = 3.45;
    const sideMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getTramSide() });
    const endMat = new THREE.MeshLambertMaterial({ color: 0xc8232c });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xdfd8cc });
    const bogieMat = new THREE.MeshLambertMaterial({ color: 0x222529 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, 2.7, carLen),
      [sideMat, sideMat, roofMat, bogieMat, endMat, endMat]
    );
    body.position.set(0, 1.95, 0);
    root.add(body);

    const sparks = [buildPantograph(root, 3.35, 0)];
    addCouplerAndLadder(root, 0.75, -carLen / 2, -1, 3.2, width);
    addCouplerAndLadder(root, 0.75, carLen / 2, 1, 3.2, width);
    makeHeadlights(root, width, 1.0, carLen / 2 + 0.05, -carLen / 2 - 0.05, dir > 0);

    root.position.set(trackX, 0, zStart);
    sceneRef.add(root);

    return {
      type: 'Трамвай',
      kind: 'rail',
      mesh: root,
      x: trackX,
      y: 0,
      z: zStart,
      dir,
      maxSpeed: 13.5,
      speed: 10 * dir,
      stationZ: dir > 0 ? -80 : 48,
      dwellTimer: 0,
      stoppedAtStation: false,
      loopLimit: 240,
      roofBoxes: [{ halfW: width / 2, minY: 0.6, maxY: roofY, zMin: -carLen / 2, zMax: carLen / 2 }],
      grabPoints: [
        { x: 0, y: 1.4, z: -carLen / 2 - 0.35, label: 'Tram Bumper' },
        { x: 0, y: 1.4, z: carLen / 2 + 0.35, label: 'Tram Bumper' },
        { x: -width / 2 - 0.1, y: 2.9, z: 0, label: 'Tram Roof Rail' }
      ],
      sparks,
      sparkCooldown: 2.2,
      windForce: 0.15
    };
  }

  function createBus(trackX, zStart, dir) {
    const root = new THREE.Group();
    const len = 11.8;
    const width = 2.55;
    const roofY = 3.25;
    const sideMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getBusSide() });
    const endMat = new THREE.MeshLambertMaterial({ color: 0x0d63b8 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1d21 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, 2.65, len),
      [sideMat, sideMat, roofMat, wheelMat, endMat, endMat]
    );
    body.position.set(0, 1.85, 0);
    root.add(body);

    // Wheels
    [-len * 0.32, len * 0.32].forEach(wz => {
      [-width * 0.48, width * 0.48].forEach(wx => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 12), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.48, wz);
        root.add(w);
      });
    });

    // Trolleybus/Bus rear ladder
    addCouplerAndLadder(root, 0.7, dir > 0 ? -len / 2 : len / 2, dir > 0 ? -1 : 1, 3.1, width);
    makeHeadlights(root, width, 0.9, len / 2 + 0.05, -len / 2 - 0.05, dir > 0);
    root.position.set(trackX, 0, zStart);
    sceneRef.add(root);

    return {
      type: 'Автобус ЛиАЗ',
      kind: 'road',
      mesh: root,
      x: trackX,
      y: 0,
      z: zStart,
      dir,
      maxSpeed: 15,
      speed: 12 * dir,
      stationZ: dir > 0 ? 48 : -80,
      dwellTimer: 0,
      stoppedAtStation: false,
      loopLimit: 240,
      roofBoxes: [{ halfW: width / 2, minY: 0.5, maxY: roofY, zMin: -len / 2, zMax: len / 2 }],
      grabPoints: [
        { x: width * 0.28, y: 1.9, z: (dir > 0 ? -len / 2 - 0.2 : len / 2 + 0.2), label: 'Bus Rear Ladder' },
        { x: 0, y: 2.8, z: (dir > 0 ? -len / 2 - 0.15 : len / 2 + 0.15), label: 'Bus Roof Edge' }
      ],
      sparks: [],
      sparkCooldown: 99,
      windForce: 0.2
    };
  }

  function createSapsan(trackX, zStart, dir) {
    const root = new THREE.Group();
    const carCount = 3;
    const carLen = 19.0;
    const gap = 0.5;
    const width = 3.15;
    const roofY = 3.95;

    const sideMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getSapsanSide() });
    const noseMat = new THREE.MeshLambertMaterial({ color: 0xf2f5f7 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xd8dee6 });
    const bogieMat = new THREE.MeshLambertMaterial({ color: 0x22262b });

    const roofBoxes = [];
    const grabPoints = [];

    for (let c = 0; c < carCount; c++) {
      const cz = (c - (carCount - 1) / 2) * (carLen + gap);
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(width, 2.95, carLen),
        [sideMat, sideMat, roofMat, bogieMat, noseMat, noseMat]
      );
      car.position.set(0, 2.4, cz);
      root.add(car);

      // Aerodynamic sloped nose cones on both ends
      if (c === 0 || c === carCount - 1) {
        const sign = c === 0 ? -1 : 1;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.4, 4), noseMat);
        nose.rotation.y = Math.PI / 4;
        nose.rotation.x = sign * Math.PI / 2;
        nose.scale.set(1.0, 1.0, 0.72);
        nose.position.set(0, 1.95, cz + sign * (carLen / 2 + 2.1));
        root.add(nose);
        grabPoints.push({ x: 0, y: 2.1, z: cz + sign * (carLen / 2 + 1.0), label: 'Sapsan Nose Rail' });
      }
      grabPoints.push({ x: -width / 2 - 0.1, y: 3.4, z: cz, label: 'Sapsan Roof Edge' });
      roofBoxes.push({ halfW: width / 2, minY: 1.0, maxY: roofY, zMin: cz - carLen / 2, zMax: cz + carLen / 2 });
    }

    const totalLen = carCount * carLen + (carCount - 1) * gap + 4;
    makeHeadlights(root, width, 1.4, totalLen / 2, -totalLen / 2, dir > 0);
    root.position.set(trackX, 0, zStart);
    sceneRef.add(root);

    return {
      type: 'Сапсан Экспресс',
      kind: 'rail',
      mesh: root,
      x: trackX,
      y: 0,
      z: zStart,
      dir,
      maxSpeed: 52, // ~187 km/h!
      speed: 48 * dir,
      stationZ: null, // Express never stops!
      dwellTimer: 0,
      stoppedAtStation: false,
      loopLimit: 255,
      roofBoxes,
      grabPoints,
      sparks: [],
      sparkCooldown: 99,
      windForce: 1.85 // Strong wind pushback!
    };
  }

  function spawnVehicleNear(kind, playerPos) {
    const zSpawn = Math.max(-200, Math.min(200, playerPos.z - 55));
    let v = null;
    if (kind === 'ed4m') v = createED4M(10.5, zSpawn, 1);
    else if (kind === 'metro') v = createMetroTrain(-15.5, zSpawn, 1, true);
    else if (kind === 'tram') v = createTram(-25.5, zSpawn, 1);
    else if (kind === 'bus') v = createBus(-30.0, zSpawn, 1);
    else if (kind === 'sapsan') v = createSapsan(54.0, zSpawn - 40, 1);
    if (v) {
      vehicles.push(v);
      // Cap total dynamic vehicles to keep 60 FPS smooth
      if (vehicles.length > 14) {
        const old = vehicles.shift();
        sceneRef.remove(old.mesh);
      }
    }
    return v;
  }

  function init(scene) {
    sceneRef = scene;
    // Populate realistic Russian transport traffic across all corridors
    vehicles.push(createED4M(10.5, -140, 1));
    vehicles.push(createED4M(16.5, 110, -1));
    vehicles.push(createMetroTrain(-15.5, -120, 1, false));
    vehicles.push(createMetroTrain(-21.5, 95, -1, true));
    vehicles.push(createTram(-25.5, -150, 1));
    vehicles.push(createTram(-20.5, 120, -1));
    vehicles.push(createBus(-30.0, -40, 1));
    vehicles.push(createBus(-16.0, 140, -1));
    vehicles.push(createSapsan(54.0, -210, 1));
    vehicles.push(createSapsan(62.0, 210, -1));
  }

  function setSpeedMultiplier(mult) {
    speedMultiplier = mult;
  }

  function update(dt) {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const targetMax = v.maxSpeed * speedMultiplier;

      if (speedMultiplier <= 0.01) {
        v.speed *= Math.max(0, 1 - dt * 5);
      } else if (v.stationZ !== null) {
        const distToStation = (v.stationZ - v.z) * v.dir;
        if (v.dwellTimer > 0) {
          v.dwellTimer -= dt;
          v.speed = 0;
        } else if (!v.stoppedAtStation && distToStation > 0 && distToStation < 34) {
          // Smooth braking into station
          const desired = Math.max(0.8, (distToStation / 34) * targetMax);
          v.speed += (desired * v.dir - v.speed) * Math.min(1, dt * 3.5);
          if (distToStation < 1.2) {
            v.speed = 0;
            v.dwellTimer = 4.5; // Station stop dwell
            v.stoppedAtStation = true;
          }
        } else {
          // Smooth acceleration out of station
          v.speed += (targetMax * v.dir - v.speed) * Math.min(1, dt * 1.4);
          if (Math.abs(v.z - v.stationZ) > 55) v.stoppedAtStation = false;
        }
      } else {
        // Express train (Сапсан)
        v.speed += (targetMax * v.dir - v.speed) * Math.min(1, dt * 2.0);
      }

      v.z += v.speed * dt;
      if (v.z > v.loopLimit && v.dir > 0) {
        v.z = -v.loopLimit;
        v.stoppedAtStation = false;
      } else if (v.z < -v.loopLimit && v.dir < 0) {
        v.z = v.loopLimit;
        v.stoppedAtStation = false;
      }

      v.mesh.position.z = v.z;

      // Pantograph electric arc sparks
      if (v.sparks.length > 0 && Math.abs(v.speed) > 2) {
        v.sparkCooldown -= dt;
        if (v.sparkCooldown <= 0) {
          v.sparkCooldown = 1.8 + Math.random() * 4.5;
          v.sparks.forEach(s => { s.visible = true; s.rotation.y = Math.random() * 3; });
          v._sparkFlash = 0.09;
          if (window.SoundEngine) SoundEngine.playSpark();
        } else if (v._sparkFlash > 0) {
          v._sparkFlash -= dt;
          if (v._sparkFlash <= 0) v.sparks.forEach(s => { s.visible = false; });
        }
      }
    }
  }

  return {
    init,
    update,
    spawnVehicleNear,
    setSpeedMultiplier,
    vehicles
  };
})();
