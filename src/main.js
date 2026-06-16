import * as THREE from 'three';
import headUrl from '../groggy-head.png';

const CONFIG = {
  name: 'Groggy Grog',
  from: 'Enzo',
  gift: 'Un açaï bowl',
  giftLink: '#',
  shopName: 'Oakberry',
  shopAddress: '3 Rue Lieutaud, Aix-en-Provence',
};

const canvas = document.querySelector('#game');
const intro = document.querySelector('#intro');
const result = document.querySelector('#result');
const startButton = document.querySelector('#startButton');
const hud = document.querySelector('#hud');
const fruitCounter = document.querySelector('#fruitCounter');
const controlsHint = document.querySelector('#controlsHint');
const progressBar = document.querySelector('#progressBar');
const stageLabel = document.querySelector('#stageLabel');
const placeLabel = document.querySelector('#placeLabel');
const energyBars = document.querySelector('#energyBars');
const blueberryCount = document.querySelector('#blueberryCount');
const raspberryCount = document.querySelector('#raspberryCount');
const currantCount = document.querySelector('#currantCount');
const toast = document.querySelector('#toast');
const damage = document.querySelector('#damage');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf7d8de);
scene.fog = new THREE.Fog(0xf1d5cf, 22, 88);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 180);
camera.position.set(0, 4.3, 8.8);

const hemi = new THREE.HemisphereLight(0xfff2df, 0x66806e, 2.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d5, 3.2);
sun.position.set(-8, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -18;
sun.shadow.camera.right = 18;
sun.shadow.camera.top = 18;
sun.shadow.camera.bottom = -18;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 45;
scene.add(sun);

const world = new THREE.Group();
scene.add(world);

const clock = new THREE.Clock();
const lanes = [-1.72, 0, 1.72];
const PLAYER_Z = 2.35;
const SEGMENT_LENGTH = 12;
const SEGMENT_COUNT = 10;
const ROAD_WIDTH = 8.6;
const GAME_TARGET_SECONDS = 29;
const JUMP_VELOCITY = 7.4;
const GRAVITY_UP = 17.5;   // gravité quand on monte
const GRAVITY_DOWN = 24.0; // chute plus rapide = saut plus "punchy" et lisible

const state = {
  running: false,
  finished: false,
  elapsed: 0,
  progress: 0,
  speed: 10.6,
  lane: 1,
  laneTarget: 1,
  laneVel: 0,
  jumpY: 0,
  jumpV: 0,
  coyote: 0,
  jumpBuffer: 0,
  duckTimer: 0,
  energy: 3,
  invulnerable: 0,
  shake: 0,
  berryBoost: 0,
  berryMeter: 0,
  obstaclesSpawned: 0,
  stage: 0,
  shopSpawned: false,
  ending: false,
  counts: { blueberry: 0, raspberry: 0, currant: 0 },
};

const reusable = {
  obstacles: [],
  fruits: [],
};

const mat = {
  road: new THREE.MeshStandardMaterial({ color: 0x8b8f96, roughness: 0.93 }),
  roadWarm: new THREE.MeshStandardMaterial({ color: 0x9b9288, roughness: 0.92 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 1 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x7fbe78, roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x8c6651, roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x63bd79, roughness: 1 }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x8ad58b, roughness: 1 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xfff4dd, roughness: 0.9 }),
  terracotta: new THREE.MeshStandardMaterial({ color: 0xd98568, roughness: 0.95 }),
  mint: new THREE.MeshStandardMaterial({ color: 0x83dfbd, roughness: 0.75 }),
  pink: new THREE.MeshStandardMaterial({ color: 0xff6fa8, roughness: 0.65 }),
  lavender: new THREE.MeshStandardMaterial({ color: 0xa98be7, roughness: 0.72 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x3c3d46, roughness: 0.6 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x7b828a, metalness: 0.55, roughness: 0.35 }),
  basket: new THREE.MeshStandardMaterial({ color: 0xd9ac73, roughness: 0.95 }),
  berryBlue: new THREE.MeshStandardMaterial({ color: 0x5650c9, roughness: 0.55, emissive: 0x17113c, emissiveIntensity: 0.22 }),
  berryRaspberry: new THREE.MeshStandardMaterial({ color: 0xe13f70, roughness: 0.52, emissive: 0x3a0717, emissiveIntensity: 0.18 }),
  berryCurrant: new THREE.MeshStandardMaterial({ color: 0xd72d54, roughness: 0.48, emissive: 0x35030c, emissiveIntensity: 0.2 }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff985f, roughness: 0.65 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x8fcfe3, roughness: 0.75 }),
};

function makeBox(w, h, d, material, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function cylinderBetween(a, b, radius, material) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const length = direction.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  return mesh;
}

function createCanvasText(text, fg = '#2e2930', bg = '#ffffff', width = 512, height = 160) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, width, height);
  x.fillStyle = fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '900 70px Inter, Arial';
  x.fillText(text, width / 2, height / 2 + 3);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function makeTree(scale = 1) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 2.4 * scale, 7), mat.trunk);
  trunk.position.y = 1.2 * scale;
  trunk.castShadow = true;
  const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 * scale, 1), mat.leaf);
  crown1.position.set(-0.25 * scale, 2.55 * scale, 0);
  crown1.castShadow = true;
  const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72 * scale, 1), mat.leafLight);
  crown2.position.set(0.45 * scale, 2.7 * scale, 0.05 * scale);
  crown2.castShadow = true;
  group.add(trunk, crown1, crown2);
  return group;
}

