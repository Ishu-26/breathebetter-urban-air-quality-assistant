import * as THREE from 'three';

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

export function createContactShadowPlane(
  shadowTex: THREE.CanvasTexture,
  scaleX: number,
  scaleZ: number,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(scaleX, scaleZ);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

/**
 * Hero Subject: 9-part Urban Air Quality Monitoring & Eco-Pavilion Tower
 * Pivoted at bottom-center (y = 0).
 */
export function createMonitoringTower(
  isSoftwareGl: boolean,
  shadowTex: THREE.CanvasTexture,
): {
  group: THREE.Group;
  beaconMaterial: THREE.MeshStandardMaterial;
  anemometerGroup: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'AirMonitoringStation';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5d1,
    roughness: 0.88,
    metalness: 0.04,
  });

  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88,
  });

  const darkAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0f5e4d,
    roughness: 0.42,
    metalness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.86,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 1.0,
    ior: 1.52,
    thickness: 0.35,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const beaconMaterial = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: 0x0d9488,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.2,
  });

  // 1. Stepped beveled stone plinth (ExtrudeGeometry)
  const plinthShape = createRoundedRectShape(2.8, 2.8, 0.35);
  const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.06,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeo, stoneMat);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  plinth.userData.inspectId = 'tower';
  group.add(plinth);

  // 2. Sculpted concrete pedestal column (LatheGeometry)
  const lathePoints = [
    new THREE.Vector2(0.85, 0),
    new THREE.Vector2(0.75, 0.4),
    new THREE.Vector2(0.46, 1.3),
    new THREE.Vector2(0.36, 2.5),
    new THREE.Vector2(0.48, 2.85),
    new THREE.Vector2(0.0, 2.85),
  ];
  const pedestalGeo = new THREE.LatheGeometry(lathePoints, 24);
  const pedestal = new THREE.Mesh(pedestalGeo, stoneMat);
  pedestal.position.y = 0.38;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  pedestal.userData.inspectId = 'tower';
  group.add(pedestal);

  // 3. Brushed aluminum sensor mast & collar ring
  const mastGeo = new THREE.CylinderGeometry(0.14, 0.2, 2.4, 20);
  const mast = new THREE.Mesh(mastGeo, brushedSteelMat);
  mast.position.y = 4.3;
  mast.castShadow = true;
  mast.userData.inspectId = 'tower';
  group.add(mast);

  // 4. Louvered particulate intake rings (3 stacked beveled rings)
  const louverGeo = new THREE.TorusGeometry(0.42, 0.065, 12, 28);
  louverGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const louver = new THREE.Mesh(louverGeo, darkAccentMat);
    louver.position.y = 3.55 + i * 0.22;
    louver.castShadow = true;
    louver.userData.inspectId = 'tower';
    group.add(louver);
  }

  // 5. Status beacon collar reflecting live AQI severity
  const beaconGeo = new THREE.TorusGeometry(0.45, 0.055, 12, 32);
  beaconGeo.rotateX(Math.PI / 2);
  const beacon = new THREE.Mesh(beaconGeo, beaconMaterial);
  beacon.position.y = 4.25;
  beacon.userData.inspectId = 'tower';
  group.add(beacon);

  // 6. Optical sensor glass dome
  const domeGeo = new THREE.SphereGeometry(0.44, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const dome = new THREE.Mesh(domeGeo, glassMat);
  dome.position.y = 5.45;
  dome.renderOrder = 2;
  dome.userData.inspectId = 'tower';
  group.add(dome);

  // 7. Curved canopy struts (TubeGeometry)
  for (let i = 0; i < 2; i++) {
    const sign = i === 0 ? 1 : -1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * 0.35, 3.1, 0),
      new THREE.Vector3(sign * 1.05, 4.4, 0),
      new THREE.Vector3(sign * 1.15, 5.75, 0),
    ]);
    const strutGeo = new THREE.TubeGeometry(curve, 16, 0.045, 8, false);
    const strut = new THREE.Mesh(strutGeo, brushedSteelMat);
    strut.castShadow = true;
    group.add(strut);
  }

  // 8. Angled solar panel canopy (ExtrudeGeometry)
  const canopyShape = createRoundedRectShape(2.6, 1.35, 0.16);
  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.02,
  });
  canopyGeo.rotateX(-Math.PI / 2);
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x0f2942,
    roughness: 0.18,
    metalness: 0.72,
  });
  const canopy = new THREE.Mesh(canopyGeo, solarMat);
  canopy.position.set(0, 5.85, 0);
  canopy.rotation.x = 0.22;
  canopy.castShadow = true;
  canopy.userData.inspectId = 'tower';
  group.add(canopy);

  // 9. Rotating 3-cup wind anemometer synced with live Open-Meteo wind speed
  const anemometerGroup = new THREE.Group();
  anemometerGroup.position.set(0, 6.2, -0.2);
  const armMat = brushedSteelMat;
  const cupGeo = new THREE.SphereGeometry(0.09, 12, 10, 0, Math.PI);
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const armHolder = new THREE.Group();
    armHolder.rotation.y = angle;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), armMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.x = 0.21;
    const cup = new THREE.Mesh(cupGeo, darkAccentMat);
    cup.position.x = 0.42;
    armHolder.add(arm, cup);
    anemometerGroup.add(armHolder);
  }
  group.add(anemometerGroup);

  group.add(createContactShadowPlane(shadowTex, 3.8, 3.8));
  return {group, beaconMaterial, anemometerGroup};
}

