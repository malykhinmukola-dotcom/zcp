// 100% Procedural Russian Urban, Railway & Underground Metro World
window.GameWorld = (function () {
  const colliders = [];   // { minX, maxX, minY, maxY, minZ, maxZ, surface }
  const ramps = [];       // { minX, maxX, z1, z2, y1, y2, surface }
  const gantries = [];    // { minX, maxX, z, yBottom, yTop } (crouchable low bridges/wires)
  const lightsNight = []; // point/spot lights & emissive mats toggled at night
  const intervalClockCanvases = [];
  const teleports = {
    station: { x: 4.5, y: 1.3, z: 12, yaw: -0.4 },
    depot:   { x: 34.0, y: 1.3, z: -42, yaw: 0.2 },
    metro:   { x: -8.0, y: -9.8, z: -18, yaw: 0.4 },
    district:{ x: -35.0, y: 0.2, z: 10, yaw: -1.1 },
    highspeed:{ x: 47.0, y: 0.2, z: 0, yaw: -1.3 }
  };

  let sceneRef = null;
  let sunLight = null;
  let hemiLight = null;
  let metroLights = [];
  let panelMatDay = null;
  let panelMatNight = null;
  let panelInstanced = null;
  let weatherPoints = null;
  let weatherVel = null;
  let currentWeather = 'clear';
  let currentTod = 'day';
  let crossingArms = [];
  let crossingLights = [];
  let parkedCarsGroup = null;
  let escalatorSteps = [];

  function addBoxCollider(cx, cy, cz, w, h, d, surface = 'concrete') {
    colliders.push({
      minX: cx - w / 2, maxX: cx + w / 2,
      minY: cy - h / 2, maxY: cy + h / 2,
      minZ: cz - d / 2, maxZ: cz + d / 2,
      surface
    });
  }

  function addMeshBox(parent, w, h, d, x, y, z, mat, registerCollider = true, surface = 'concrete') {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    if (registerCollider) addBoxCollider(x, y, z, w, h, d, surface);
    return mesh;
  }

  function buildGroundWithMetroCutout(root) {
    // Ground is at Y = 0, split into slabs leaving a clean shaft/station cutout at X:[-27, 0], Z:[-52, +32]
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x4b5642 });
    const concreteGroundMat = new THREE.MeshLambertMaterial({ color: 0x62676b });

    // West ground (X < -27)
    addMeshBox(root, 120, 1, 560, -87, -0.5, 0, groundMat, true, 'concrete');
    // East ground (X > 0)
    addMeshBox(root, 120, 1, 560, 60, -0.5, 0, concreteGroundMat, true, 'ballast');
    // North of cutout (X: -27..0, Z: -280..-52)
    addMeshBox(root, 27, 1, 228, -13.5, -0.5, -166, concreteGroundMat, true, 'concrete');
    // South of cutout (X: -27..0, Z: +32..+280)
    addMeshBox(root, 27, 1, 248, -13.5, -0.5, 156, concreteGroundMat, true, 'concrete');
    // Bridge roof over underground metro station (so you can walk on the avenue above!)
    // Leaves escalator stairwell opening at X:[-13, -7], Z:[-8, +30]
    addMeshBox(root, 14, 1, 84, -20, -0.5, -10, concreteGroundMat, true, 'concrete');
    addMeshBox(root, 7, 1, 84, -3.5, -0.5, -10, concreteGroundMat, true, 'concrete');
    addMeshBox(root, 6, 1, 44, -10, -0.5, -30, concreteGroundMat, true, 'concrete');
  }

  function buildAvenueAndTramNetwork(root) {
    const asphaltTramMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getAsphalt(true) });
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 520), asphaltTramMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(-24, 0.03, 0);
    root.add(roadMesh);

    // Cross-street at Level Crossing (Z = +92)
    const crossMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getAsphalt(false) });
    const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 115), crossMat);
    crossRoad.rotation.x = -Math.PI / 2;
    crossRoad.rotation.z = Math.PI / 2;
    crossRoad.position.set(18, 0.04, 92);
    root.add(crossRoad);

    // Tram/Bus Stops along Avenue (Z = -80, +48)
    const stopMat = new THREE.MeshLambertMaterial({ color: 0x2f3b47 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x1665b8 });
    [-80, 48].forEach(sz => {
      // West stop (for buses)
      addMeshBox(root, 3.2, 0.25, 10, -35.5, 0.12, sz, stopMat, true, 'concrete');
      addMeshBox(root, 2.8, 0.2, 8.5, -35.5, 2.8, sz, roofMat, true, 'metal');
      addMeshBox(root, 0.2, 2.6, 8.5, -36.8, 1.4, sz, stopMat, true, 'metal');
      // Tram island stop
      addMeshBox(root, 2.4, 0.25, 12, -16.5, 0.12, sz, stopMat, true, 'concrete');
      addMeshBox(root, 2.2, 0.2, 9, -16.5, 2.8, sz, roofMat, true, 'metal');
      addMeshBox(root, 0.18, 2.6, 0.18, -16.5, 1.4, sz - 4, stopMat, false);
      addMeshBox(root, 0.18, 2.6, 0.18, -16.5, 1.4, sz + 4, stopMat, false);
    });

    // Overhead tram catenary poles & wires (Instanced)
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x454d55 });
    const poles = [];
    for (let z = -220; z <= 220; z += 28) {
      poles.push({ x: -35, z });
      poles.push({ x: -13, z });
    }
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poles.length);
    const dummy = new THREE.Object3D();
    poles.forEach((p, i) => {
      dummy.position.set(p.x, 3.1, p.z);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
    });
    root.add(poleInst);

    // Overhead tram wires
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1b2026 });
    [-25.5, -20.5].forEach(wx => {
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 520), wireMat);
      wire.position.set(wx, 5.45, 0);
      root.add(wire);
    });
    for (let z = -220; z <= 220; z += 28) {
      const span = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 0.08), wireMat);
      span.position.set(-24, 5.7, z);
      root.add(span);
      gantries.push({ minX: -35, maxX: -13, z, yBottom: 5.2, yTop: 5.8 });
    }
  }

  function buildPanelDistrict(root) {
    // Instanced Soviet/Russian Panel Apartment Blocks (Панельки)
    panelMatDay = new THREE.MeshLambertMaterial({ map: ProcTextures.getPanelBuilding(false) });
    panelMatNight = new THREE.MeshLambertMaterial({ map: ProcTextures.getPanelBuilding(true) });

    const buildings = [
      { x: -64, z: -155, w: 18, h: 24, d: 34 },
      { x: -64, z: -95,  w: 18, h: 16, d: 30 },
      { x: -64, z: -38,  w: 18, h: 28, d: 32 },
      { x: -64, z: 22,   w: 18, h: 18, d: 30 },
      { x: -64, z: 132,  w: 18, h: 26, d: 36 },
      { x: -64, z: 192,  w: 18, h: 16, d: 32 },
      { x: -94, z: -120, w: 16, h: 30, d: 40 },
      { x: -94, z: -20,  w: 16, h: 22, d: 38 },
      { x: -94, z: 65,   w: 16, h: 30, d: 40 },
      { x: -94, z: 160,  w: 16, h: 24, d: 38 }
    ];

    const unitGeo = new THREE.BoxGeometry(1, 1, 1);
    panelInstanced = new THREE.InstancedMesh(unitGeo, panelMatDay, buildings.length);
    const dummy = new THREE.Object3D();
    buildings.forEach((b, i) => {
      dummy.position.set(b.x, b.h / 2, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      panelInstanced.setMatrixAt(i, dummy.matrix);
      addBoxCollider(b.x, b.h / 2, b.z, b.w, b.h, b.d, 'concrete');
    });
    root.add(panelInstanced);

    // Brick Garages (parkour stepping stones near avenue!)
    const brickMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getBrickGarage() });
    const garageRows = [
      { x: -45, z: -60, count: 5 },
      { x: -45, z: 18,  count: 4 },
      { x: -45, z: 120, count: 5 }
    ];
    garageRows.forEach(row => {
      for (let i = 0; i < row.count; i++) {
        const gz = row.z + i * 6.5;
        addMeshBox(root, 6.2, 3.0, 6.0, row.x, 1.5, gz, brickMat, true, 'concrete');
      }
      // Step-up dumpster / utility box next to first garage
      addMeshBox(root, 2.2, 1.4, 2.2, row.x + 4.3, 0.7, row.z, new THREE.MeshLambertMaterial({ color: 0x3b6e52 }), true, 'metal');
    });

    // Instanced Birch Trees (Берёзы)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 5.0, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getBirchBark() });
    const crownGeo = new THREE.DodecahedronGeometry(2.3, 1);
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x4b8f44 });

    const treeSpots = [];
    for (let z = -190; z <= 190; z += 19) {
      if (Math.abs(z - 92) < 12) continue; // skip cross-street
      treeSpots.push({ x: -39, z: z + (z % 3) });
      treeSpots.push({ x: -50, z: z + 7 });
    }
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeSpots.length);
    treeSpots.forEach((t, i) => {
      const s = 0.85 + (i % 4) * 0.12;
      dummy.position.set(t.x, 2.5 * s, t.z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 5.4 * s, t.z);
      dummy.scale.set(s * 1.1, s * 1.3, s * 1.1);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
    });
    root.add(trunkInst);
    root.add(crownInst);
  }

  function buildRailwayStationAndDepot(root) {
    const ballastMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getBallast() });
    const sleeperMat = new THREE.MeshLambertMaterial({ color: 0x3b3129 });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x9aa4ae });
    const platformMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getPlatformConcrete() });

    // Ballast beds for Commuter Rails (X=10.5, 16.5), Depot Siding (X=34), High-Speed (X=54, 62)
    [10.5, 16.5, 34, 54, 62].forEach((tx, idx) => {
      const len = idx === 2 ? 130 : 520;
      const cz = idx === 2 ? -90 : 0;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, len), ballastMat);
      bed.position.set(tx, 0.08, cz);
      root.add(bed);

      // Left and right steel rails
      [-0.76, 0.76].forEach(rx => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, len), railMat);
        rail.position.set(tx + rx, 0.28, cz);
        root.add(rail);
      });
    });

    // Instanced sleepers across all tracks
    const sleeperGeo = new THREE.BoxGeometry(2.6, 0.12, 0.28);
    const sleeperCoords = [];
    [10.5, 16.5, 54, 62].forEach(tx => {
      for (let z = -255; z <= 255; z += 1.4) sleeperCoords.push({ x: tx, z });
    });
    for (let z = -150; z <= -30; z += 1.5) sleeperCoords.push({ x: 34, z });

    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCoords.length);
    const dummy = new THREE.Object3D();
    sleeperCoords.forEach((s, i) => {
      dummy.position.set(s.x, 0.18, s.z);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i, dummy.matrix);
    });
    root.add(sleeperInst);

    // Commuter Platforms 1 & 2 (X = 4.5 and X = 22.5, Y = 1.15)
    [4.5, 22.5].forEach((px, idx) => {
      addMeshBox(root, 6.2, 1.15, 130, px, 0.575, 0, platformMat, true, 'concrete');
      // End ramps down to track level
      ramps.push({ minX: px - 3, maxX: px + 3, z1: 65, z2: 71, y1: 1.15, y2: 0.0, surface: 'concrete' });
      ramps.push({ minX: px - 3, maxX: px + 3, z1: -71, z2: -65, y1: 0.0, y2: 1.15, surface: 'concrete' });

      // Platform Canopy (RZD grey/green/red roof at Y = 4.55)
      const canopyMat = new THREE.MeshLambertMaterial({ color: 0x3b5249 });
      addMeshBox(root, 4.8, 0.25, 76, px, 4.55, 0, canopyMat, true, 'metal');
      for (let pz = -32; pz <= 32; pz += 16) {
        addMeshBox(root, 0.35, 3.3, 0.35, px, 2.8, pz, new THREE.MeshLambertMaterial({ color: 0x6c757d }), false);
      }

      // Station Signage
      const signMat = new THREE.MeshBasicMaterial({
        map: ProcTextures.getSign(idx === 0 ? 'ВОКЗАЛ • ПЛАТФОРМА 1' : 'ВОКЗАЛ • ПЛАТФОРМА 2', '#1c2b3a', '#ffffff', '#d62828')
      });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.9, 4.2), signMat);
      sign.position.set(px + (idx === 0 ? 2.4 : -2.4), 4.0, 14);
      root.add(sign);
    });

    // Pedestrian Overpass (Пешеходный мост) at Z = -22, deck Y = 7.4
    const bridgeSteel = new THREE.MeshLambertMaterial({ color: 0x5c6670 });
    const cageMat = new THREE.MeshLambertMaterial({ color: 0x2d3339, wireframe: true });
    addMeshBox(root, 56, 0.45, 4.0, 14, 7.2, -22, bridgeSteel, true, 'metal');
    // Safety cage walls & roof (climbable onto roof at Y = 9.9!)
    addMeshBox(root, 56, 2.4, 0.15, 14, 8.5, -24, cageMat, true, 'metal');
    addMeshBox(root, 56, 2.4, 0.15, 14, 8.5, -20, cageMat, true, 'metal');
    addMeshBox(root, 56, 0.2, 4.2, 14, 9.8, -22, bridgeSteel, true, 'metal');
    // Support pillars
    [-11, 4.5, 22.5, 40].forEach(bx => {
      addMeshBox(root, 0.6, 7.2, 0.6, bx, 3.6, -22, bridgeSteel, false);
    });
    // Stairs from Platform 1 (X=4.5) and Avenue (X=-12)
    ramps.push({ minX: 2.5, maxX: 6.5, z1: -34, z2: -22, y1: 1.15, y2: 7.45, surface: 'metal' });
    addMeshBox(root, 4.0, 0.3, 13.5, 4.5, 4.2, -28, bridgeSteel, false); // visual stair slope placeholder
    const stair1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 13.8), bridgeSteel);
    stair1.position.set(4.5, 4.3, -28);
    stair1.rotation.x = Math.atan2(6.3, 12);
    root.add(stair1);

    ramps.push({ minX: 20.5, maxX: 24.5, z1: -34, z2: -22, y1: 1.15, y2: 7.45, surface: 'metal' });
    const stair2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 13.8), bridgeSteel);
    stair2.position.set(22.5, 4.3, -28);
    stair2.rotation.x = Math.atan2(6.3, 12);
    root.add(stair2);

    // Railway Catenary Gantries (X = 7.5 to 20.0, Y = 6.25)
    const gantryMat = new THREE.MeshLambertMaterial({ color: 0x626b73 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1a1e24 });
    for (let z = -230; z <= 230; z += 36) {
      addMeshBox(root, 0.32, 7.2, 0.32, 7.6, 3.6, z, gantryMat, false);
      addMeshBox(root, 0.32, 7.2, 0.32, 19.4, 3.6, z, gantryMat, false);
      addMeshBox(root, 12.4, 0.32, 0.32, 13.5, 6.4, z, gantryMat, false);
      gantries.push({ minX: 7.5, maxX: 19.5, z, yBottom: 5.55, yTop: 6.55 });
    }
    [10.5, 16.5, 54, 62].forEach(wx => {
      const contactWire = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 520), wireMat);
      contactWire.position.set(wx, 5.55, 0);
      root.add(contactWire);
    });

    // High-Speed Rail Corridor Fencing & Gantries (X = 48 .. 68)
    const fenceMat = new THREE.MeshLambertMaterial({ color: 0x56636e });
    addMeshBox(root, 0.25, 2.2, 520, 48.5, 1.1, 0, fenceMat, true, 'metal');
    addMeshBox(root, 0.25, 2.2, 520, 67.5, 1.1, 0, fenceMat, true, 'metal');
    for (let z = -220; z <= 220; z += 40) {
      addMeshBox(root, 0.35, 7.2, 0.35, 50, 3.6, z, gantryMat, false);
      addMeshBox(root, 0.35, 7.2, 0.35, 66, 3.6, z, gantryMat, false);
      addMeshBox(root, 16.5, 0.35, 0.35, 58, 6.4, z, gantryMat, false);
      gantries.push({ minX: 50, maxX: 66, z, yBottom: 5.55, yTop: 6.55 });
    }

    // Level Crossing Barriers at Z = +92
    const barrierMat = new THREE.MeshLambertMaterial({ color: 0xd92626 });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x333940 });
    [[7.5, 85], [19.5, 99]].forEach(([bx, bz], i) => {
      addMeshBox(root, 0.4, 1.4, 0.4, bx, 0.7, bz, postMat, false);
      const armPivot = new THREE.Group();
      armPivot.position.set(bx, 1.15, bz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 6.8), barrierMat);
      arm.position.set(0, 0, i === 0 ? 3.4 : -3.4);
      armPivot.add(arm);
      root.add(armPivot);
      crossingArms.push(armPivot);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2222 })
      );
      lamp.position.set(bx, 2.2, bz);
      root.add(lamp);
      crossingLights.push(lamp);
    });

    // Railway Depot Shed (Депо) at X = 30 .. 41, Z = -135 .. -72
    const depotWallMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getBrickGarage() });
    const depotRoofMat = new THREE.MeshLambertMaterial({ color: 0x3a4752 });
    addMeshBox(root, 0.6, 8.0, 62, 29.2, 4.0, -103, depotWallMat, true, 'concrete');
    addMeshBox(root, 0.6, 8.0, 62, 39.2, 4.0, -103, depotWallMat, true, 'concrete');
    addMeshBox(root, 10.6, 0.5, 62, 34.2, 8.2, -103, depotRoofMat, true, 'metal');
    const depotSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 1.8),
      new THREE.MeshBasicMaterial({ map: ProcTextures.getSign('ДЕПО • ОПАСНО 3000В', '#8c1c1c', '#ffffff', '#facc15') })
    );
    depotSign.position.set(34.2, 6.8, -71.8);
    root.add(depotSign);

    // Parked climbable ED4M static car inside Depot (X = 34, Z = -88)
    buildStaticParkedCar(root, 34, -88);
  }

  function buildStaticParkedCar(root, x, z) {
    parkedCarsGroup = new THREE.Group();
    const sideMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getED4MSide() });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x7e858c });
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.3, 18), sideMat);
    body.position.set(x, 2.55, z);
    parkedCarsGroup.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 18), roofMat);
    roof.position.set(x, 4.35, z);
    parkedCarsGroup.add(roof);
    root.add(parkedCarsGroup);
    addBoxCollider(x, 2.7, z, 3.2, 3.6, 18, 'metal');

    // Service catwalk next to parked car so player can easily climb up
    const catwalkMat = new THREE.MeshLambertMaterial({ color: 0x4f5b66 });
    addMeshBox(root, 1.4, 0.2, 16, x - 2.6, 3.0, z, catwalkMat, true, 'metal');
    ramps.push({ minX: x - 3.3, maxX: x - 1.9, z1: z + 8, z2: z + 15, y1: 3.1, y2: 0.0, surface: 'metal' });
  }

  function buildMetroLine(root) {
    // Street-level Metro Entrance Pavilion (X = -10, Z = +28)
    const pavMat = new THREE.MeshLambertMaterial({ color: 0x26323d });
    addMeshBox(root, 7.6, 3.6, 0.4, -10, 1.8, 31.5, pavMat, true, 'concrete');
    addMeshBox(root, 0.4, 3.6, 8.0, -13.6, 1.8, 27.5, pavMat, true, 'concrete');
    addMeshBox(root, 0.4, 3.6, 8.0, -6.4, 1.8, 27.5, pavMat, true, 'concrete');
    addMeshBox(root, 8.0, 0.35, 8.5, -10, 3.75, 27.5, pavMat, true, 'metal');

    const metroSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.4),
      new THREE.MeshBasicMaterial({ map: ProcTextures.getSign('М • МЕТРОПОЛИТЕН', '#0f3d7a', '#ffffff', '#e63946') })
    );
    metroSign.position.set(-10, 4.4, 23.2);
    metroSign.rotation.y = Math.PI;
    root.add(metroSign);

    // Escalator Descent Ramp from (X=-10, Z=+26, Y=0) down to (X=-10, Z=-4, Y=-10)
    ramps.push({ minX: -12.6, maxX: -7.4, z1: -4, z2: 26, y1: -10.0, y2: 0.0, surface: 'metal' });
    const escLen = Math.hypot(30, 10);
    const escSlope = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.6, escLen),
      new THREE.MeshLambertMaterial({ color: 0x3b4249 })
    );
    escSlope.position.set(-10, -5.2, 11);
    escSlope.rotation.x = Math.atan2(10, 30);
    root.add(escSlope);

    // Escalator glowing handrails & moving step ribs
    const railMat = new THREE.MeshLambertMaterial({ color: 0x16191d });
    [-12.2, -10.0, -7.8].forEach(hx => {
      const hr = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, escLen), railMat);
      hr.position.set(hx, -4.4, 11);
      hr.rotation.x = Math.atan2(10, 30);
      root.add(hr);
    });
    for (let i = 0; i < 18; i++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.12, 0.45),
        new THREE.MeshLambertMaterial({ color: 0x76808a })
      );
      step.userData.t = i / 18;
      root.add(step);
      escalatorSteps.push(step);
    }

    // Underground Metro Station Hall (Y = -10, Z = -50 .. +10, X = -27 .. -2)
    const graniteMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getMetroGranite() });
    const marbleMat = new THREE.MeshLambertMaterial({ map: ProcTextures.getMetroMarble() });
    const platformEdgeMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });

    // Station island platform (X = -11 .. -3, Y = -10, Z = -50 .. +10)
    addMeshBox(root, 9.0, 1.2, 60, -7.5, -10.6, -20, graniteMat, true, 'concrete');
    addMeshBox(root, 0.35, 0.05, 60, -11.8, -9.98, -20, platformEdgeMat, false);
    // Side floor east of escalator
    addMeshBox(root, 5.0, 1.2, 60, -2.5, -10.6, -20, graniteMat, true, 'concrete');

    // Marble columns along platform
    for (let z = -44; z <= 4; z += 12) {
      addMeshBox(root, 1.2, 5.4, 1.2, -5.8, -7.3, z, marbleMat, true, 'concrete');
      // Overhead luminous ceiling strip
      const lightStrip = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.18, 6.0),
        new THREE.MeshBasicMaterial({ color: 0xfff3d6 })
      );
      lightStrip.position.set(-8.5, -4.6, z);
      root.add(lightStrip);
    }

    // Station vault ceiling
    addMeshBox(root, 26, 0.8, 62, -14, -4.1, -20, marbleMat, false);

    // Metro Track Bed (X = -24 .. -12, Y = -11.2, full tunnel length Z = -260 .. +260)
    addMeshBox(root, 14, 0.6, 520, -18.5, -11.5, 0, new THREE.MeshLambertMaterial({ color: 0x26292e }), true, 'ballast');
    [-21.5, -15.5].forEach(tx => {
      [-0.75, 0.75].forEach(rx => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 520), new THREE.MeshLambertMaterial({ color: 0x8f99a3 }));
        rail.position.set(tx + rx, -11.1, 0);
        root.add(rail);
      });
      // Bright yellow/orange third rail (контактный рельс)
      const thirdRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 520), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      thirdRail.position.set(tx - 1.15, -11.0, 0);
      root.add(thirdRail);
    });

    // Interval Clock at south & north ends of metro platform
    [-49, 8].forEach(cz => {
      const cCanvas = document.createElement('canvas');
      cCanvas.width = 256; cCanvas.height = 96;
      const cTex = new THREE.CanvasTexture(cCanvas);
      intervalClockCanvases.push({ canvas: cCanvas, tex: cTex });
      const clockMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.9, 0.3),
        new THREE.MeshBasicMaterial({ map: cTex })
      );
      clockMesh.position.set(-7.5, -6.2, cz);
      root.add(clockMesh);
    });

    // Illuminated Concrete Metro Tunnels (North: Z < -50, South: Z > +10)
    const tunnelMat = new THREE.MeshLambertMaterial({ color: 0x3b4047 });
    const cableMat = new THREE.MeshLambertMaterial({ color: 0x1a1d21 });
    const tunnelLampMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });

    [[-260, -50], [10, 260]].forEach(([z1, z2]) => {
      const len = z2 - z1;
      const midZ = (z1 + z2) / 2;
      // Left wall, right wall, ceiling
      addMeshBox(root, 0.8, 6.2, len, -25.2, -8.3, midZ, tunnelMat, true, 'concrete');
      addMeshBox(root, 0.8, 6.2, len, -11.8, -8.3, midZ, tunnelMat, true, 'concrete');
      addMeshBox(root, 14.2, 0.7, len, -18.5, -4.9, midZ, tunnelMat, true, 'concrete');
      // Tunnel wall cables
      for (let h = -9.6; h <= -7.6; h += 0.65) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), cableMat);
        cab.position.set(-24.7, h, midZ);
        root.add(cab);
      }
      // Tunnel lights every 24m
      for (let lz = z1 + 12; lz < z2; lz += 24) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 1.4), tunnelLampMat);
        lamp.position.set(-18.5, -5.35, lz);
        root.add(lamp);
      }
    });

    // Underground point lights so the metro station is brightly lit even during Day/Night
    [-36, -16, 4].forEach(lz => {
      const pl = new THREE.PointLight(0xffe9c4, 1.2, 34);
      pl.position.set(-8.5, -5.4, lz);
      root.add(pl);
      metroLights.push(pl);
    });
  }

  function buildStreetlights(root) {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x2c343d });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
    for (let z = -180; z <= 180; z += 45) {
      [-34, 4.5].forEach(sx => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.5, 6), poleMat);
        pole.position.set(sx, 3.25, z);
        root.add(pole);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), bulbMat);
        bulb.position.set(sx + (sx < 0 ? 0.6 : -0.6), 6.4, z);
        root.add(bulb);
        lightsNight.push(bulb);
      });
    }
  }

  function buildWeather(root) {
    const count = 900;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    weatherVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 35;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      weatherVel[i] = 0.8 + Math.random() * 0.5;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.22, transparent: true, opacity: 0.7 });
    weatherPoints = new THREE.Points(geo, mat);
    weatherPoints.visible = false;
    root.add(weatherPoints);
  }

  function setTimeOfDay(mode) {
    currentTod = mode;
    if (!sceneRef) return;
    if (mode === 'day') {
      sceneRef.background = new THREE.Color(0x88bde6);
      sceneRef.fog = new THREE.FogExp2(0x88bde6, 0.0042);
      sunLight.color.setHex(0xfff4e0);
      sunLight.intensity = 1.15;
      sunLight.position.set(60, 95, 45);
      hemiLight.color.setHex(0xbfdbfe);
      hemiLight.groundColor.setHex(0x475569);
      hemiLight.intensity = 0.72;
      if (panelInstanced && panelMatDay) panelInstanced.material = panelMatDay;
    } else if (mode === 'sunset') {
      sceneRef.background = new THREE.Color(0xd9724e);
      sceneRef.fog = new THREE.FogExp2(0xc4684d, 0.0052);
      sunLight.color.setHex(0xff9e5e);
      sunLight.intensity = 1.05;
      sunLight.position.set(-90, 26, 65);
      hemiLight.color.setHex(0xfda4af);
      hemiLight.groundColor.setHex(0x312e45);
      hemiLight.intensity = 0.55;
      if (panelInstanced && panelMatNight) panelInstanced.material = panelMatNight;
    } else {
      // Atmospheric Night
      sceneRef.background = new THREE.Color(0x0b1220);
      sceneRef.fog = new THREE.FogExp2(0x0b1220, 0.0068);
      sunLight.color.setHex(0x5274a8);
      sunLight.intensity = 0.35;
      sunLight.position.set(40, 70, -40);
      hemiLight.color.setHex(0x1e293b);
      hemiLight.groundColor.setHex(0x090d16);
      hemiLight.intensity = 0.42;
      if (panelInstanced && panelMatNight) panelInstanced.material = panelMatNight;
    }
    lightsNight.forEach(b => {
      b.material.color.setHex(mode === 'night' ? 0xffe29a : (mode === 'sunset' ? 0xffcc70 : 0x64748b));
    });
  }

  function setWeather(mode) {
    currentWeather = mode;
    if (!weatherPoints) return;
    if (mode === 'clear') {
      weatherPoints.visible = false;
    } else if (mode === 'rain') {
      weatherPoints.visible = true;
      weatherPoints.material.color.setHex(0xa5c8e8);
      weatherPoints.material.size = 0.18;
    } else {
      weatherPoints.visible = true;
      weatherPoints.material.color.setHex(0xf8fafc);
      weatherPoints.material.size = 0.32;
    }
  }

  function update(dt, elapsed, playerPos, nearestTrainToCrossingDist) {
    // Update metro interval clocks
    const sec = Math.floor(elapsed % 120);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    if (Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2)) {
      intervalClockCanvases.forEach(item => {
        const ctx = item.canvas.getContext('2d');
        ctx.fillStyle = '#090d12';
        ctx.fillRect(0, 0, 256, 96);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, 250, 90);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 54px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${mm}:${ss}`, 128, 50);
        item.tex.needsUpdate = true;
      });
    }

    // Animate escalator steps moving smoothly
    escalatorSteps.forEach(step => {
      step.userData.t = (step.userData.t + dt * 0.14) % 1;
      const t = step.userData.t;
      step.position.set(-10, -10 + t * 10, -4 + t * 30);
    });

    // Level crossing barriers lower when a commuter train is near Z = +92
    const trainNear = nearestTrainToCrossingDist < 42;
    const targetRot = trainNear ? 0 : -Math.PI / 2.2;
    crossingArms.forEach(arm => {
      arm.rotation.x += (targetRot - arm.rotation.x) * Math.min(1, dt * 4);
    });
    const flash = trainNear && (Math.sin(elapsed * 10) > 0);
    crossingLights.forEach(l => {
      l.material.color.setHex(flash ? 0xff2020 : 0x451212);
    });

    // Weather particles follow player horizontally
    if (weatherPoints && weatherPoints.visible) {
      weatherPoints.position.set(playerPos.x, Math.max(0, playerPos.y), playerPos.z);
      const posAttr = weatherPoints.geometry.getAttribute('position');
      const arr = posAttr.array;
      const fallSpeed = currentWeather === 'rain' ? 24 : 4.2;
      const drift = currentWeather === 'rain' ? 2.5 : Math.sin(elapsed) * 1.4;
      for (let i = 0; i < weatherVel.length; i++) {
        arr[i * 3 + 1] -= fallSpeed * weatherVel[i] * dt;
        arr[i * 3] += drift * dt;
        if (arr[i * 3 + 1] < -2) {
          arr[i * 3 + 1] = 32;
          arr[i * 3] = (Math.random() - 0.5) * 90;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 90;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  function init(scene) {
    sceneRef = scene;
    const root = new THREE.Group();
    scene.add(root);

    hemiLight = new THREE.HemisphereLight(0xbfdbfe, 0x475569, 0.72);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff4e0, 1.15);
    sunLight.position.set(60, 95, 45);
    scene.add(sunLight);

    buildGroundWithMetroCutout(root);
    buildAvenueAndTramNetwork(root);
    buildPanelDistrict(root);
    buildRailwayStationAndDepot(root);
    buildMetroLine(root);
    buildStreetlights(root);
    buildWeather(root);
    setTimeOfDay('day');
  }

  return {
    init,
    update,
    setTimeOfDay,
    setWeather,
    colliders,
    ramps,
    gantries,
    teleports,
    getCurrentTod: () => currentTod,
    getCurrentWeather: () => currentWeather
  };
})();