function makeHouse(colorMaterial = mat.cream) {
  const group = new THREE.Group();
  const body = makeBox(3.1, 3.3, 2.2, colorMaterial);
  body.position.y = 1.65;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.25, 4), mat.terracotta);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.9;
  roof.castShadow = true;
  const door = makeBox(0.55, 1.25, 0.08, mat.basket, false, false);
  door.position.set(0, 0.63, 1.14);
  group.add(body, roof, door);
  [-0.9, 0.9].forEach((x) => {
    const windowMesh = makeBox(0.48, 0.55, 0.08, mat.blue, false, false);
    windowMesh.position.set(x, 2.1, 1.14);
    group.add(windowMesh);
  });
  return group;
}

function makeCafeTable() {
  const group = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 18), mat.cream);
  top.position.y = 0.8;
  top.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.75, 8), mat.dark);
  leg.position.y = 0.4;
  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.5, 20), mat.pink);
  umbrella.position.y = 2.05;
  umbrella.rotation.x = Math.PI;
  umbrella.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), mat.dark);
  pole.position.y = 1.35;
  group.add(top, leg, umbrella, pole);
  return group;
}

function makeFountain() {
  const group = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.55, 0.42, 24), mat.cream);
  basin.position.y = 0.2;
  basin.castShadow = true;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.05, 24), new THREE.MeshStandardMaterial({ color: 0x8bd7ec, roughness: 0.25, metalness: 0.05 }));
  water.position.y = 0.43;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.5, 12), mat.cream);
  column.position.y = 1.1;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, 0.2, 18), mat.cream);
  bowl.position.y = 1.8;
  group.add(basin, water, column, bowl);
  return group;
}

function makeBuilding(color = 0xf2d8bd, width = 3.4, height = 5.2) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const body = makeBox(width, height, 2.4, material);
  body.position.y = height / 2;
  group.add(body);
  const rows = Math.max(2, Math.floor(height / 1.5));
  for (let row = 0; row < rows; row++) {
    for (const x of [-0.85, 0.85]) {
      const win = makeBox(0.48, 0.62, 0.08, mat.blue, false, false);
      win.position.set(x * (width / 3.4), 1.15 + row * 1.25, 1.24);
      group.add(win);
    }
  }
  return group;
}

function setShadowRecursive(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

const roadSegments = [];
function createRoadSegment(index) {
  const group = new THREE.Group();
  group.position.z = -index * SEGMENT_LENGTH;
  group.userData.stage = -1;

  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH), mat.road);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  road.receiveShadow = true;
  road.name = 'road';
  group.add(road);

  const leftSidewalk = makeBox(2.4, 0.22, SEGMENT_LENGTH, mat.sidewalk, false, true);
  leftSidewalk.position.set(-(ROAD_WIDTH / 2 + 1.2), 0.08, 0);
  const rightSidewalk = leftSidewalk.clone();
  rightSidewalk.position.x *= -1;
  group.add(leftSidewalk, rightSidewalk);

  const laneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62 });
  for (const x of [-ROAD_WIDTH / 6, ROAD_WIDTH / 6]) {
    for (let z = -SEGMENT_LENGTH / 2 + 1; z < SEGMENT_LENGTH / 2; z += 2.4) {
      const marker = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.05), laneMat);
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x, 0.012, z);
      group.add(marker);
    }
  }

  const props = new THREE.Group();
  props.name = 'props';
  group.add(props);
  world.add(group);
  roadSegments.push(group);
  rebuildSegment(group, 0);
}

function clearGroup(group) {
  while (group.children.length) {
    const child = group.children.pop();
    child.traverse?.((obj) => {
      if (obj.geometry && !obj.userData.sharedGeometry) obj.geometry.dispose?.();
    });
  }
}