/**
 * 6-Part Eco-Residential Building with green rooftop terrace & solar pergola
 */
export function createEcoBuilding(
  width: number,
  depth: number,
  height: number,
  roughnessTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();

  const podiumMat = new THREE.MeshStandardMaterial({
    color: 0xd6deda,
    roughness: 0.85,
    metalness: 0.05,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f4,
    roughness: 0.55,
    metalness: 0.12,
    roughnessMap: roughnessTex,
  });
  const timberTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f5e4d,
    roughness: 0.45,
    metalness: 0.25,
  });
  const greenRoofMat = new THREE.MeshStandardMaterial({
    color: 0x2f7d5b,
    roughness: 0.92,
    metalness: 0.0,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x163859,
    roughness: 0.2,
    metalness: 0.78,
  });

  // 1. Podium base
  const podiumShape = createRoundedRectShape(width + 0.6, depth + 0.6, 0.22);
  const podiumGeo = new THREE.ExtrudeGeometry(podiumShape, {
    depth: 0.9,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.05,
    bevelThickness: 0.05,
  });
  podiumGeo.rotateX(-Math.PI / 2);
  const podium = new THREE.Mesh(podiumGeo, podiumMat);
  podium.position.y = 0.05;
  podium.castShadow = true;
  podium.receiveShadow = true;
  podium.userData.inspectId = 'building';
  group.add(podium);

  // 2. Main upper mass
  const bodyShape = createRoundedRectShape(width, depth, 0.18);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, towerMat);
  body.position.y = 0.96;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.inspectId = 'building';
  group.add(body);

  // 3. Architectural cornice frame
  const corniceShape = createRoundedRectShape(width + 0.25, depth + 0.25, 0.16);
  const corniceGeo = new THREE.ExtrudeGeometry(corniceShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  corniceGeo.rotateX(-Math.PI / 2);
  const cornice = new THREE.Mesh(corniceGeo, timberTrimMat);
  cornice.position.y = 0.98 + height;
  cornice.castShadow = true;
  cornice.userData.inspectId = 'building';
  group.add(cornice);

  // 4. Vegetated rooftop planter bed
  const roofBedGeo = new THREE.BoxGeometry(width * 0.72, 0.16, depth * 0.72);
  const roofBed = new THREE.Mesh(roofBedGeo, greenRoofMat);
  roofBed.position.y = 1.24 + height;
  roofBed.receiveShadow = true;
  roofBed.userData.inspectId = 'building';
  group.add(roofBed);

  // 5. Tilted rooftop solar panel array
  const solarPanelGeo = new THREE.BoxGeometry(width * 0.45, 0.06, depth * 0.28);
  const solarPanel = new THREE.Mesh(solarPanelGeo, solarMat);
  solarPanel.position.set(0, 1.55 + height, -depth * 0.15);
  solarPanel.rotation.x = 0.28;
  solarPanel.castShadow = true;
  solarPanel.userData.inspectId = 'building';
  group.add(solarPanel);

  // 6. Fresh-air ERV ventilation unit
  const ervGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 14);
  const erv = new THREE.Mesh(ervGeo, podiumMat);
  erv.position.set(width * 0.22, 1.44 + height, depth * 0.2);
  erv.castShadow = true;
  group.add(erv);

  group.add(createContactShadowPlane(shadowTex, width + 1.4, depth + 1.4));
  return group;
}

