// ============================================================
// core/scene.js — सीन, कैमरा, रेंडरर, लाइट (सूरज/आसमान)
// ============================================================
// ---------- सीन ----------
const canvas = document.getElementById('canvas3d');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa2d5f7);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 3800);
camera.position.set(86, 12, 158);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 8;
controls.maxDistance = 160;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.autoRotateSpeed = 1.1;
controls.target.set(60, 4, 150);

const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0xb88851, 0.8);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfffaea, 1.55);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.05;
const sb = 55;
sunLight.shadow.camera.left = -sb; sunLight.shadow.camera.right = sb;
sunLight.shadow.camera.top = sb; sunLight.shadow.camera.bottom = -sb;
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 900;
scene.add(sunLight); scene.add(sunLight.target);