function rebuildSegment(segment, stage) {
  if (segment.userData.stage === stage) return;
  segment.userData.stage = stage;
  const road = segment.getObjectByName('road');
  road.material = stage === 0 ? mat.road : mat.roadWarm;
  const props = segment.getObjectByName('props');
  clearGroup(props);

  const localRandom = (n) => {
    const v = Math.sin((segment.position.z + n * 47.13) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };

  if (stage === 0) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tree = makeTree(0.85 + localRandom(i) * 0.22);
      tree.position.set(side * (5.4 + localRandom(i + 9) * 1.2), 0.18, -4.5 + i * 3.1);
      props.add(tree);
    }
    if (localRandom(12) > 0.42) {
      const house = makeHouse(localRandom(13) > 0.5 ? mat.cream : new THREE.MeshStandardMaterial({ color: 0xf4c9c9, roughness: 0.95 }));
      house.scale.setScalar(0.78);
      house.position.set(localRandom(14) > 0.5 ? -7.4 : 7.4, 0.16, -1.2);
      house.rotation.y = localRandom(14) > 0.5 ? Math.PI / 2 : -Math.PI / 2;
      props.add(house);
    }
  } else if (stage === 1) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tree = makeTree(1.05);
      tree.position.set(side * 5.45, 0.18, -4.6 + i * 3.1);
      tree.scale.y = 1.22;
      props.add(tree);
    }
    if (localRandom(15) > 0.55) {
      const cafe = makeCafeTable();
      cafe.position.set(localRandom(16) > 0.5 ? -6.6 : 6.6, 0.18, 0.5);
      props.add(cafe);
    } else {
      const fountain = makeFountain();
      fountain.scale.setScalar(0.72);
      fountain.position.set(localRandom(16) > 0.5 ? -6.8 : 6.8, 0.16, 0.4);
      props.add(fountain);
    }
  } else {
    const palettes = [0xf2d8bd, 0xe7c5b3, 0xf2e0c5, 0xdcc7d8];
    for (const side of [-1, 1]) {
      const building = makeBuilding(palettes[Math.floor(localRandom(20 + side) * palettes.length)], 3.2 + localRandom(22 + side) * 0.7, 4.8 + localRandom(24 + side) * 1.6);
      building.position.set(side * 6.6, 0.18, localRandom(25 + side) * 2 - 1);
      building.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      props.add(building);
      const awning = makeBox(1.65, 0.14, 1.1, side === -1 ? mat.pink : mat.mint, false, false);
      awning.position.set(side * 5.15, 2.25, -1.5 + localRandom(28 + side) * 3);
      awning.rotation.z = side * 0.22;
      props.add(awning);
    }
  }
  setShadowRecursive(props);
}

for (let i = 0; i < SEGMENT_COUNT; i++) createRoadSegment(i);

function createBikeRider() {
  const group = new THREE.Group();
  group.position.set(0, 0.1, PLAYER_Z);

  const wheels = [];
  for (const z of [-0.57, 0.57]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 24), mat.dark);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.44, z);
    wheel.castShadow = true;
    group.add(wheel);
    wheels.push(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), mat.metal);
    hub.rotation.z = Math.PI / 2;
    hub.position.copy(wheel.position);
    group.add(hub);
  }

  const frameA = cylinderBetween(new THREE.Vector3(0, 0.48, -0.52), new THREE.Vector3(0, 0.92, 0.08), 0.045, mat.pink);
  const frameB = cylinderBetween(new THREE.Vector3(0, 0.48, 0.52), new THREE.Vector3(0, 0.92, 0.08), 0.045, mat.pink);
  const frameC = cylinderBetween(new THREE.Vector3(0, 0.48, -0.52), new THREE.Vector3(0, 0.48, 0.52), 0.045, mat.pink);
  group.add(frameA, frameB, frameC);

  const basket = makeBox(0.65, 0.36, 0.48, mat.basket);
  basket.position.set(0, 1.0, -0.72);
  group.add(basket);

  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0, 0.08);
  group.add(riderGroup);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.55, 5, 10), mat.lavender);
  torso.position.set(0, 1.45, 0.12);
  torso.rotation.x = -0.18;
  torso.castShadow = true;
  riderGroup.add(torso);

  const headTexture = new THREE.TextureLoader().load(headUrl);
  headTexture.colorSpace = THREE.SRGBColorSpace;
  const headMaterial = new THREE.SpriteMaterial({ map: headTexture, transparent: true, depthWrite: false });
  const head = new THREE.Sprite(headMaterial);
  head.scale.set(0.94, 0.94, 1);
  head.position.set(0, 2.08, 0.34);
  riderGroup.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), mat.mint);
  helmet.position.set(0, 2.22, 0.20);
  helmet.scale.z = 0.48;
  helmet.castShadow = true;
  riderGroup.add(helmet);

  const leftArm = cylinderBetween(new THREE.Vector3(-0.19, 1.6, 0.02), new THREE.Vector3(-0.28, 1.2, -0.45), 0.045, mat.cream);
  const rightArm = cylinderBetween(new THREE.Vector3(0.19, 1.6, 0.02), new THREE.Vector3(0.28, 1.2, -0.45), 0.045, mat.cream);
  riderGroup.add(leftArm, rightArm);

  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, 1.18, 0.15);
  rightLegPivot.position.set(0.11, 1.18, 0.15);
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.75, 8), mat.dark);
  const rightLeg = leftLeg.clone();
  leftLeg.position.y = -0.36;
  rightLeg.position.y = -0.36;
  leftLegPivot.add(leftLeg);
  rightLegPivot.add(rightLeg);
  riderGroup.add(leftLegPivot, rightLegPivot);

  const berryTrail = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const particle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 7), i % 2 ? mat.berryRaspberry : mat.berryBlue);
    particle.visible = false;
    berryTrail.add(particle);
  }
  group.add(berryTrail);

  group.userData = { wheels, riderGroup, torso, head, helmet, leftLegPivot, rightLegPivot, berryTrail };
  setShadowRecursive(group);
  world.add(group);
  return group;
}

const player = createBikeRider();

function createBlueberry() {
  const group = new THREE.Group();
  const positions = [[-0.11, 0, 0], [0.11, 0, 0], [0, 0.15, 0]];
  positions.forEach(([x, y, z]) => {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), mat.berryBlue);
    sphere.position.set(x, y, z);
    group.add(sphere);
  });
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.08, 5), mat.leaf);
  crown.position.y = 0.28;
  group.add(crown);
  group.userData.kind = 'blueberry';
  return group;
}

