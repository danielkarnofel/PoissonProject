import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";

const viewer = document.querySelector("#viewer");
const surfaceSelect = document.querySelector("#surface-select");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf5f3ed);

const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 20);
camera.position.set(3.2, 2.5, 3.7);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewer.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.35, 0);
controls.enableDamping = true;

// Soft three-point lighting: key, fill, and rim.
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);
const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
keyLight.position.set(-15, 0, 1);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xffffff, 0.75);
fillLight.position.set(15, 0, 1);
scene.add(fillLight);
const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
rimLight.position.set(0, -15, 1);
scene.add(rimLight);

const modelGroups = [
  new THREE.Group(),
  new THREE.Group(),
  new THREE.Group(),
];
modelGroups.forEach((group) => scene.add(group));

const centers = [-1.35, 0, 1.35];
const modelDefinitions = [
  { group: modelGroups[0], color: 0x2865a5, opacity: 1, shading: "flat", wireframe: true },
  { group: modelGroups[1], color: 0x36735d, opacity: 1, shading: "flat", wireframe: false },
  { group: modelGroups[2], color: 0xb35b2c, opacity: 1, shading: "flat", wireframe: true },
];

const loader = new OBJLoader();
let loadedSurface = null;

function clearGroup(group) {
  while (group.children.length > 0) {
    const object = group.children.pop();
    object.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => material.dispose());
      }
    });
  }
}

function addGrid(center) {
  const grid = new THREE.GridHelper(1, 10, 0x7f7c73, 0xd0cdc4);
  // OBJ coordinates occupy [0, 1]^3, so the x-z grid is centered at z=0.5.
  grid.position.set(center, 0.002, 0.5);
  return grid;
}

function configureObject(object, definition, center) {
  object.position.x = center - 0.5;
  object.traverse((child) => {
    if (child.isMesh) {
      child.material = new THREE.MeshStandardMaterial({
        color: definition.color,
        roughness: 0.8,
        metalness: 0,
        transparent: definition.opacity < 1,
        opacity: definition.opacity,
        side: THREE.DoubleSide,
      });
      if (definition.wireframe) {
        const wireframe = new THREE.LineSegments(
          new THREE.WireframeGeometry(child.geometry),
          new THREE.LineBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.42,
          }),
        );
        child.add(wireframe);
      }
    }
    if (child.isPoints) {
      child.material = new THREE.PointsMaterial({
        color: definition.color,
        size: 0.014,
        sizeAttenuation: true,
      });
    }
  });
  definition.group.add(object);
}

function loadObject(path, definition, center) {
  return new Promise((resolve) => {
    loader.load(
      path,
      (object) => {
        configureObject(object, definition, center);
        resolve(true);
      },
      undefined,
      (error) => {
        console.warn(`Could not load ${path}`, error);
        resolve(false);
      },
    );
  });
}

async function loadSurface(name) {
  if (loadedSurface === name) return;
  loadedSurface = name;
  modelGroups.forEach((group, index) => {
    clearGroup(group);
    group.add(addGrid(centers[index]));
  });

  const prefix = `./assets/${name}`;
  const paths = [
    `${prefix}_reference.obj`,
    `${prefix}_pointcloud.obj`,
    `${prefix}_reconstruction.obj`,
  ];
  const results = await Promise.all(
    paths.map((path, index) => loadObject(path, modelDefinitions[index], centers[index])),
  );
}

function resize() {
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  if (width === 0 || height === 0) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function setView(name) {
  document.querySelectorAll(".view").forEach((view) => {
    view.hidden = view.id !== `${name}-view`;
    view.classList.toggle("active", !view.hidden);
  });
  if (name === "models") {
    loadSurface(surfaceSelect.value);
    requestAnimationFrame(resize);
  }
}

document.addEventListener("change", (event) => {
  if (event.target.matches('input[name="view"]')) {
    setView(event.target.value);
  }
});

surfaceSelect.addEventListener("change", () => loadSurface(surfaceSelect.value));
new ResizeObserver(resize).observe(viewer);

setView("title");
resize();

function animate() {
  controls.update();
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
