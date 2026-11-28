import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  createEcoBuilding,
  createInstancedParkTrees,
  createMonitoringTower,
  createTransitShuttle,
} from '@/src/three/models';
import {
  createAsphaltRoadTexture,
  createContactShadowTexture,
  createFacadeRoughnessTexture,
  createPlazaGroundTexture,
} from '@/src/three/proceduralTextures';

export type CameraPreset = 'overview' | 'tower' | 'transit' | 'aerial';
export type InspectedSubject = 'tower' | 'building' | 'shuttle' | null;

export interface SceneSimulationState {
  aqi: number;
  windSpeedKmh: number;
}

const CAMERA_PRESETS: Record<CameraPreset, {pos: [number, number, number]; target: [number, number, number]}> = {
  overview: {pos: [15.5, 10.5, 17.5], target: [0, 2.2, 0]},
  tower: {pos: [5.4, 4.8, 6.2], target: [0, 3.6, 0]},
  transit: {pos: [8.5, 3.2, 12.2], target: [0, 1.0, 6.4]},
  aerial: {pos: [0.5, 24, 18], target: [0, 0.5, 0]},
};

// Module-scope scratch helpers to prevent GC in animation loop
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _particleMatrix = new THREE.Matrix4();
const _particlePos = new THREE.Vector3();
const _particleQuat = new THREE.Quaternion();
const _particleScale = new THREE.Vector3(1, 1, 1);
const _skyColor = new THREE.Color();
const _beaconColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class UrbanAirSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  private simState: SceneSimulationState;
  private activeTransition: {pos: THREE.Vector3; target: THREE.Vector3} | null = null;
  private fog: THREE.FogExp2;
  private beaconMaterial: THREE.MeshStandardMaterial;
  private anemometerGroup: THREE.Group;
  private shuttleGroup: THREE.Group;
  private shuttleOffset = -14;

  // Particulate instanced field (180 motes)
  private particleMesh: THREE.InstancedMesh;
  private particleMaterial: THREE.MeshBasicMaterial;
  private particleData: Array<{x: number; y: number; z: number; phase: number; size: number}> = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private onInspect: (subject: InspectedSubject) => void;
  private onContextEvent: (lost: boolean) => void;

  private disposables: Array<{dispose: () => void}> = [];

  constructor(
    container: HTMLElement,
    initialState: SceneSimulationState,
    callbacks: {
      onInspect: (subject: InspectedSubject) => void;
      onContextEvent: (lost: boolean) => void;
    },
  ) {
    this.container = container;
    this.simState = {...initialState};
    this.onInspect = callbacks.onInspect;
    this.onContextEvent = callbacks.onContextEvent;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbece7);
    this.fog = new THREE.FogExp2(0xdbece7, 0.015);
    this.scene.fog = this.fog;

    // Studio IBL environment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 180);
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 42;
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.activeTransition = null;
    });

    // Warm sun key + cool hemisphere fill
    const hemi = new THREE.HemisphereLight(0xd8f0f8, 0x697a71, 0.72);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(16, 24, 14);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 64;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -22;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundTex = createPlazaGroundTexture(maxAniso);
    const roadTex = createAsphaltRoadTexture(maxAniso);
    const shadowTex = createContactShadowTexture();
    const roughnessTex = createFacadeRoughnessTexture(maxAniso);
    this.disposables.push(groundTex, roadTex, shadowTex, roughnessTex);

    // Extended natural plaza ground (never boxed inside walls)
    const groundGeo = new THREE.PlaneGeometry(180, 180);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Transit avenue ribbon (offset +0.02 on Y to avoid Z-fighting)
    const roadGeo = new THREE.PlaneGeometry(52, 4.6);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, 0.02, 6.4);
    road.receiveShadow = true;
    this.scene.add(road);

    // Hero composite Air Quality Monitoring Tower
    const tower = createMonitoringTower(this.isSoftwareGl, shadowTex);
    this.beaconMaterial = tower.beaconMaterial;
    this.anemometerGroup = tower.anemometerGroup;
    this.scene.add(tower.group);

    // Composite Eco-Residential Buildings framing the park
    const b1 = createEcoBuilding(5.2, 4.4, 7.2, roughnessTex, shadowTex);
    b1.position.set(-7.5, 0, -5.8);
    const b2 = createEcoBuilding(4.8, 4.6, 5.4, roughnessTex, shadowTex);
    b2.position.set(7.6, 0, -6.2);
    const b3 = createEcoBuilding(4.2, 3.8, 4.2, roughnessTex, shadowTex);
    b3.position.set(-8.8, 0, 12.6);
    this.scene.add(b1, b2, b3);

    // Composite Electric Transit Shuttle
    this.shuttleGroup = createTransitShuttle(shadowTex);
    this.shuttleGroup.position.set(this.shuttleOffset, 0, 6.4);
    this.scene.add(this.shuttleGroup);

    // Instanced Park Trees (26 composite trees along park & plaza perimeter)
    const treePositions = [
      {x: -4.2, z: -2.2, scale: 1.15, tint: 0.1},
      {x: 4.1, z: -2.4, scale: 1.05, tint: -0.1},
      {x: -3.8, z: 2.2, scale: 0.95, tint: 0.2},
      {x: 3.9, z: 2.0, scale: 1.1, tint: 0.0},
      {x: -11.5, z: -1.5, scale: 1.25, tint: -0.2},
      {x: 11.4, z: -1.2, scale: 1.2, tint: 0.15},
      {x: -12.8, z: 2.5, scale: 0.9, tint: 0.05},
      {x: 12.6, z: 2.2, scale: 1.05, tint: -0.15},
      {x: -1.5, z: -9.5, scale: 1.3, tint: 0.12},
      {x: 2.4, z: -10.2, scale: 1.15, tint: -0.08},
      {x: -14.2, z: -9.0, scale: 1.25, tint: 0.2},
      {x: 14.5, z: -9.4, scale: 1.1, tint: -0.12},
      {x: -5.4, z: 10.6, scale: 1.0, tint: 0.05},
      {x: 0.5, z: 10.8, scale: 1.12, tint: -0.05},
      {x: 6.2, z: 10.6, scale: 0.96, tint: 0.14},
      {x: 11.8, z: 11.2, scale: 1.18, tint: -0.1},
      {x: -16.5, z: 11.4, scale: 1.08, tint: 0.18},
      {x: -18.0, z: -4.5, scale: 1.32, tint: -0.15},
      {x: 18.2, z: -3.8, scale: 1.22, tint: 0.08},
      {x: -6.5, z: -14.5, scale: 1.35, tint: 0.0},
      {x: 6.8, z: -14.2, scale: 1.28, tint: 0.15},
      {x: 0.2, z: -16.0, scale: 1.4, tint: -0.12},
      {x: 16.0, z: 13.5, scale: 1.15, tint: 0.1},
      {x: -15.0, z: 16.2, scale: 1.2, tint: -0.05},
      {x: 4.5, z: 15.8, scale: 1.05, tint: 0.16},
      {x: -3.2, z: 15.5, scale: 1.12, tint: -0.18},
    ];
    this.scene.add(createInstancedParkTrees(treePositions));

    // Airborne particulate field (180 instanced motes)
    const particleCount = 180;
    const pGeo = new THREE.OctahedronGeometry(0.065, 0);
    this.particleMaterial = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.45,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, this.particleMaterial, particleCount);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < particleCount; i++) {
      const px = ((i * 37) % 36) - 18;
      const py = 0.6 + ((i * 19) % 100) * 0.08;
      const pz = ((i * 53) % 34) - 17;
      const size = 0.55 + (i % 5) * 0.22;
      this.particleData.push({x: px, y: py, z: pz, phase: i * 0.4, size});
    }
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyAtmosphere();
    this.bindEvents();
    this.tick();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextEvent(true);
  };

  private handleContextRestored = () => {
    this.onContextEvent(false);
  };

  private handlePointerDown = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      const id = hit.object.userData.inspectId as InspectedSubject | undefined;
      if (id) {
        this.onInspect(id);
        return;
      }
    }
  };

  public updateSimulation(next: SceneSimulationState) {
    this.simState = {...next};
    this.applyAtmosphere();
  }

  public setCameraPreset(preset: CameraPreset) {
    const p = CAMERA_PRESETS[preset];
    _camGoalPos.set(...p.pos);
    _camGoalTarget.set(...p.target);
    this.activeTransition = {
      pos: _camGoalPos.clone(),
      target: _camGoalTarget.clone(),
    };
  }

  private applyAtmosphere() {
    const aqi = Math.max(0, Math.min(400, this.simState.aqi));
    const severity = Math.min(1, aqi / 260);

    // Blend sky/fog from crisp pale teal (#dbece7) to dense winter smog (#c7beb1)
    _skyColor.setHex(0xdbece7).lerp(new THREE.Color(0xbdb4a6), severity);
    this.scene.background = _skyColor.clone();
    this.fog.color.copy(_skyColor);
    this.fog.density = 0.008 + severity * 0.036;

    // Update tower status beacon color
    if (aqi <= 50) _beaconColor.setHex(0x0f5e4d);
    else if (aqi <= 100) _beaconColor.setHex(0x0d9488);
    else if (aqi <= 150) _beaconColor.setHex(0xd97706);
    else if (aqi <= 200) _beaconColor.setHex(0xea580c);
    else _beaconColor.setHex(0xdc2626);

    this.beaconMaterial.color.copy(_beaconColor);
    this.beaconMaterial.emissive.copy(_beaconColor);

    this.particleMaterial.opacity = 0.14 + severity * 0.62;
    this.particleMaterial.color.setHex(aqi > 150 ? 0x78716c : 0x64748b);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.08);
    const elapsed = this.clock.elapsedTime;

    // Smooth damped camera preset transition
    if (this.activeTransition) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.activeTransition.pos, alpha);
      this.controls.target.lerp(this.activeTransition.target, alpha);
      if (
        this.camera.position.distanceTo(this.activeTransition.pos) < 0.05 &&
        this.controls.target.distanceTo(this.activeTransition.target) < 0.05
      ) {
        this.activeTransition = null;
      }
    }

    this.controls.update();

    // Rotate 3-cup anemometer proportionally to live wind speed
    const windFactor = Math.max(0.4, this.simState.windSpeedKmh * 0.35);
    this.anemometerGroup.rotation.y += dt * windFactor;

    // Glide electric transit shuttle along avenue
    this.shuttleOffset += dt * 2.6;
    if (this.shuttleOffset > 18) this.shuttleOffset = -18;
    this.shuttleGroup.position.x = this.shuttleOffset;

    // Advect airborne PM motes using pre-allocated math objects
    const windMove = (0.35 + this.simState.windSpeedKmh * 0.14) * dt;
    const visibilityRatio = Math.max(0.15, Math.min(1, this.simState.aqi / 220));
    for (let i = 0; i < this.particleData.length; i++) {
      const p = this.particleData[i];
      p.x += windMove * (0.8 + (i % 3) * 0.15);
      if (p.x > 18) p.x = -18;
      const bobY = p.y + Math.sin(elapsed * 0.9 + p.phase) * 0.18;
      _particlePos.set(p.x, bobY, p.z);
      const s = i / this.particleData.length <= visibilityRatio ? p.size : 0.0001;
      _particleScale.setScalar(s);
      _particleMatrix.compose(_particlePos, _particleQuat, _particleScale);
      this.particleMesh.setMatrixAt(i, _particleMatrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.disposables.forEach((d) => d.dispose());
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