function createRaspberry() {
  const group = new THREE.Group();
  const coords = [
    [-0.10, -0.07], [0, -0.08], [0.10, -0.07],
    [-0.12, 0.04], [0, 0.03], [0.12, 0.04],
    [-0.08, 0.15], [0.03, 0.16],
  ];
  coords.forEach(([x, y]) => {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mat.berryRaspberry);
    sphere.position.set(x, y, 0);
    group.add(sphere);
  });
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 6), mat.leaf);
  leaf.position.y = 0.27;
  group.add(leaf);
  group.userData.kind = 'raspberry';
  return group;
}

function createCurrant() {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.095, 9, 9), mat.berryCurrant);
    sphere.position.set((i - 1) * 0.12, i === 1 ? 0.04 : -0.03, 0);
    group.add(sphere);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), mat.leaf);
  stem.position.y = 0.16;
  group.add(stem);
  group.userData.kind = 'currant';
  return group;
}

const fruitFactories = { blueberry: createBlueberry, raspberry: createRaspberry, currant: createCurrant };

function spawnFruit(kind, laneIndex, z, y = 1.05) {
  const fruit = fruitFactories[kind]();
  fruit.position.set(lanes[laneIndex], y, z);
  fruit.scale.setScalar(1.25);
  fruit.userData.collected = false;
  fruit.userData.baseY = y;
  fruit.userData.phase = Math.random() * Math.PI * 2;
  world.add(fruit);
  reusable.fruits.push(fruit);
}

function spawnFruitTrail(laneIndex, zStart, kind, shape = 'line') {
  const count = shape === 'arc' ? 7 : 6;
  for (let i = 0; i < count; i++) {
    let y = 1.05;
    if (shape === 'arc') y += Math.sin((i / (count - 1)) * Math.PI) * 1.65;
    spawnFruit(kind, laneIndex, zStart - i * 1.35, y);
  }
}

function createBarrier() {
  const group = new THREE.Group();
  const beam = makeBox(1.5, 0.28, 0.24, mat.orange);
  beam.position.y = 0.62;
  group.add(beam);
  for (const x of [-0.58, 0.58]) {
    const foot = makeBox(0.16, 0.82, 0.18, mat.white);
    foot.position.set(x, 0.34, 0);
    group.add(foot);
  }
  group.userData.type = 'barrier';
  return group;
}

function createScooter() {
  const group = new THREE.Group();
  const body = makeBox(1.15, 0.55, 1.8, mat.dark);
  body.position.y = 0.53;
  group.add(body);
  const seat = makeBox(0.74, 0.18, 0.75, mat.pink);
  seat.position.set(0, 0.93, 0.15);
  group.add(seat);
  for (const z of [-0.68, 0.68]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.13, 12), mat.dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.23, z);
    group.add(wheel);
  }
  group.userData.type = 'scooter';
  return group;
}

function createLowArch() {
  const group = new THREE.Group();
  const left = makeBox(0.18, 2.3, 0.28, mat.cream);
  const right = left.clone();
  left.position.set(-0.78, 1.15, 0);
  right.position.set(0.78, 1.15, 0);
  const banner = makeBox(1.72, 0.48, 0.24, mat.pink);
  banner.position.y = 1.76;
  group.add(left, right, banner);
  group.userData.type = 'arch';
  return group;
}

const obstacleFactories = { barrier: createBarrier, scooter: createScooter, arch: createLowArch };
function spawnObstacle(type, laneIndex, z) {
  const obstacle = obstacleFactories[type]();
  obstacle.position.set(lanes[laneIndex], 0.03, z);
  obstacle.userData.hit = false;
  obstacle.userData.lane = laneIndex;
  setShadowRecursive(obstacle);
  world.add(obstacle);
  reusable.obstacles.push(obstacle);
}

const patterns = [
  { obstacles: [['barrier', 0]], safe: 1, fruit: 'blueberry', shape: 'arc' },
  { obstacles: [['scooter', 1]], safe: 2, fruit: 'raspberry', shape: 'line' },
  { obstacles: [['arch', 2]], safe: 2, fruit: 'currant', shape: 'line', teachDuck: true },
  { obstacles: [['scooter', 0], ['barrier', 2]], safe: 1, fruit: 'blueberry', shape: 'line' },
  { obstacles: [['barrier', 1]], safe: 1, fruit: 'raspberry', shape: 'arc' },
  { obstacles: [['arch', 0], ['scooter', 2]], safe: 0, fruit: 'currant', shape: 'line' },
  { obstacles: [['barrier', 0], ['barrier', 1]], safe: 2, fruit: 'blueberry', shape: 'arc' },
  { obstacles: [['scooter', 1], ['scooter', 2]], safe: 0, fruit: 'raspberry', shape: 'line' },
];

let spawnTimer = 1.5;
function spawnPattern() {
  const pattern = patterns[state.obstaclesSpawned % patterns.length];
  const z = -58;
  pattern.obstacles.forEach(([type, lane]) => spawnObstacle(type, lane, z));
  spawnFruitTrail(pattern.safe, z - 3.2, pattern.fruit, pattern.shape);
  state.obstaclesSpawned++;
}

