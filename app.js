/**
 * Raptor 3 — Scroll-driven exploded assembly
 * Stack: Three.js (3D) + Lenis (smooth scroll progress)
 *
 * ─── HOW THE WHOLE THING WORKS ──────────────────────────────────────────────
 *
 * LENIS gives us a smooth, momentum-based scroll value (0 → 1).
 * Unlike raw window.scrollY which jumps instantly, Lenis interpolates
 * to the target — so when you stop scrolling, the animation gently
 * decelerates. That's the "floaty" feel you wanted.
 *
 * THREE.JS renders the GLB model. Each of the 24 meshes gets stored
 * with its "home" position (assembled) and an "explode direction"
 * (the vector pointing away from the model's center).
 *
 * Every frame:
 *   partPosition = homePosition + explodeDirection × explodeFactor × strength
 *   explodeFactor = lenis.progress (0 = together, 1 = apart)
 *
 * That's the entire animation. Clean, no GSAP, no anime.js, no ScrollTrigger.
 * ────────────────────────────────────────────────────────────────────────────
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import Lenis from 'lenis';

// ─── DOM refs ────────────────────────────────────────────────────────────────
const canvas       = document.getElementById('c');
const progressFill = document.getElementById('progress-fill');
const stageText    = document.getElementById('stage-text');
const hint         = document.getElementById('hint');

// ─── LENIS SETUP ─────────────────────────────────────────────────────────────
/*
  Lenis replaces native scroll with a smooth lerped version.
  lerp: 0.07 → how quickly it catches up to your finger.
  Lower = more lag = more cinematic float.
  0.1 is "normal smooth", 0.05 is very slow/heavy.
*/
const lenis = new Lenis({
  lerp: 0.07,           // smoothness — the magic number
  smoothWheel: true,
});

// ─── THREE.JS SCENE ──────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080810);

// Subtle exponential fog — parts that fly far away fade into the dark bg
scene.fog = new THREE.FogExp2(0x080810, 0.035);

// Camera — perspective, cinematic 45° FOV
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.01,
  100
);
// We'll set final camera position AFTER model loads, once we know its scale
camera.position.set(0, 1, 10);
camera.lookAt(0, 0, 0);

// Renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
// Better color output
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping      = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type    = THREE.PCFSoftShadowMap;

// ─── LIGHTING ────────────────────────────────────────────────────────────────
/*
  Three-point lighting — the standard in photography/film.
  Key light:  brightest, defines shape
  Fill light: softer, from opposite side, fills shadows
  Rim light:  behind the subject, separates it from background
*/

// Key light — warm white from upper right
const keyLight = new THREE.DirectionalLight(0xffeedd, 3.5);
keyLight.position.set(4, 6, 3);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far  = 50;
scene.add(keyLight);

// Fill light — cool blue from lower left
const fillLight = new THREE.DirectionalLight(0x8899cc, 1.5);
fillLight.position.set(-5, 1, 2);
scene.add(fillLight);

// Rim light — cyan glow from behind (gives the SpaceX aesthetic)
const rimLight = new THREE.DirectionalLight(0x00d9ff, 2.0);
rimLight.position.set(0, -2, -6);
scene.add(rimLight);

// Ambient — low level so nothing is pure black
const ambient = new THREE.AmbientLight(0x112233, 1.0);
scene.add(ambient);

// ─── PART STORAGE ────────────────────────────────────────────────────────────
/*
  For each mesh we store:
    homePos     — its assembled resting position (THREE.Vector3)
    explodeDir  — unit vector pointing away from model center (THREE.Vector3)
    explodeDist — how far it travels at factor=1 (varies per part)
    mesh        — the actual THREE.Mesh
*/
const parts = [];

// How far parts travel when fully exploded.
// Tuned visually — bigger = more dramatic.
const EXPLODE_STRENGTH = 2.8;

// ─── LOAD GLB ────────────────────────────────────────────────────────────────
const loader = new GLTFLoader();

