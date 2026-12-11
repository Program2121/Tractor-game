// ============================================================
// config/vehicles.js — हर गाड़ी की सूची: मॉडल-फ़ाइल, HP, वज़न, physics, आवाज़, कैमरा. नई गाड़ी = यहाँ एक एंट्री
// ============================================================
const VEH_DEFS = [
  { id: 'compact', name: 'Compact Tractor', sub: '30 HP • 1,000 kg', icon: '🚜', file: 'assets/models/compact_tractor.glb', build: buildTractorKind,
    start: { x: 60, z: 150, yaw: -Math.PI / 2 }, comY: 0.55, comFrac: 0.35, vibe: 1,
    view: { d: 22, h: 8 }, chase: { d: 28, h: 12 }, ranges: { hp: [10, 90], mass: [600, 2500] },
    phys: { mass: 1000, hp: 30, vmax: 7.5, vref: 4.5, dmax: 0.62, fcapPerHp: 190, stiff: 0.8, idle: 900, rated: 2800 },
    snd: { cyl: 3, f1: 70, f2: 145, f3: 1500, k: 1.0, rasp: 0, turbo: 0, vol: 1.0 } },
  { id: 'row', name: 'Row Crop Tractor', sub: '120 HP • 4,200 kg', icon: '🚜', file: 'assets/models/row_crop_tractor.glb', build: buildTractorKind,
    park: { x: 150, z: 262, yaw: Math.PI }, comY: 1.0, comFrac: 0.38, halfY: 0.8, vibe: 1.2,
    view: { d: 34, h: 12 }, chase: { d: 44, h: 17 }, ranges: { hp: [50, 260], mass: [2500, 9000] },
    phys: { mass: 4200, hp: 120, vmax: 9.5, vref: 5, dmax: 0.60, fcapPerHp: 190, stiff: 0.8, idle: 850, rated: 2300 },
    snd: { cyl: 6, f1: 52, f2: 118, f3: 1250, k: 1.1, rasp: 0, turbo: 0.8, vol: 1.1 } },
  { id: 'loader', name: 'Caterpillar Wheel Loader', sub: '240 HP • 17 टन', icon: '🏗️', file: 'assets/models/wheel_loader_caterpillar.glb', draco: true, build: buildLoaderKind, beeper: true,
    park: { x: 205, z: 262, yaw: Math.PI }, vibe: 1.5,
    view: { d: 58, h: 20 }, chase: { d: 70, h: 26 }, ranges: { hp: [100, 500], mass: [8000, 30000] },
    phys: { mass: 17000, hp: 240, vmax: 9, vref: 4, dmax: 0.5, fcapPerHp: 380, stiff: 0.9, droop: 900, idle: 800, rated: 2100 },
    snd: { cyl: 6, f1: 42, f2: 95, f3: 1000, k: 1.2, rasp: 0, turbo: 1.0, vol: 1.2 } },
  { id: 'truck', name: '6x6 Truck (gltf rig)', sub: '260 HP • 2,400 kg • कार जैसी physics', icon: '🛻', file: 'assets/models/truck_rig.glb', build: buildTruckKind, beeper: true,
    park: { x: 262, z: 262, yaw: Math.PI }, vibe: 0.6,
    view: { d: 42, h: 14 }, chase: { d: 48, h: 17 }, ranges: { hp: [100, 600], mass: [1200, 5000] },
    phys: { mass: 2400, hp: 260, vmax: 38, fadeW: 4, vref: 12, dmax: 0.55, steerRate: 2.2, fcapPerHp: 95, stiff: 1.0, idle: 800, rated: 6500, thrUp: 3.0, awd: false,
            gears: [3.8, 2.4, 1.7, 1.25, 0.95, 0.75], finalDrive: 4.1, shiftUp: 5600, shiftDown: 2300 },
    snd: { cyl: 8, f1: 100, f2: 210, f3: 1800, k: 0.25, rasp: 0.7, turbo: 0, vol: 0.95 } }
];