function makeShopDestination() {
  const group = new THREE.Group();
  group.position.set(0, 0, -68);
  const side = new THREE.Group();
  side.position.x = 5.6;

  const facade = makeBox(4.4, 5.8, 2.3, new THREE.MeshStandardMaterial({ color: 0xf5dcc4, roughness: 0.9 }));
  facade.position.y = 2.9;
  side.add(facade);
  const awning = makeBox(3.5, 0.2, 1.35, mat.mint);
  awning.position.set(0, 2.8, 1.6);
  awning.rotation.x = -0.18;
  side.add(awning);
  const signMaterial = new THREE.MeshBasicMaterial({ map: createCanvasText('AÇAÏ', '#2a4338', '#8be1c4'), transparent: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), signMaterial);
  sign.position.set(0, 4.45, 1.17);
  side.add(sign);
  const door = makeBox(1.25, 2.25, 0.08, mat.white, false, false);
  door.position.set(0, 1.12, 1.17);
  side.add(door);

  const arch = new THREE.Group();
  const poleL = makeBox(0.24, 3.2, 0.35, mat.mint);
  const poleR = poleL.clone();
  poleL.position.set(-4.15, 1.6, 0);
  poleR.position.set(4.15, 1.6, 0);
  const top = makeBox(8.55, 0.65, 0.35, mat.mint);
  top.position.y = 3.05;
  const archSignMaterial = new THREE.MeshBasicMaterial({ map: createCanvasText('BERRY DESTINATION', '#ffffff', '#ff6fa8', 1024, 160) });
  const archSign = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 0.82), archSignMaterial);
  archSign.position.set(0, 3.06, 0.2);
  arch.add(poleL, poleR, top, archSign);

  group.add(side, arch);
  setShadowRecursive(group);
  world.add(group);
  return group;
}

let destination = null;

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 850);
}

function updateUI() {
  progressBar.style.width = `${Math.min(100, state.progress * 100)}%`;
  const stageText = state.stage === 0 ? 'La Torse' : state.stage === 1 ? 'Cours Mirabeau' : 'Centre-ville';
  stageLabel.textContent = stageText;
  placeLabel.textContent = state.ending ? 'Arrivée · Rue Lieutaud' : `${stageText} · Aix`;
  [...energyBars.children].forEach((bar, i) => bar.classList.toggle('off', i >= state.energy));
  blueberryCount.textContent = state.counts.blueberry;
  raspberryCount.textContent = state.counts.raspberry;
  currantCount.textContent = state.counts.currant;
}

function triggerDamage() {
  damage.classList.remove('on');
  void damage.offsetWidth;
  damage.classList.add('on');
  if (navigator.vibrate) navigator.vibrate([35, 25, 55]);
}

function hitObstacle(obstacle) {
  if (state.invulnerable > 0 || obstacle.userData.hit) return;
  obstacle.userData.hit = true;
  state.energy--;
  state.invulnerable = 1.2;
  state.shake = 0.42;
  triggerDamage();
  showToast('Oups Groggy Grog · garde le cap');
  if (state.energy <= 0) {
    state.energy = 1;
    state.invulnerable = 2.0;
    state.berryBoost = 2.2;
    showToast('Petit bouclier fruité activé');
  }
  updateUI();
}

function collectFruit(fruit) {
  if (fruit.userData.collected) return;
  fruit.userData.collected = true;
  const kind = fruit.userData.kind;
  state.counts[kind]++;
  state.berryMeter++;
  fruit.scale.setScalar(1.8);
  const labels = { blueberry: 'Myrtille +1', raspberry: 'Framboise +1', currant: 'Groseille +1' };
  showToast(labels[kind]);
  if (navigator.vibrate) navigator.vibrate(14);
  updateUI();
  if (state.berryMeter >= 9) {
    state.berryMeter = 0;
    state.berryBoost = 3.5;
    showToast('Berry Boost !');
  }
}

function laneLeft() {
  state.laneTarget = Math.max(0, state.laneTarget - 1);
}
function laneRight() {
  state.laneTarget = Math.min(2, state.laneTarget + 1);
}
function jump() {
  // Coyote time + jump buffering : on autorise le saut juste après avoir touché le sol
  const grounded = state.jumpY < 0.12 || state.coyote > 0;
  if (grounded && state.jumpV <= 0.1) {
    state.jumpV = JUMP_VELOCITY;
    state.coyote = 0;
    state.jumpBuffer = 0;
    if (navigator.vibrate) navigator.vibrate(10);
  } else {
    // mémorise l'intention de saut un court instant pour l'exécuter dès l'atterrissage
    state.jumpBuffer = 0.14;
  }
}
function duck() {
  state.duckTimer = 0.78;
  // une esquive en l'air te ramène vite au sol (slide aérien)
  if (state.jumpY > 0.2 && state.jumpV > 0) state.jumpV = Math.min(state.jumpV, -2.5);
}

