/**
 * Raptor Engine Enhanced Visualization - Bundled Version
 * All code in one file for easy deployment
 */

// ============================================
// CONSTANTS
// ============================================
const ANIMATION_STAGES = {
    INITIALIZING: 0,
    APPROACH: 1,
    ASSEMBLY: 2,
    IGNITION: 3,
    ROTATION: 4,
    ONLINE: 5
};

const STAGE_NAMES = [
    'INITIALIZING',
    'APPROACH SEQUENCE',
    'COMPONENT ASSEMBLY',
    'CORE IGNITION',
    'FINAL ASSEMBLY',
    'RAPTOR 1 ONLINE'
];

const SCROLL_THRESHOLDS = {
    STAGE_1: 0.2,
    STAGE_2: 0.4,
    STAGE_3: 0.6,
    STAGE_4: 0.8,
    STAGE_5: 1.0
};

const CAMERA_CONFIG = {
    FOV: 50,
    NEAR: 0.1,
    FAR: 1000,
    DEFAULT_POSITION: { x: 0, y: 2, z: 25 }
};

// ============================================
// MATH UTILITIES
// ============================================
function lerp(start, end, t) {
    return start + (end - start) * t;
}

function easeInOutCubic(t) {
    return t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

// ============================================
// ANIMATION STATE MANAGER
// ============================================
class AnimationStateManager {
    constructor() {
        this.state = {
            scrollProgress: 0,
            currentStage: ANIMATION_STAGES.INITIALIZING,
            isInteractive: false,
            isExploded: false,
            selectedPart: null,
            cameraMode: 'scroll',
            effectsEnabled: true,
            lodLevel: 'high'
        };
        this.listeners = {};
    }

    updateScrollProgress(progress) {
        const clampedProgress = clamp(progress, 0, 1);
        this.state.scrollProgress = clampedProgress;

        let newStage = ANIMATION_STAGES.INITIALIZING;
        if (clampedProgress < SCROLL_THRESHOLDS.STAGE_1) {
            newStage = ANIMATION_STAGES.APPROACH;
        } else if (clampedProgress < SCROLL_THRESHOLDS.STAGE_2) {
            newStage = ANIMATION_STAGES.ASSEMBLY;
        } else if (clampedProgress < SCROLL_THRESHOLDS.STAGE_3) {
            newStage = ANIMATION_STAGES.IGNITION;
        } else if (clampedProgress < SCROLL_THRESHOLDS.STAGE_4) {
            newStage = ANIMATION_STAGES.ROTATION;
        } else {
            newStage = ANIMATION_STAGES.ONLINE;
        }

        if (newStage !== this.state.currentStage) {
            this.state.currentStage = newStage;
        }
    }

    get(key) {
        return this.state[key];
    }

    set(key, value) {
        this.state[key] = value;
    }
}

// ============================================
// MAIN APPLICATION
// ============================================
class RaptorEngineApp {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.canvas = null;
        this.engineParts = [];
        this.animationState = new AnimationStateManager();
        this.isInitialized = false;
    }

    async init() {
        try {
            console.log('Initializing Raptor Engine Visualization...');
            this.setupThreeJS();
            this.createEngineParts();
            this.setupEventListeners();
            this.setupUI();
            this.animate();
            this.isInitialized = true;
            console.log('✓ Application initialized successfully');
        } catch (error) {
            console.error('Failed to initialize:', error);
            this.showError(error.message);
        }
    }

    setupThreeJS() {
        this.canvas = document.getElementById('raptor-canvas');
        if (!this.canvas) throw new Error('Canvas not found');

        // Scene
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x0a0a0f, 20, 100);
        this.scene.background = new THREE.Color(0x050508);

        // Camera
        this.camera = new THREE.PerspectiveCamera(
            CAMERA_CONFIG.FOV,
            window.innerWidth / window.innerHeight,
            CAMERA_CONFIG.NEAR,
            CAMERA_CONFIG.FAR
        );
        this.camera.position.set(
            CAMERA_CONFIG.DEFAULT_POSITION.x,
            CAMERA_CONFIG.DEFAULT_POSITION.y,
            CAMERA_CONFIG.DEFAULT_POSITION.z
        );
        this.camera.lookAt(0, 0, 0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.setupLighting();
        console.log('✓ Three.js setup complete');
    }

    setupLighting() {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0x4060a0, 0.3);
        this.scene.add(ambientLight);

        // Directional light
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
        directionalLight.position.set(10, 15, 10);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);

        // Rim light
        const rimLight = new THREE.PointLight(0x00d9ff, 0.8, 50);
        rimLight.position.set(-15, 5, 5);
        this.scene.add(rimLight);

        // Core light
        const coreLight = new THREE.PointLight(0xff6b00, 0, 10);
        coreLight.position.set(0, 0, 0);
        coreLight.name = 'coreLight';
        this.scene.add(coreLight);
    }

    createEngineParts() {
        const metalMaterial = new THREE.MeshStandardMaterial({
            color: 0x888888,
            metalness: 0.9,
            roughness: 0.2
        });

        const emissiveMaterial = new THREE.MeshStandardMaterial({
            color: 0x444444,
            metalness: 0.8,
            roughness: 0.3,
            emissive: 0xff6b00,
            emissiveIntensity: 0
        });

        // Base Ring
        const baseRingGeometry = new THREE.TorusGeometry(3, 0.3, 16, 32);
        const baseRing = new THREE.Mesh(baseRingGeometry, metalMaterial);
        baseRing.position.set(0, -2, 0);
        baseRing.rotation.x = Math.PI / 2;
        baseRing.name = 'baseRing';
        this.scene.add(baseRing);
        this.engineParts.push(baseRing);

        // Chamber
        const chamberGeometry = new THREE.CylinderGeometry(2, 2.5, 4, 32);
        const chamber = new THREE.Mesh(chamberGeometry, metalMaterial);
        chamber.position.set(0, 1, 0);
        chamber.name = 'chamber';
        this.scene.add(chamber);
        this.engineParts.push(chamber);

        // Turbopump
        const turbopumpGeometry = new THREE.CylinderGeometry(0.8, 0.8, 2, 24);
        const turbopump = new THREE.Mesh(turbopumpGeometry, metalMaterial);
        turbopump.position.set(3.5, 1, 0);
        turbopump.rotation.z = Math.PI / 2;
        turbopump.name = 'turbopump';
        this.scene.add(turbopump);
        this.engineParts.push(turbopump);

        // Pipes
        const pipeGeometry = new THREE.CylinderGeometry(0.2, 0.2, 3, 12);
        const pipe1 = new THREE.Mesh(pipeGeometry, metalMaterial);
        pipe1.position.set(-2.5, 1, 1);
        pipe1.rotation.x = Math.PI / 4;
        pipe1.name = 'pipe1';
        this.scene.add(pipe1);
        this.engineParts.push(pipe1);

        const pipe2 = new THREE.Mesh(pipeGeometry.clone(), metalMaterial);
        pipe2.position.set(-2.5, 1, -1);
        pipe2.rotation.x = -Math.PI / 4;
        pipe2.name = 'pipe2';
        this.scene.add(pipe2);
        this.engineParts.push(pipe2);

        // Core
        const coreGeometry = new THREE.SphereGeometry(0.8, 32, 32);
        const core = new THREE.Mesh(coreGeometry, emissiveMaterial);
        core.position.set(0, 1, 0);
        core.name = 'core';
        this.scene.add(core);
        this.engineParts.push(core);

        // Nozzle
        const nozzleGeometry = new THREE.ConeGeometry(3.5, 5, 32);
        const nozzle = new THREE.Mesh(nozzleGeometry, metalMaterial);
        nozzle.position.set(0, -4, 0);
        nozzle.name = 'nozzle';
        this.scene.add(nozzle);
        this.engineParts.push(nozzle);

        // Exhaust Ring
        const exhaustRingGeometry = new THREE.TorusGeometry(2.5, 0.2, 16, 32);
        const exhaustRing = new THREE.Mesh(exhaustRingGeometry, metalMaterial);
        exhaustRing.position.set(0, -6, 0);
        exhaustRing.rotation.x = Math.PI / 2;
        exhaustRing.name = 'exhaustRing';
        this.scene.add(exhaustRing);
        this.engineParts.push(exhaustRing);

        console.log(`✓ Created ${this.engineParts.length} engine parts`);
    }

    setupEventListeners() {
        window.addEventListener('scroll', () => {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
            const progress = scrollHeight > 0 ? scrollTop / scrollHeight : 0;
            this.animationState.updateScrollProgress(progress);

            // Update UI
            const progressFill = document.getElementById('progress-fill');
            const stagePercent = document.getElementById('stage-percent');
            const stageLabel = document.querySelector('.stage-label');

            if (progressFill) progressFill.style.width = `${progress * 100}%`;
            if (stagePercent) stagePercent.textContent = `${Math.round(progress * 100)}%`;
            if (stageLabel) stageLabel.textContent = STAGE_NAMES[this.animationState.get('currentStage')];
        });

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'e' || e.key === 'E') {
                this.toggleExplodedView();
            }
        });
    }

    setupUI() {
        const btnExploded = document.getElementById('btn-exploded');
        if (btnExploded) {
            btnExploded.addEventListener('click', () => this.toggleExplodedView());
        }

        const btnSettings = document.getElementById('btn-settings');
        if (btnSettings) {
            btnSettings.addEventListener('click', () => {
                const panel = document.getElementById('settings-panel');
                if (panel) {
                    panel.classList.toggle('hidden');
                }
            });
        }

        const closeSettings = document.getElementById('close-settings');
        if (closeSettings) {
            closeSettings.addEventListener('click', () => {
                const panel = document.getElementById('settings-panel');
                if (panel) panel.classList.add('hidden');
            });
        }
    }

    toggleExplodedView() {
        const isExploded = this.animationState.get('isExploded');
        this.animationState.set('isExploded', !isExploded);
        console.log('Exploded view:', !isExploded);
    }

    animate = () => {
        requestAnimationFrame(this.animate);

        const progress = this.animationState.get('scrollProgress');
        const eased = easeInOutCubic(progress);

        // Update camera based on scroll
        this.updateCameraForScroll(progress);

        // Update engine parts
        this.updateEngineParts(progress);

        this.renderer.render(this.scene, this.camera);
    };

    updateCameraForScroll(progress) {
        // Stage 1: Approach (0-20%)
        if (progress < SCROLL_THRESHOLDS.STAGE_1) {
            const stageProgress = progress / SCROLL_THRESHOLDS.STAGE_1;
            const stageEased = easeInOutCubic(stageProgress);
            this.camera.position.z = lerp(25, 15, stageEased);
            this.camera.position.y = lerp(2, 3, stageEased);
        }
        // Stage 2: Assembly (20-40%)
        else if (progress < SCROLL_THRESHOLDS.STAGE_2) {
            this.camera.position.z = 15;
            this.camera.position.y = 3;
        }
        // Stage 3: Ignition (40-60%)
        else if (progress < SCROLL_THRESHOLDS.STAGE_3) {
            const stageProgress = (progress - SCROLL_THRESHOLDS.STAGE_2) / (SCROLL_THRESHOLDS.STAGE_3 - SCROLL_THRESHOLDS.STAGE_2);
            const stageEased = easeInOutCubic(stageProgress);
            this.camera.position.z = lerp(15, 13, stageEased);
            
            // Update core glow
            const core = this.engineParts.find(p => p.name === 'core');
            if (core && core.material) {
                core.material.emissiveIntensity = stageEased * 2;
            }
        }
        // Stage 4: Rotation (60-80%)
        else if (progress < SCROLL_THRESHOLDS.STAGE_4) {
            const stageProgress = (progress - SCROLL_THRESHOLDS.STAGE_3) / (SCROLL_THRESHOLDS.STAGE_4 - SCROLL_THRESHOLDS.STAGE_3);
            const stageEased = easeInOutCubic(stageProgress);
            const orbitAngle = stageEased * Math.PI * 0.5;
            this.camera.position.x = Math.sin(orbitAngle) * 5;
            this.camera.position.z = 13 + Math.cos(orbitAngle) * 5;
        }
        // Stage 5: Online (80-100%)
        else {
            const stageProgress = (progress - SCROLL_THRESHOLDS.STAGE_4) / (1 - SCROLL_THRESHOLDS.STAGE_4);
            const stageEased = easeInOutCubic(stageProgress);
            this.camera.position.z = lerp(13, 20, stageEased);
            this.camera.position.y = lerp(3, 5, stageEased);
        }

        this.camera.lookAt(0, 0, 0);
    }

    updateEngineParts(progress) {
        const isExploded = this.animationState.get('isExploded');

        this.engineParts.forEach(part => {
            if (isExploded) {
                // Exploded view: move parts away from center
                const direction = part.position.clone().normalize();
                const distance = 15;
                part.position.copy(direction.multiplyScalar(distance));
            }

            // Gentle rotation
            part.rotation.y += 0.001;
        });
    }

    showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = `Error: ${message}`;
        document.body.appendChild(errorDiv);
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.app = new RaptorEngineApp();
        window.app.init();
    });
} else {
    window.app = new RaptorEngineApp();
    window.app.init();
}
