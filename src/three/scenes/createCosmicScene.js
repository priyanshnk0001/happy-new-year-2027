import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { starVertexShader, starFragmentShader } from '../shaders/starShader';
import { orbVertexShader, orbFragmentShader } from '../shaders/orbShader';

function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

// Per-scene visual moods so the cosmic background evolves across all 8 scenes
const SCENE_MOODS = [
  // 0: Arrival — minimal stars and atmospheric darkness
  { orbScale: 0.72, orbInt: 0.62, orbZ: -4.2, ribbonOp: 0.1, starSpeed: 0.006, dustOp: 0.35, fogDensity: 0.022, camZ: 21, bloom: 0.3 },
  // 1: Personal Name Reveal — golden dust gathers, luminous trails
  { orbScale: 1.05, orbInt: 0.92, orbZ: -4.5, ribbonOp: 0.32, starSpeed: 0.015, dustOp: 0.92, fogDensity: 0.015, camZ: 18.5, bloom: 0.42 },
  // 2: Grand 2027 Reveal — metallic luminous expansion
  { orbScale: 1.55, orbInt: 0.56, orbZ: -7.5, ribbonOp: 0.72, starSpeed: 0.028, dustOp: 1.0, fogDensity: 0.01, camZ: 16.8, bloom: 0.52 },
  // 3: Personal Wish — soft golden & blue calm ambience
  { orbScale: 1.25, orbInt: 0.48, orbZ: -8.0, ribbonOp: 0.34, starSpeed: 0.01, dustOp: 0.65, fogDensity: 0.014, camZ: 19.5, bloom: 0.32 },
  // 4: Magic Envelope — concentrated warm glow
  { orbScale: 0.92, orbInt: 0.78, orbZ: -5.8, ribbonOp: 0.22, starSpeed: 0.008, dustOp: 0.72, fogDensity: 0.016, camZ: 18.8, bloom: 0.38 },
  // 5: Constellation — deep cosmic expanse
  { orbScale: 0.4, orbInt: 0.18, orbZ: -12.0, ribbonOp: 0.08, starSpeed: 0.005, dustOp: 0.45, fogDensity: 0.009, camZ: 21.5, bloom: 0.28 },
  // 6: Big Celebration — dynamic bright burst energy
  { orbScale: 1.85, orbInt: 0.65, orbZ: -8.5, ribbonOp: 0.85, starSpeed: 0.036, dustOp: 1.0, fogDensity: 0.008, camZ: 16.2, bloom: 0.56 },
  // 7: Final Moment — serene golden glow
  { orbScale: 1.38, orbInt: 0.58, orbZ: -7.0, ribbonOp: 0.46, starSpeed: 0.012, dustOp: 0.88, fogDensity: 0.012, camZ: 19.0, bloom: 0.4 },
];