// ---- Inputs tactiles : réaction instantanée pendant le glissement (style Temple Run) ----
let pointerStart = null;
const SWIPE_THRESHOLD = 26; // px : déclenchement plus tôt = plus réactif
canvas.addEventListener('pointerdown', (event) => {
  if (!state.running) return;
  pointerStart = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId, fired: false };
  try { canvas.setPointerCapture(event.pointerId); } catch {}
}, { passive: true });
canvas.addEventListener('pointermove', (event) => {
  if (!state.running || !pointerStart || pointerStart.fired || event.pointerId !== pointerStart.id) return;
  const dx = event.clientX - pointerStart.x;
  const dy = event.clientY - pointerStart.y;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (Math.max(absX, absY) < SWIPE_THRESHOLD) return;
  // dès que le seuil est franchi on agit immédiatement, sans attendre le relâché
  if (absX > absY) (dx < 0 ? laneLeft() : laneRight());
  else (dy < 0 ? jump() : duck());
  pointerStart.fired = true;
}, { passive: true });
canvas.addEventListener('pointerup', (event) => {
  // tap court sans glissement : petit saut, pour ne jamais rester sans réponse
  if (state.running && pointerStart && !pointerStart.fired) {
    const dt = performance.now() - pointerStart.time;
    if (dt < 220) jump();
  }
  pointerStart = null;
}, { passive: true });
canvas.addEventListener('pointercancel', () => { pointerStart = null; });
window.addEventListener('keydown', (event) => {
  if (!state.running) return;
  if (event.repeat) return;
  if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'q') laneLeft();
  if (event.key === 'ArrowRight' || event.key === 'd') laneRight();
  if (event.key === 'ArrowUp' || event.key === ' ' || event.key === 'w' || event.key === 'z') jump();
  if (event.key === 'ArrowDown' || event.key === 's') duck();
});
document.addEventListener('gesturestart', (event) => event.preventDefault(), { passive: false });

function resetObjects() {
  [...reusable.obstacles, ...reusable.fruits].forEach((object) => world.remove(object));
  reusable.obstacles.length = 0;
  reusable.fruits.length = 0;
  if (destination) {
    world.remove(destination);
    destination = null;
  }
}

function resetGame() {
  resetObjects();
  state.running = true;
  state.finished = false;
  state.elapsed = 0;
  state.progress = 0;
  state.speed = 10.6;
  state.lane = 1;
  state.laneTarget = 1;
  state.laneVel = 0;
  state.jumpY = 0;
  state.jumpV = 0;
  state.coyote = 0;
  state.jumpBuffer = 0;
  state.duckTimer = 0;
  state.energy = 3;
  state.invulnerable = 0;
  state.shake = 0;
  state.berryBoost = 0;
  state.berryMeter = 0;
  state.obstaclesSpawned = 0;
  state.stage = 0;
  state.shopSpawned = false;
  state.ending = false;
  state.counts.blueberry = 0;
  state.counts.raspberry = 0;
  state.counts.currant = 0;
  spawnTimer = 1.35;
  player.position.set(0, 0.1, PLAYER_Z);
  player.rotation.set(0, 0, 0);
  roadSegments.forEach((segment, i) => {
    segment.position.z = -i * SEGMENT_LENGTH;
    segment.userData.stage = -1;
    rebuildSegment(segment, 0);
  });
  updateUI();
}

function startGame() {
  intro.classList.add('hidden');
  result.classList.add('hidden');
  hud.classList.remove('hidden');
  fruitCounter.classList.remove('hidden');
  controlsHint.classList.remove('hidden');
  controlsHint.style.opacity = '1';
  resetGame();
  clock.start();
  setTimeout(() => { controlsHint.style.opacity = '0.25'; }, 2800);
}
startButton.addEventListener('click', startGame);

function stageFromProgress(progress) {
  if (progress < 0.34) return 0;
  if (progress < 0.68) return 1;
  return 2;
}

function updateRoad(delta, speed) {
  const stage = stageFromProgress(state.progress);
  state.stage = stage;
  for (const segment of roadSegments) {
    segment.position.z += speed * delta;
    if (segment.position.z > SEGMENT_LENGTH) {
      segment.position.z -= SEGMENT_LENGTH * SEGMENT_COUNT;
      rebuildSegment(segment, stage);
    }
  }
}

