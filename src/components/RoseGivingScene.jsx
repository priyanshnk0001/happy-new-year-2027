import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';

const BASE = import.meta.env.BASE_URL || '/';
const HUMAN_GLB_URL = `${BASE}models/human/character.glb`;
const ROSE_GLB_URL = `${BASE}models/rose/rose.glb`;

function getBone(root, exactName) {
  let match = null;
  root.traverse((obj) => {
    if (!match && obj.isBone && obj.name === exactName) {
      match = obj;
    }
  });
  return match;
}

function normalizeRose(gltfScene, targetHeight = 0.34) {
  const wrapper = new THREE.Group();
  const meshes = [];
  gltfScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.visible = true;
      meshes.push(obj);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        m.side = THREE.DoubleSide;
        m.needsUpdate = true;
      });
    } else if (obj.isLight || obj.isCamera) {
      obj.visible = false;
    }
  });

  gltfScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3();
  meshes.forEach((m) => rawBox.expandByObject(m));

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  rawBox.getSize(size);
  rawBox.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = targetHeight / maxDim;

  gltfScene.position.set(-center.x, -rawBox.min.y - size.y * 0.28, -center.z);
  wrapper.add(gltfScene);
  wrapper.scale.setScalar(scale);
  return wrapper;
}

export default function RoseGivingScene({ visitorName, reducedMotion = false }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 100);
    camera.position.set(0, 1.32, isMobile ? 2.65 : 2.15);
    camera.lookAt(0, 1.24, 0);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xd9e0ff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.35);
    keyLight.position.set(2.2, 3.4, 3.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9180ff, 1.35);
    rimLight.position.set(-2.4, 2.3, -2.2);
    scene.add(rimLight);

    const goldFill = new THREE.PointLight(0xe8c77b, 2.4, 10);
    goldFill.position.set(0.35, 1.25, 1.9);
    scene.add(goldFill);

    const dustCount = isMobile ? 45 : 90;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 3.8;
      dustPos[i * 3 + 1] = 0.2 + Math.random() * 2.2;
      dustPos[i * 3 + 2] = -0.4 - Math.random() * 2.2;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xe8c77b,
      size: 0.022,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    const loader = new GLTFLoader();
    let mixer = null;
    let disposed = false;
    let rafId = null;
    let poseTl = null;
    let headBoneRef = null;
    let spineBoneRef = null;
    let poseState = null;

    const setupCharacter = (human, animations) => {
      const rawBox = new THREE.Box3().setFromObject(human);
      const rawSize = new THREE.Vector3();
      const rawCenter = new THREE.Vector3();
      rawBox.getSize(rawSize);
      rawBox.getCenter(rawCenter);

      const scale = 1.72 / (rawSize.y || 1);
      human.scale.setScalar(scale);
      human.position.set(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale);
      scene.add(human);

      const focusY = isMobile ? 1.72 * 0.72 : 1.72 * 0.7;
      camera.position.set(0, focusY + 0.06, isMobile ? 2.55 : 2.05);
      camera.lookAt(0, focusY - 0.02, 0);

      const tPoseClip = animations.find((c) => /tpose/i.test(c.name)) || animations[0];
      if (tPoseClip) {
        mixer = new THREE.AnimationMixer(human);
        mixer.clipAction(tPoseClip).play();
        mixer.update(0.01);
      }

      const rShoulder = getBone(human, 'mixamorig:RightShoulder');
      const rArm = getBone(human, 'mixamorig:RightArm');
      const rForeArm = getBone(human, 'mixamorig:RightForeArm');
      const rHand = getBone(human, 'mixamorig:RightHand');
      const lArm = getBone(human, 'mixamorig:LeftArm');
      const lForeArm = getBone(human, 'mixamorig:LeftForeArm');
      const head = getBone(human, 'mixamorig:Head');
      const spine1 = getBone(human, 'mixamorig:Spine1');
      headBoneRef = head;
      spineBoneRef = spine1;

      const fingerNames = [
        'mixamorig:RightHandIndex1',
        'mixamorig:RightHandIndex2',
        'mixamorig:RightHandMiddle1',
        'mixamorig:RightHandMiddle2',
        'mixamorig:RightHandRing1',
        'mixamorig:RightHandRing2',
        'mixamorig:RightHandPinky1',
        'mixamorig:RightHandPinky2',
        'mixamorig:RightHandThumb1',
        'mixamorig:RightHandThumb2',
      ];
      const fingers = fingerNames.map((n) => getBone(human, n)).filter(Boolean);

      if (rHand) {
        loader.load(ROSE_GLB_URL, (roseGltf) => {
          if (disposed) return;
          const roseGroup = normalizeRose(roseGltf.scene, 0.34 / scale);
          roseGroup.position.set(0.015 / scale, 0.085 / scale, 0.025 / scale);
          roseGroup.rotation.set(0.32, 0.1, -0.18);
          rHand.add(roseGroup);
        });
      }

      poseState = {
        rArmX: 1.18, rArmY: 0.06, rArmZ: 0.18,
        rForeX: 0.12, rForeY: -0.1, rForeZ: -0.18,
        rHandX: -0.05, rHandZ: 0.08, rShZ: 0.02,
        lArmX: 1.24, lArmZ: -0.16, lForeX: 0.16,
        spineX: 0.02, headX: 0.02, headY: -0.04, grip: 0.72,
      };

      const applyBones = () => {
        if (!poseState) return;
        if (rShoulder) rShoulder.rotation.z = poseState.rShZ;
        if (rArm) rArm.rotation.set(poseState.rArmX, poseState.rArmY, poseState.rArmZ);
        if (rForeArm) rForeArm.rotation.set(poseState.rForeX, poseState.rForeY, poseState.rForeZ);
        if (rHand) rHand.rotation.set(poseState.rHandX, 0, poseState.rHandZ);
        if (lArm) lArm.rotation.set(poseState.lArmX, 0, poseState.lArmZ);
        if (lForeArm) lForeArm.rotation.x = poseState.lForeX;
        if (spine1) spine1.rotation.x = poseState.spineX;
        if (head) {
          head.rotation.x = poseState.headX;
          head.rotation.y = poseState.headY;
        }
        fingers.forEach((f, idx) => {
          f.rotation.z = idx >= 8 ? poseState.grip * 0.45 : poseState.grip * 0.85;
        });
      };

      applyBones();

      if (reducedMotion) {
        Object.assign(poseState, {
          rArmX: 0.25, rArmY: -0.18, rArmZ: 0.12,
          rForeX: -0.45, rForeY: -0.12, rForeZ: -0.35,
          rHandX: -0.22, spineX: 0.05, headX: 0.04, headY: 0,
        });
        applyBones();
        return;
      }

      poseTl = gsap.timeline({ onUpdate: applyBones });
      poseTl
        .to(poseState, {
          rShZ: -0.06, rArmX: 0.18, rArmY: -0.2, rArmZ: 0.12,
          rForeX: -0.52, rForeY: -0.1, rForeZ: -0.32,
          rHandX: -0.24, rHandZ: -0.05, spineX: 0.06,
          headX: 0.05, headY: 0.02,
          duration: 1.55, ease: 'power2.inOut',
        })
        .to(poseState, {
          rForeX: -0.48, rHandX: -0.28, duration: 1.15, ease: 'sine.inOut',
        });
    };

    loader.load(HUMAN_GLB_URL, (gltf) => {
      if (!disposed) setupCharacter(gltf.scene, gltf.animations || []);
    });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      if (mixer) mixer.update(delta);
      if (!reducedMotion) {
        dust.rotation.y = elapsed * 0.06;
        if (spineBoneRef) spineBoneRef.rotation.z = Math.sin(elapsed * 1.4) * 0.008;
        if (headBoneRef && poseState) headBoneRef.rotation.z = Math.sin(elapsed * 1.1) * 0.015;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      poseTl?.kill();
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      if (mixer) mixer.stopAllAction();
      dustGeo.dispose();
      dustMat.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [reducedMotion]);

  return (
    <div className="rose-overlay" aria-label="3D rose-giving scene">
      <div ref={mountRef} className="rose-webgl-mount" />
      <p className="rose-caption">
        <Sparkles size={13} aria-hidden="true" />
        <span>A rose for you, {visitorName}</span>
        <Sparkles size={13} aria-hidden="true" />
      </p>
    </div>
  );
}
