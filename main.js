import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { PointerLockControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/PointerLockControls.js";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const ambient = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(10, 20, 5);
scene.add(sun);

const controls = new PointerLockControls(camera, document.body);
document.body.addEventListener("click", () => controls.lock());

const status = document.getElementById("status");
controls.addEventListener("lock", () => {
  status.textContent = "Pointer locked";
});
controls.addEventListener("unlock", () => {
  status.textContent = "Click to lock pointer";
});

const blockGeo = new THREE.BoxGeometry(1, 1, 1);
const materials = {
  grass: new THREE.MeshLambertMaterial({ color: 0x4caf50 }),
  dirt: new THREE.MeshLambertMaterial({ color: 0x7a5230 }),
  stone: new THREE.MeshLambertMaterial({ color: 0x808080 }),
};

const world = new Map();
const blockMeshes = new Map();
const keyFor = (x, y, z) => `${x},${y},${z}`;

function setBlock(x, y, z, type) {
  const k = keyFor(x, y, z);
  if (!type) {
    world.delete(k);
    const mesh = blockMeshes.get(k);
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
    blockMeshes.delete(k);
    return;
  }

  world.set(k, type);
  if (blockMeshes.has(k)) return;

  const mesh = new THREE.Mesh(blockGeo, materials[type]);
  mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
  mesh.userData.grid = { x, y, z };
  scene.add(mesh);
  blockMeshes.set(k, mesh);
}

for (let x = -16; x <= 16; x++) {
  for (let z = -16; z <= 16; z++) {
    setBlock(x, -1, z, "grass");
    if (Math.random() < 0.1) setBlock(x, 0, z, "stone");
  }
}

for (let i = 0; i < 20; i++) {
  const x = Math.floor((Math.random() - 0.5) * 28);
  const z = Math.floor((Math.random() - 0.5) * 28);
  for (let h = 0; h < 3; h++) setBlock(x, h, z, h === 2 ? "grass" : "dirt");
}

camera.position.set(0, 2, 4);
scene.add(controls.getObject());

const keys = { w: false, a: false, s: false, d: false };
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const gravity = 22;
let canJump = false;

const raycaster = new THREE.Raycaster();
const mouseCenter = new THREE.Vector2(0, 0);

function isBlocked(x, y, z) {
  return world.has(keyFor(Math.floor(x), Math.floor(y), Math.floor(z)));
}

function playerCollision(pos) {
  const px = pos.x;
  const pz = pos.z;
  const feet = pos.y - 1.6;
  const head = pos.y - 0.2;

  for (let y = Math.floor(feet); y <= Math.floor(head); y++) {
    if (isBlocked(px, y, pz)) return true;
  }
  return false;
}

document.addEventListener("keydown", (e) => {
  if (e.code === "KeyW") keys.w = true;
  if (e.code === "KeyA") keys.a = true;
  if (e.code === "KeyS") keys.s = true;
  if (e.code === "KeyD") keys.d = true;
  if (e.code === "Space" && canJump) {
    velocity.y = 8.5;
    canJump = false;
  }
});

document.addEventListener("keyup", (e) => {
  if (e.code === "KeyW") keys.w = false;
  if (e.code === "KeyA") keys.a = false;
  if (e.code === "KeyS") keys.s = false;
  if (e.code === "KeyD") keys.d = false;
});

function getTargetedBlock() {
  raycaster.setFromCamera(mouseCenter, camera);
  const hits = raycaster.intersectObjects([...blockMeshes.values()], false);
  if (!hits.length || hits[0].distance > 6) return null;
  return hits[0];
}

window.addEventListener("mousedown", (e) => {
  if (!controls.isLocked) return;
  const hit = getTargetedBlock();
  if (!hit) return;

  const p = hit.object.userData.grid;

  if (e.button === 0) {
    setBlock(p.x, p.y, p.z, null);
  }

  if (e.button === 2) {
    const n = hit.face.normal;
    const nx = p.x + n.x;
    const ny = p.y + n.y;
    const nz = p.z + n.z;
    if (ny > -2 && ny < 20) setBlock(nx, ny, nz, "dirt");
  }
});

window.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (controls.isLocked) {
    velocity.x *= 1 - 8 * dt;
    velocity.z *= 1 - 8 * dt;
    velocity.y -= gravity * dt;

    direction.set(0, 0, 0);
    if (keys.w) direction.z -= 1;
    if (keys.s) direction.z += 1;
    if (keys.a) direction.x -= 1;
    if (keys.d) direction.x += 1;
    direction.normalize();

    const speed = 9;
    velocity.x += direction.x * speed * dt;
    velocity.z += direction.z * speed * dt;

    controls.moveRight(velocity.x * dt);
    controls.moveForward(velocity.z * dt);

    const obj = controls.getObject();
    const beforeY = obj.position.y;
    obj.position.y += velocity.y * dt;

    if (obj.position.y < 1.8) {
      obj.position.y = 1.8;
      velocity.y = 0;
      canJump = true;
    }

    if (playerCollision(obj.position)) {
      obj.position.y = beforeY;
      velocity.y = Math.max(0, velocity.y);
      canJump = true;
    }
  }

  renderer.render(scene, camera);
}

animate();