function updatePlayer(delta, elapsed) {
  const targetX = lanes[state.laneTarget];
  const previousX = player.position.x;
  // Déplacement latéral : ressort critique = snappy mais sans rebond (très "Temple Run")
  const stiffness = 150;        // raideur du ressort
  const damping = 2 * Math.sqrt(stiffness); // amortissement critique
  const dx = targetX - player.position.x;
  state.laneVel = (state.laneVel || 0) + (dx * stiffness - state.laneVel * damping) * delta;
  player.position.x += state.laneVel * delta;
  // évite l'overshoot quand on est quasi arrivé
  if (Math.abs(dx) < 0.004 && Math.abs(state.laneVel) < 0.05) {
    player.position.x = targetX;
    state.laneVel = 0;
  }
  state.lane = state.laneTarget;

  // Saut : gravité variable + coyote time + jump buffer
  const grounded = state.jumpY <= 0.0001 && state.jumpV <= 0.0001;
  if (grounded) {
    state.coyote = 0.09;
    if (state.jumpBuffer > 0) { state.jumpV = JUMP_VELOCITY; state.jumpBuffer = 0; state.coyote = 0; }
  } else if (state.coyote > 0) {
    state.coyote -= delta;
  }
  if (state.jumpBuffer > 0) state.jumpBuffer -= delta;

  const gravity = state.jumpV > 0 ? GRAVITY_UP : GRAVITY_DOWN;
  state.jumpV -= gravity * delta;
  state.jumpY += state.jumpV * delta;
  if (state.jumpY <= 0) {
    state.jumpY = 0;
    state.jumpV = 0;
  }
  if (state.duckTimer > 0) state.duckTimer -= delta;
  if (state.invulnerable > 0) state.invulnerable -= delta;
  if (state.berryBoost > 0) state.berryBoost -= delta;
  if (state.shake > 0) state.shake -= delta;

  player.position.y = 0.1 + state.jumpY;
  const laneVelocity = (player.position.x - previousX) / Math.max(delta, 0.001);
  const leanTarget = THREE.MathUtils.clamp(-laneVelocity * 0.026, -0.42, 0.42);
  player.rotation.z = THREE.MathUtils.damp(player.rotation.z, leanTarget, 12, delta);
  // léger piqué vers l'avant pendant le saut/la chute pour donner du poids
  const pitchTarget = THREE.MathUtils.clamp(-state.jumpV * 0.012, -0.12, 0.16);
  player.rotation.x = THREE.MathUtils.damp(player.rotation.x, pitchTarget, 10, delta);

  const { wheels, riderGroup, torso, leftLegPivot, rightLegPivot, berryTrail } = player.userData;
  const wheelSpin = elapsed * (state.speed + (state.berryBoost > 0 ? 4 : 0)) * 1.35;
  wheels.forEach((wheel) => { wheel.rotation.x = wheelSpin; });
  const pedal = Math.sin(elapsed * 10.5);
  leftLegPivot.rotation.x = pedal * 0.48;
  rightLegPivot.rotation.x = -pedal * 0.48;
  const duckScale = state.duckTimer > 0 ? 0.65 : 1;
  riderGroup.scale.y = THREE.MathUtils.damp(riderGroup.scale.y, duckScale, 12, delta);
  riderGroup.position.y = THREE.MathUtils.damp(riderGroup.position.y, state.duckTimer > 0 ? -0.35 : 0, 12, delta);
  torso.rotation.z = Math.sin(elapsed * 5.2) * 0.035;

  berryTrail.children.forEach((particle, index) => {
    const active = state.berryBoost > 0;
    particle.visible = active;
    if (active) {
      const t = elapsed * 4.2 + index * 0.52;
      particle.position.set(Math.sin(t) * (0.25 + index * 0.018), 0.55 + Math.cos(t * 1.2) * 0.28, 0.7 + index * 0.24);
      particle.scale.setScalar(0.75 + Math.sin(t * 1.5) * 0.18);
    }
  });
}

function checkObstacleCollision(obstacle) {
  const dz = Math.abs(obstacle.position.z - PLAYER_Z);
  if (dz > 0.78) return;
  const dx = Math.abs(obstacle.position.x - player.position.x);
  if (dx > 0.86) return;
  const type = obstacle.userData.type;
  if (type === 'barrier' && state.jumpY > 0.72) return;
  if (type === 'arch' && state.duckTimer > 0.1) return;
  if (type === 'scooter' && state.jumpY > 1.05) return;
  hitObstacle(obstacle);
}

function updateObstaclesAndFruit(delta, speed, elapsed) {
  for (let i = reusable.obstacles.length - 1; i >= 0; i--) {
    const obstacle = reusable.obstacles[i];
    obstacle.position.z += speed * delta;
    checkObstacleCollision(obstacle);
    if (obstacle.position.z > 12) {
      world.remove(obstacle);
      reusable.obstacles.splice(i, 1);
    }
  }

  for (let i = reusable.fruits.length - 1; i >= 0; i--) {
    const fruit = reusable.fruits[i];
    fruit.position.z += speed * delta;
    fruit.rotation.y += delta * 2.8;
    fruit.position.y = fruit.userData.baseY + Math.sin(elapsed * 5.2 + fruit.userData.phase) * 0.12;
    if (!fruit.userData.collected) {
      const magnet = state.berryBoost > 0 && fruit.position.z > -5 && fruit.position.z < 6;
      if (magnet) {
        fruit.position.x = THREE.MathUtils.damp(fruit.position.x, player.position.x, 7, delta);
        fruit.position.y = THREE.MathUtils.damp(fruit.position.y, player.position.y + 1.0, 7, delta);
      }
      const dx = Math.abs(fruit.position.x - player.position.x);
      const dz = Math.abs(fruit.position.z - PLAYER_Z);
      const dy = Math.abs(fruit.position.y - (player.position.y + 0.95));
      if (dx < 0.72 && dz < 0.72 && dy < 1.25) collectFruit(fruit);
    } else {
      fruit.scale.multiplyScalar(Math.pow(0.03, delta));
    }
    if (fruit.position.z > 12 || fruit.scale.x < 0.08) {
      world.remove(fruit);
      reusable.fruits.splice(i, 1);
    }
  }
}

function updateDestination(delta, speed) {
  if (!destination) return;
  destination.position.z += speed * delta;
  if (!state.ending && destination.position.z > -13) {
    state.ending = true;
    state.berryBoost = 0;
    reusable.obstacles.forEach((obstacle) => { obstacle.userData.hit = true; });
    showToast('Groggy Grog · la boutique est juste là !');
  }
  if (destination.position.z > 0.5 && !state.finished) finishGame();
}