export function createCosmicScene(container, options = {}) {
  if (!container || !isWebGLAvailable()) {
    return null;
  }

  const reducedMotion = Boolean(options.reducedMotion);
  const isMobile = window.innerWidth < 768;
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050610, 0.018);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 180);
  camera.position.set(0, 0, isMobile ? 23 : 20);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  let composer = null;
  let bloomPass = null;
  if (!isMobile) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.55, 0.62);
      composer.addPass(bloomPass);
    } catch {
      composer = null;
    }
  }

  scene.add(new THREE.AmbientLight(0x9fb4ff, 0.45));
  const goldLight = new THREE.PointLight(0xe8c77b, 28, 60);
  goldLight.position.set(8, 7, 10);
  scene.add(goldLight);

  const violetLight = new THREE.PointLight(0x8874ff, 22, 60);
  violetLight.position.set(-10, -5, 6);
  scene.add(violetLight);

  const iceLight = new THREE.PointLight(0x91d8ff, 16, 55);
  iceLight.position.set(0, 10, -8);
  scene.add(iceLight);

  const disposables = { geometries: [], materials: [], textures: [] };

  // 1. Starfield
  const starCount = isMobile ? 850 : 2000;
  const starGeo = new THREE.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const starColors = new Float32Array(starCount * 3);
  const palette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#f7e4b2'),
    new THREE.Color('#e8c77b'),
    new THREE.Color('#91d8ff'),
    new THREE.Color('#a798ff'),
  ];

  for (let i = 0; i < starCount; i++) {
    const r = 18 + Math.random() * 72;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.72;
    starPositions[i * 3 + 2] = r * Math.cos(phi) - 10;
    starSizes[i] = Math.random() < 0.12 ? 1.9 + Math.random() * 2.1 : 0.7 + Math.random() * 1.1;
    starPhases[i] = Math.random() * Math.PI * 2;
    const c = palette[Math.floor(Math.random() * palette.length)];
    starColors[i * 3] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.ShaderMaterial({
    vertexShader: starVertexShader,
    fragmentShader: starFragmentShader,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: dpr } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);
  disposables.geometries.push(starGeo);
  disposables.materials.push(starMat);

  // 2. Floating golden stardust
  const dustCount = isMobile ? 160 : 420;
  const dustGeo = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSizes = new Float32Array(dustCount);
  const dustPhases = new Float32Array(dustCount);
  const dustColors = new Float32Array(dustCount * 3);
  const goldCol = new THREE.Color('#e8c77b');
  const brightCol = new THREE.Color('#fff2cf');

  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 32;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 20;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 22 - 2;
    dustSizes[i] = 1.2 + Math.random() * 2.5;
    dustPhases[i] = Math.random() * Math.PI * 2;
    const c = Math.random() > 0.38 ? goldCol : brightCol;
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;
  }

  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));

  const dustMat = new THREE.ShaderMaterial({
    vertexShader: starVertexShader,
    fragmentShader: starFragmentShader,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: dpr } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);
  disposables.geometries.push(dustGeo);
  disposables.materials.push(dustMat);

  // 3. Central Luminous Shader Orb
  const orbGeo = new THREE.SphereGeometry(isMobile ? 2.4 : 3.1, 48, 48);
  const orbMat = new THREE.ShaderMaterial({
    vertexShader: orbVertexShader,
    fragmentShader: orbFragmentShader,
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 0.65 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.set(0, 0, -4.5);
  scene.add(orb);
  disposables.geometries.push(orbGeo);
  disposables.materials.push(orbMat);

  // 4. Metallic Champagne-Gold & Violet Orbiting Ribbons
  const ribbonGroup = new THREE.Group();
  const ribbonMaterials = [];
  const ribbonConfigs = [
    { radiusX: 9.6, radiusY: 4.4, zTilt: 0.35, yTilt: 0.25, color: 0xe8c77b, baseOp: 0.72, thick: 0.048 },
    { radiusX: 11.2, radiusY: 5.6, zTilt: -0.48, yTilt: -0.32, color: 0x8874ff, baseOp: 0.45, thick: 0.034 },
    { radiusX: 8.1, radiusY: 3.5, zTilt: 0.85, yTilt: 0.5, color: 0x91d8ff, baseOp: 0.38, thick: 0.026 },
  ];

  ribbonConfigs.forEach((cfg) => {
    const pts = [];
    const segs = 64;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * cfg.radiusX, Math.sin(a) * cfg.radiusY * 0.6, Math.sin(a) * 3.8));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const tubeGeo = new THREE.TubeGeometry(curve, isMobile ? 64 : 112, cfg.thick, 8, true);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      metalness: 0.88,
      roughness: 0.2,
      emissive: cfg.color,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: cfg.baseOp * 0.15,
    });
    const mesh = new THREE.Mesh(tubeGeo, tubeMat);
    mesh.rotation.z = cfg.zTilt;
    mesh.rotation.y = cfg.yTilt;
    ribbonGroup.add(mesh);
    ribbonMaterials.push({ mat: tubeMat, baseOp: cfg.baseOp });
    disposables.geometries.push(tubeGeo);
    disposables.materials.push(tubeMat);
  });
  ribbonGroup.position.set(0, 0, -5.5);
  scene.add(ribbonGroup);

  // 5. Floating luminous spheres
  const sphereGroup = new THREE.Group();
  const floatSphereGeo = new THREE.SphereGeometry(1, 24, 24);
  disposables.geometries.push(floatSphereGeo);
  const sphereSpecs = [
    { pos: [-8.5, 4.2, -6], r: 0.42, col: 0xe8c77b },
    { pos: [9.1, -3.5, -7], r: 0.56, col: 0x8874ff },
    { pos: [-6.4, -4.6, -4], r: 0.28, col: 0x91d8ff },
    { pos: [7.6, 5.1, -9], r: 0.36, col: 0xf7e4b2 },
    { pos: [0.6, -6.2, -8], r: 0.44, col: 0xe8c77b },
  ];
  const floatSpheres = sphereSpecs.map((spec, idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: spec.col,
      metalness: 0.78,
      roughness: 0.16,
      emissive: spec.col,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.72,
    });
    const mesh = new THREE.Mesh(floatSphereGeo, mat);
    mesh.position.set(...spec.pos);
    mesh.scale.setScalar(spec.r);
    mesh.userData = { basePos: mesh.position.clone(), phase: idx * 1.4 };
    sphereGroup.add(mesh);
    disposables.materials.push(mat);
    return mesh;
  });
  scene.add(sphereGroup);

  // Interaction & Mood State
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let activeSceneIdx = Math.min(Math.max(options.sceneIndex || 0, 0), SCENE_MOODS.length - 1);
  let shakeAmount = 0;
  let pulseAmount = 0;
  let starAngle = 0;
  let rafId = null;
  let isDisposed = false;
  let isHidden = document.hidden;

  const onPointerMove = (e) => {
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    pointer.targetX = (cx / window.innerWidth) * 2 - 1;
    pointer.targetY = -(cy / window.innerHeight) * 2 + 1;
  };

  const onVisibility = () => {
    isHidden = document.hidden;
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('touchmove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);

  const clock = new THREE.Clock();

  const renderFrame = () => {
    if (isDisposed) return;
    rafId = requestAnimationFrame(renderFrame);
    if (isHidden) return;

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    const t = reducedMotion ? elapsed * 0.14 : elapsed;
    const mood = SCENE_MOODS[activeSceneIdx];

    // Smooth pointer parallax
    pointer.x += (pointer.targetX - pointer.x) * 0.045;
    pointer.y += (pointer.targetY - pointer.y) * 0.045;

    // Decay shake & orb pulse
    shakeAmount *= 0.9;
    pulseAmount *= 0.92;

    const sx = shakeAmount > 0.005 ? (Math.random() - 0.5) * shakeAmount : 0;
    const sy = shakeAmount > 0.005 ? (Math.random() - 0.5) * shakeAmount : 0;

    const targetCamZ = mood.camZ + (isMobile ? 2.5 : 0);
    camera.position.x = pointer.x * (isMobile ? 0.85 : 1.75) + sx;
    camera.position.y = pointer.y * (isMobile ? 0.55 : 1.05) + sy;
    camera.position.z += (targetCamZ - camera.position.z) * 0.032;
    camera.lookAt(0, 0, -5);

    scene.fog.density += (mood.fogDensity - scene.fog.density) * 0.03;
    if (bloomPass) {
      bloomPass.strength += (mood.bloom + pulseAmount * 0.35 - bloomPass.strength) * 0.04;
    }

    starMat.uniforms.uTime.value = t;
    dustMat.uniforms.uTime.value = t * 1.15;
    orbMat.uniforms.uTime.value = t + pulseAmount * 1.2;

    starAngle += delta * mood.starSpeed * (reducedMotion ? 0.25 : 1);
    stars.rotation.y = starAngle + pointer.x * 0.04;
    stars.rotation.x = Math.sin(t * 0.08) * 0.03;

    dust.rotation.y = -starAngle * 1.45;
    dust.position.y = Math.sin(t * 0.28) * 0.55;
    dust.scale.setScalar(0.85 + mood.dustOp * 0.28);

    const targetOrbScale = mood.orbScale + pulseAmount * 0.45;
    orb.scale.setScalar(orb.scale.x + (targetOrbScale - orb.scale.x) * 0.035);
    orb.position.z += (mood.orbZ - orb.position.z) * 0.035;
    orbMat.uniforms.uIntensity.value += (mood.orbInt + pulseAmount * 0.65 - orbMat.uniforms.uIntensity.value) * 0.045;

    ribbonGroup.rotation.y = t * (0.07 + mood.starSpeed * 1.6) + pointer.x * 0.14;
    ribbonGroup.rotation.x = Math.sin(t * 0.18) * 0.16;
    ribbonMaterials.forEach(({ mat, baseOp }) => {
      mat.opacity += (baseOp * mood.ribbonOp - mat.opacity) * 0.035;
    });

    floatSpheres.forEach((s) => {
      const { basePos, phase } = s.userData;
      s.position.y = basePos.y + Math.sin(t * 0.55 + phase) * 0.55;
      s.position.x = basePos.x + Math.cos(t * 0.34 + phase) * 0.34;
    });

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  renderFrame();

  return {
    setSceneIndex(index) {
      activeSceneIdx = Math.min(Math.max(index, 0), SCENE_MOODS.length - 1);
    },
    triggerPulse() {
      pulseAmount = 1.0;
    },
    triggerShake(strength = 0.45) {
      if (!reducedMotion) {
        shakeAmount = Math.max(shakeAmount, strength);
      }
    },
    dispose() {
      isDisposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      disposables.textures.forEach((tex) => tex.dispose());
      if (bloomPass) bloomPass.dispose?.();
      if (composer) composer.dispose?.();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