/**
 * 7-Part Electric Transit Shuttle moving smoothly along the transit lane
 */
export function createTransitShuttle(shadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0f5e4d,
    roughness: 0.28,
    metalness: 0.45,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.42,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.1,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.9,
  });

  // 1. Main beveled chassis
  const chassisShape = createRoundedRectShape(2.9, 1.05, 0.22);
  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.88,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.06,
    bevelThickness: 0.06,
  });
  chassisGeo.rotateX(-Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.position.y = 0.28;
  chassis.castShadow = true;
  chassis.userData.inspectId = 'shuttle';
  group.add(chassis);

  // 2. Wraparound cabin glass band
  const glassGeo = new THREE.BoxGeometry(2.72, 0.42, 1.08);
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.y = 0.88;
  glass.userData.inspectId = 'shuttle';
  group.add(glass);

  // 3. Battery pod on roof
  const podGeo = new THREE.BoxGeometry(1.85, 0.18, 0.72);
  const pod = new THREE.Mesh(podGeo, roofMat);
  pod.position.y = 1.26;
  pod.castShadow = true;
  pod.userData.inspectId = 'shuttle';
  group.add(pod);

  // 4-7. Four wheels with metallic rims
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 18);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.17, 12);
  rimGeo.rotateX(Math.PI / 2);
  const wheelPositions: Array<[number, number]> = [
    [-0.95, 0.52],
    [0.95, 0.52],
    [-0.95, -0.52],
    [0.95, -0.52],
  ];
  for (const [wx, wz] of wheelPositions) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, 0.24, wz);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, 0.24, wz);
    group.add(tire, rim);
  }

  group.add(createContactShadowPlane(shadowTex, 3.4, 1.5));
  return group;
}

/**
 * Instanced Park Trees (Composite flared trunks + layered organic crowns for 26 instances)
 */
export function createInstancedParkTrees(
  positions: Array<{x: number; z: number; scale: number; tint: number}>,
): THREE.Group {
  const treeGroup = new THREE.Group();
  const count = positions.length;

  const trunkPts = [
    new THREE.Vector2(0.18, 0),
    new THREE.Vector2(0.12, 0.4),
    new THREE.Vector2(0.09, 1.45),
    new THREE.Vector2(0.0, 1.5),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 10);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f3a,
    roughness: 0.92,
    metalness: 0.02,
  });

  const lowerCrownGeo = new THREE.DodecahedronGeometry(0.82, 1);
  const upperCrownGeo = new THREE.DodecahedronGeometry(0.62, 1);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const lowerInst = new THREE.InstancedMesh(lowerCrownGeo, crownMat, count);
  const upperInst = new THREE.InstancedMesh(upperCrownGeo, crownMat, count);

  trunkInst.castShadow = true;
  lowerInst.castShadow = true;
  upperInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  positions.forEach((p, idx) => {
    dummy.position.set(p.x, 0, p.z);
    dummy.scale.setScalar(p.scale);
    dummy.rotation.y = idx * 0.7;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, 1.75 * p.scale, p.z);
    dummy.scale.set(p.scale, p.scale * 0.92, p.scale);
    dummy.updateMatrix();
    lowerInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x + 0.14 * p.scale, 2.38 * p.scale, p.z - 0.1 * p.scale);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    upperInst.setMatrixAt(idx, dummy.matrix);

    color.setHSL(0.39 + p.tint * 0.04, 0.46, 0.34 + p.tint * 0.06);
    lowerInst.setColorAt(idx, color);
    color.offsetHSL(0.01, 0.03, 0.05);
    upperInst.setColorAt(idx, color);
  });

  trunkInst.computeBoundingSphere();
  lowerInst.computeBoundingSphere();
  upperInst.computeBoundingSphere();

  treeGroup.add(trunkInst, lowerInst, upperInst);
  return treeGroup;
}