function finishGame() {
  state.finished = true;
  state.running = false;
  hud.classList.add('hidden');
  fruitCounter.classList.add('hidden');
  controlsHint.classList.add('hidden');
  const total = state.counts.blueberry + state.counts.raspberry + state.counts.currant;
  result.innerHTML = `
    <div class="result-mark">✓</div>
    <div class="kicker">Destination atteinte</div>
    <h2>Groggy Grog, tu es arrivée.</h2>
    <p>Tu as traversé Aix à vélo et rempli ton panier de fruits rouges. Ton vrai cadeau t’attend maintenant.</p>
    <div class="receipt">
      <div class="receipt-row"><small>Départ</small><strong>La Torse, Aix-en-Provence</strong></div>
      <div class="receipt-row"><small>Arrivée</small><strong>${CONFIG.shopName} · ${CONFIG.shopAddress}</strong></div>
      <div class="receipt-row"><small>Récolte</small><strong>${total} fruits rouges</strong></div>
      <div class="reward"><small>Ta récompense</small><strong>${CONFIG.gift}</strong></div>
    </div>
    <a class="primary" style="display:block;text-align:center;text-decoration:none" id="giftButton" href="${CONFIG.giftLink}" target="_blank" rel="noopener">Choisir l’heure de ton açaï bowl</a>
    <button class="secondary" id="replayButton">Rejouer la course</button>
    <p style="font-size:11px;text-align:center;margin:13px 0 0">Petite surprise imaginée par ${CONFIG.from}</p>
  `;
  result.classList.remove('hidden');
  result.querySelector('#replayButton').addEventListener('click', startGame);
  result.querySelector('#giftButton').addEventListener('click', (event) => {
    if (CONFIG.giftLink === '#') {
      event.preventDefault();
      showToast('Le lien Uber Eats sera ajouté ici');
    }
  });
}

function updateCamera(delta) {
  const endingLift = state.ending ? 0.6 : 0;
  const boost = state.berryBoost > 0;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 0.25 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 0.18 : 0;
  // léger anticipé vers la voie visée pour un ressenti dynamique
  const anticipate = (lanes[state.laneTarget] - player.position.x) * 0.18;
  const camTargetX = player.position.x * 0.94 + anticipate + shakeX;
  camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetX, 8, delta);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.3 + endingLift + state.jumpY * 0.14 + shakeY, 6, delta);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, state.ending ? 9.7 : (boost ? 9.3 : 8.8), 4, delta);
  const lookTarget = new THREE.Vector3(player.position.x * 0.94, 1.15 + state.jumpY * 0.18, state.ending ? -9.5 : -8.5);
  camera.lookAt(lookTarget);
  camera.fov = THREE.MathUtils.damp(camera.fov, boost ? 64 : state.ending ? 52 : 56, 6, delta);
  camera.updateProjectionMatrix();
}

function gameUpdate(delta, elapsed) {
  state.elapsed += delta;
  if (!state.shopSpawned && state.elapsed > 22.5) {
    state.shopSpawned = true;
    destination = makeShopDestination();
  }
  state.progress = Math.min(1, state.elapsed / GAME_TARGET_SECONDS);
  const desiredSpeed = state.ending ? 3.2 : 10.6 + state.progress * 4.1 + (state.berryBoost > 0 ? 3.3 : 0);
  state.speed = THREE.MathUtils.damp(state.speed, desiredSpeed, state.ending ? 3.5 : 2.2, delta);

  updateRoad(delta, state.speed);
  updatePlayer(delta, elapsed);
  updateObstaclesAndFruit(delta, state.speed, elapsed);
  updateDestination(delta, state.speed);

  if (!state.ending && state.elapsed < 23) {
    spawnTimer -= delta;
    const interval = Math.max(1.08, 1.72 - state.progress * 0.46);
    if (spawnTimer <= 0) {
      spawnPattern();
      spawnTimer = interval;
    }
  }
  updateUI();
}

// Qualité adaptative : on baisse la résolution si le FPS chute, on la remonte si c'est fluide.
const quality = { scale: 1, accum: 0, frames: 0, cooldown: 1.2 };

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * quality.scale);
  renderer.setSize(width, height, false);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

function adaptQuality(delta) {
  quality.accum += delta;
  quality.frames++;
  quality.cooldown -= delta;
  if (quality.accum < 0.5) return;
  const fps = quality.frames / quality.accum;
  quality.accum = 0;
  quality.frames = 0;
  if (quality.cooldown > 0) return;
  let next = quality.scale;
  if (fps < 50 && quality.scale > 0.62) next = Math.max(0.62, quality.scale - 0.18);
  else if (fps > 58 && quality.scale < 1) next = Math.min(1, quality.scale + 0.12);
  if (next !== quality.scale) {
    quality.scale = next;
    quality.cooldown = 1.2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * quality.scale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
}

function renderLoop() {
  requestAnimationFrame(renderLoop);
  // pas de temps borné pour éviter les "sauts" après un lag, tout en restant fluide
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  if (state.running) gameUpdate(delta, elapsed);
  updateCamera(delta);
  adaptQuality(delta);
  renderer.render(scene, camera);
}

updateUI();
renderLoop();