loader.load(
  './spacex_starship_raptor_3_engine.glb',

  // ✅ onLoad
  (gltf) => {
    const model = gltf.scene;

    /*
      CENTER THE MODEL
      The raw GLB is offset (center at roughly x=0, y=0.1, z=4).
      We compute its bounding box and shift the whole model so its
      center lands exactly at world origin (0, 0, 0).
      This makes camera math and explode direction math trivial.
    */
    const box    = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size   = box.getSize(new THREE.Vector3());

    // Shift model to center
    model.position.sub(center);
    scene.add(model);

    /*
      COLLECT ALL MESHES
      The GLB has 24 meshes named Object_3 through Object_26.
      We don't need names — we just need their positions.
    */
    model.traverse((child) => {
      if (!child.isMesh) return;

      // Shadows
      child.castShadow    = true;
      child.receiveShadow = true;

      /*
        EXPLODE DIRECTION
        Get the world-space center of this mesh (after centering the model).
        The direction from model-center (0,0,0) to this mesh's center
        is exactly where it should fly when exploding.
      */
      const meshBox    = new THREE.Box3().setFromObject(child);
      const meshCenter = meshBox.getCenter(new THREE.Vector3());

      // meshCenter IS the direction since model is at origin
      // .normalize() makes it a unit vector (length = 1)
      const explodeDir  = meshCenter.clone().normalize();
      const distFromCenter = meshCenter.length();

      /*
        Parts further from center get a slightly larger explode distance.
        This looks natural — outer parts travel more than inner parts.
      */
      const explodeDist = EXPLODE_STRENGTH * (0.8 + distFromCenter * 0.4);

      parts.push({
        mesh:        child,
        homePos:     child.position.clone(),  // snapshot of resting position
        explodeDir,
        explodeDist,
      });
    });

    console.log(`✓ Loaded ${parts.length} parts`);

    /*
      POSITION CAMERA
      Use the model's actual size to set a good initial camera distance.
      We want to see the whole engine when assembled.
      A good rule: distance ≈ (maxDimension / 2) / tan(FOV/2) × 1.6
    */
    const maxDim = Math.max(size.x, size.y, size.z);
    const fovRad = (camera.fov * Math.PI) / 180;
    const dist   = (maxDim / 2 / Math.tan(fovRad / 2)) * 1.6;

    camera.position.set(dist * 0.4, dist * 0.2, dist);
    camera.lookAt(0, 0, 0);

    // Now kick off the render loop
    tick();
  },

  // 📊 onProgress — log loading percentage
  (progress) => {
    if (progress.total > 0) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      stageText.textContent = `Loading ${pct}%`;
    }
  },

  // ❌ onError
  (err) => {
    console.error('Failed to load GLB:', err);
    stageText.textContent = 'Load error — check console';
  }
);

// ─── STAGE LABELS ────────────────────────────────────────────────────────────
// Text that shows in the bottom-left as you scroll
const STAGES = [
  { at: 0.00, label: 'Assembled'       },
  { at: 0.10, label: 'Disassembling…'  },
  { at: 0.40, label: 'Parts separating' },
  { at: 0.70, label: 'Exploded view'   },
  { at: 0.90, label: 'Full separation' },
];

let lastLabel = '';
function updateStage(progress) {
  let label = STAGES[0].label;
  for (const s of STAGES) {
    if (progress >= s.at) label = s.label;
  }
  if (label !== lastLabel) {
    lastLabel = label;
    stageText.textContent = label;
  }
}

// ─── RENDER LOOP ─────────────────────────────────────────────────────────────
let hintHidden = false;

function tick(time = 0) {
  requestAnimationFrame(tick);

  /*
    LENIS RAF TICK
    Lenis needs to be called every frame with the current timestamp.
    This is what makes it run — it advances its internal lerp animation.
    Inside here, Lenis will call any onScroll callbacks we register.
  */
  lenis.raf(time);

  /*
    GET SMOOTH SCROLL PROGRESS
    lenis.progress is a 0→1 value that smoothly follows scroll position.
    It lags behind your input (due to lerp:0.07), which is the floaty feel.
  */
  const progress = lenis.progress;

  // ── Update HUD ──
  progressFill.style.width = `${progress * 100}%`;
  updateStage(progress);

  // ── Hide scroll hint once we start moving ──
  if (!hintHidden && progress > 0.01) {
    hint.classList.add('gone');
    hintHidden = true;
  }

  // ── Apply explode positions to each part ──
  for (const part of parts) {
    /*
      CORE ANIMATION MATH:
      position = homePosition + (explodeDirection × distance × progress)

      At progress=0: position = homePosition (assembled)
      At progress=1: position = homePosition + explodeDir × explodeDist (exploded)
      At progress=0.5: halfway between — parts drifting apart
    */
    part.mesh.position.x = part.homePos.x + part.explodeDir.x * part.explodeDist * progress;
    part.mesh.position.y = part.homePos.y + part.explodeDir.y * part.explodeDist * progress;
    part.mesh.position.z = part.homePos.z + part.explodeDir.z * part.explodeDist * progress;

    /*
      SUBTLE ROTATION AS PARTS SEPARATE
      Parts rotate slightly as they fly out — makes it feel alive, not mechanical.
      The rotation is proportional to explode direction so each part spins differently.
      maxRotation: ~17° (0.3 radians) at full explosion.
    */
    part.mesh.rotation.x = part.explodeDir.y * progress * 0.3;
    part.mesh.rotation.z = part.explodeDir.x * progress * 0.3;
  }

  /*
    SLOW MODEL ROTATION
    The whole scene rotates very gently on Y axis over time.
    This lets you see all sides without touching anything.
    Rate: one full rotation every ~130 seconds (nearly invisible but present).
  */
  scene.rotation.y = time * 0.00005 + progress * 0.5;

  renderer.render(scene, camera);
}

// ─── RESIZE ──────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});
