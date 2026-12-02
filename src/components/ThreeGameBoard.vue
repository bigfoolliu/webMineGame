<template>
  <div class="three-game-board">
    <div
      v-show="webglReady"
      class="three-board-stage"
      :style="{ width: `${canvasWidth}px`, height: `${canvasHeight}px` }"
      @pointermove="handlePointerMove"
      @pointerleave="clearHover"
      @pointerdown="handlePointerDown"
      @contextmenu.prevent="handleContextMenu"
    >
      <canvas
        ref="canvasElement"
        class="three-board-canvas"
        role="img"
        aria-label="3D 扫雷棋盘。左键翻开格子，右键插旗。"
      />
    </div>
    <GameBoard
      v-if="!webglReady"
      :board="board"
      :gameStatus="gameStatus"
      @cell-click="emitCellClick"
      @cell-right-click="emitCellRightClick"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import GameBoard from './GameBoard.vue';
import type { Cell as CellType, GameStatus } from '../types';

const props = defineProps<{
  board: CellType[][];
  gameStatus: GameStatus;
}>();

const emit = defineEmits<{
  'cell-click': [row: number, col: number];
  'cell-right-click': [row: number, col: number];
}>();

const canvasElement = ref<HTMLCanvasElement | null>(null);
const webglReady = ref(false);
const viewportWidth = ref(1024);
const hoveredInstance = ref<number | null>(null);

const rowCount = computed(() => props.board.length || 9);
const columnCount = computed(() => props.board[0]?.length || 9);
const cellPixelSize = computed(() => {
  const columns = columnCount.value;
  if (viewportWidth.value <= 380) return columns <= 9 ? 32 : columns <= 16 ? 30 : 28;
  if (viewportWidth.value <= 680) return columns <= 9 ? 36 : columns <= 16 ? 32 : 30;
  if (viewportWidth.value < 900) return columns <= 9 ? 48 : columns <= 16 ? 40 : 34;
  return columns <= 9 ? 58 : columns <= 16 ? 46 : 34;
});
const canvasWidth = computed(() => columnCount.value * cellPixelSize.value + 58);
const canvasHeight = computed(() => rowCount.value * cellPixelSize.value + 74);

const CELL_SPACING = 1.04;
const TILE_SIZE = 0.94;
const TILE_HEIGHT = 0.56;
const PLATFORM_HEIGHT = 0.72;
const PLATFORM_TOP = -0.05;

const numberColors: Record<number, string> = {
  1: '#3479d8', 2: '#258a61', 3: '#d65565', 4: '#8064c8',
  5: '#b96a34', 6: '#168b95', 7: '#454f78', 8: '#596473'
};

const numberGlyphs: Record<number, string[]> = {
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  6: ['01111', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '00100', '00100', '00100'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110']
};

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.OrthographicCamera | null = null;
let boardRoot: THREE.Group | null = null;
let tileMesh: THREE.InstancedMesh | null = null;
let capMesh: THREE.InstancedMesh | null = null;
let glintMesh: THREE.InstancedMesh | null = null;
let tileGeometry: THREE.BoxGeometry | null = null;
let capGeometry: THREE.BoxGeometry | null = null;
let glintGeometry: THREE.BoxGeometry | null = null;
let tileMaterials: THREE.Material[] = [];
let capMaterial: THREE.MeshStandardMaterial | null = null;
let glintMaterial: THREE.MeshStandardMaterial | null = null;
let platformMaterial: THREE.MeshStandardMaterial | null = null;
let pedestalMaterial: THREE.MeshStandardMaterial | null = null;
let railMaterial: THREE.MeshStandardMaterial | null = null;
let markerMaterial: THREE.MeshStandardMaterial | null = null;
let dynamicGeometries: THREE.BufferGeometry[] = [];
let symbolGeometry: THREE.BoxGeometry | null = null;
let mineBodyGeometry: THREE.IcosahedronGeometry | null = null;
let mineSpikeGeometry: THREE.ConeGeometry | null = null;
let mineBandGeometry: THREE.TorusGeometry | null = null;
let mineFuseGeometry: THREE.CylinderGeometry | null = null;
let mineLedGeometry: THREE.SphereGeometry | null = null;
let symbolMaterials = new Map<string, THREE.MeshStandardMaterial>();
let numberGeometries = new Map<number, THREE.ExtrudeGeometry>();
let directionalLight: THREE.DirectionalLight | null = null;
let animationFrame = 0;
let reducedMotion = false;
let resizeListener: (() => void) | null = null;
let colorScratch = new THREE.Color();
let transformScratch = new THREE.Object3D();
let capScratch = new THREE.Object3D();
let glintScratch = new THREE.Object3D();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const getCellPosition = (index: number): [number, number] => {
  const cols = columnCount.value;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const x = (col - (cols - 1) / 2) * CELL_SPACING;
  const z = (row - (rowCount.value - 1) / 2) * CELL_SPACING;
  return [x, z];
};

const getCellColor = (cell: CellType): THREE.Color => {
  if (cell.isMine && cell.revealed) return new THREE.Color('#ed657d');
  if (cell.flagged) return new THREE.Color('#866b9d');
  if (cell.revealed) return new THREE.Color('#f0ead7');
  return new THREE.Color('#4b94aa');
};

const getSymbolMaterial = (key: string, color: string, alwaysVisible = false) => {
  const cached = symbolMaterials.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.08,
    flatShading: true,
    depthTest: !alwaysVisible,
    depthWrite: !alwaysVisible,
    emissive: color,
    emissiveIntensity: alwaysVisible ? 0.18 : 0.04
  });
  symbolMaterials.set(key, material);
  return material;
};

const getMineMaterial = (key: string, color: string, glowing = false) => {
  const cached = symbolMaterials.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: glowing ? 0.15 : 0.62,
    roughness: glowing ? 0.28 : 0.42,
    flatShading: true,
    emissive: glowing ? color : '#000000',
    emissiveIntensity: glowing ? 1.45 : 0
  });
  symbolMaterials.set(key, material);
  return material;
};

const addBlock = (
  group: THREE.Group,
  material: THREE.MeshStandardMaterial,
  x: number, y: number, z: number,
  width: number, height: number, depth: number,
  alwaysVisible = false
) => {
  const block = new THREE.Mesh(symbolGeometry!, material);
  block.position.set(x, y, z);
  block.scale.set(width, height, depth);
  block.castShadow = !alwaysVisible;
  block.renderOrder = alwaysVisible ? 3 : 0;
  group.add(block);
};

const getNumberGeometry = (number: number) => {
  const cached = numberGeometries.get(number);
  if (cached) return cached;
  const pixelSize = 0.075;
  const pixelStep = 0.083;
  const glyph = numberGlyphs[number];
  const shapes: THREE.Shape[] = [];
  glyph.forEach((row, rowIndex) => {
    for (let colIndex = 0; colIndex < row.length; colIndex++) {
      if (row[colIndex] !== '1') continue;
      const x = (colIndex - 2) * pixelStep;
      const y = (3 - rowIndex) * pixelStep;
      const shape = new THREE.Shape();
      shape.moveTo(x - pixelSize / 2, y - pixelSize / 2);
      shape.lineTo(x + pixelSize / 2, y - pixelSize / 2);
      shape.lineTo(x + pixelSize / 2, y + pixelSize / 2);
      shape.lineTo(x - pixelSize / 2, y + pixelSize / 2);
      shape.closePath();
      shapes.push(shape);
    }
  });
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.003,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 1
  });
  numberGeometries.set(number, geometry);
  return geometry;
};

const createNumber = (number: number, x: number, z: number) => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = THREE.MathUtils.degToRad(10);
  const tileTop = PLATFORM_TOP + TILE_HEIGHT * 0.52;
  const face = getSymbolMaterial(`number-${number}`, numberColors[number], true);
  const sideColor = `#${new THREE.Color(numberColors[number]).multiplyScalar(0.45).getHexString()}`;
  const side = getSymbolMaterial(`number-${number}-side`, sideColor, true);
  const digitMesh = new THREE.Mesh(getNumberGeometry(number), [face, side]);
  digitMesh.position.set(0, tileTop + 0.3, 0);
  // 前排数字最后绘制，保证关闭深度测试后仍有稳定的前后层次。
  digitMesh.renderOrder = 3 + (x * 0.41 + z * 0.91) * 0.001;
  group.add(digitMesh);
  return group;
};

const createMine = (x: number, z: number) => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const tileTop = PLATFORM_TOP + TILE_HEIGHT * 0.52;
  const coreY = tileTop + 0.34;
  const shell = getMineMaterial('mine-shell', '#3b4654');
  const spikeMaterial = getMineMaterial('mine-spike', '#758492');
  const trim = getMineMaterial('mine-trim', '#d1ac78');
  const ledMaterial = getMineMaterial('mine-led', '#ff5267', true);

  const body = new THREE.Mesh(mineBodyGeometry!, shell);
  body.position.y = coreY;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const band = new THREE.Mesh(mineBandGeometry!, trim);
  band.position.y = coreY;
  band.rotation.x = Math.PI / 2;
  group.add(band);

  for (let index = 0; index < 8; index++) {
    const angle = (index * Math.PI) / 4;
    const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const spike = new THREE.Mesh(mineSpikeGeometry!, spikeMaterial);
    spike.position.copy(direction.clone().multiplyScalar(0.35));
    spike.position.y = coreY;
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    spike.castShadow = true;
    group.add(spike);
  }

  const fuse = new THREE.Mesh(mineFuseGeometry!, trim);
  fuse.position.y = coreY + 0.3;
  fuse.castShadow = true;
  group.add(fuse);

  const led = new THREE.Mesh(mineLedGeometry!, ledMaterial);
  led.position.set(0.12, coreY + 0.09, 0.26);
  group.add(led);
  return group;
};

const createFlag = (x: number, z: number) => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = THREE.MathUtils.degToRad(24);
  const baseY = PLATFORM_TOP + TILE_HEIGHT + 0.08;
  const pole = getSymbolMaterial('flag-pole', '#f9e7c1');
  const cloth = getSymbolMaterial('flag-cloth', '#ff7e8d');
  const shadow = getSymbolMaterial('flag-shadow', '#b84668');
  addBlock(group, pole, -0.16, baseY + 0.29, 0, 0.075, 0.66, 0.075);
  addBlock(group, cloth, 0.04, baseY + 0.47, 0, 0.38, 0.22, 0.09);
  addBlock(group, shadow, 0.15, baseY + 0.32, 0, 0.17, 0.08, 0.09);
  return group;
};

const disposeDynamicBoard = () => {
  if (!boardRoot) return;

  scene?.remove(boardRoot);
  for (const geometry of dynamicGeometries) geometry.dispose();
  dynamicGeometries = [];
  boardRoot = null;
  tileMesh = null;
  capMesh = null;
  glintMesh = null;
  hoveredInstance.value = null;
};

const addRail = (root: THREE.Group, width: number, depth: number, x: number, z: number) => {
  const geometry = new THREE.BoxGeometry(width, 0.035, depth);
  const rail = new THREE.Mesh(geometry, railMaterial!);
  rail.position.set(x, -0.022, z);
  rail.castShadow = false;
  rail.receiveShadow = false;
  root.add(rail);
  dynamicGeometries.push(geometry);
};

const updateTileInstance = (index: number, highlighted = false) => {
  if (!tileMesh || !transformScratch || !colorScratch) return;

  const cols = columnCount.value;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const cell = props.board[row]?.[col];
  if (!cell) return;

  const [x, z] = getCellPosition(index);
  const isRaised = highlighted && !cell.revealed && !cell.flagged;
  const verticalScale = cell.revealed ? 0.52 : 1;
  const tileHeight = TILE_HEIGHT * verticalScale;

  transformScratch.position.set(
    x,
    PLATFORM_TOP + tileHeight / 2 + (isRaised ? 0.22 : 0),
    z
  );
  transformScratch.scale.set(isRaised ? 1.06 : 1, verticalScale, isRaised ? 1.06 : 1);
  transformScratch.rotation.set(0, 0, 0);
  transformScratch.updateMatrix();
  tileMesh.setMatrixAt(index, transformScratch.matrix);

  if (capMesh) {
    capScratch.position.set(x, PLATFORM_TOP + tileHeight + 0.04 + (isRaised ? 0.22 : 0), z);
    capScratch.scale.setScalar(cell.revealed ? 0.001 : isRaised ? 1.08 : 1);
    capScratch.rotation.set(0, 0, 0);
    capScratch.updateMatrix();
    capMesh.setMatrixAt(index, capScratch.matrix);
    capMesh.setColorAt(index, new THREE.Color(cell.flagged ? '#d09cb5' : isRaised ? '#c8fff2' : '#7cd1d0'));
    capMesh.instanceMatrix.needsUpdate = true;
    if (capMesh.instanceColor) capMesh.instanceColor.needsUpdate = true;
  }

  if (glintMesh) {
    glintScratch.position.set(x - 0.19, PLATFORM_TOP + tileHeight + 0.09 + (isRaised ? 0.22 : 0), z - 0.2);
    glintScratch.scale.setScalar(cell.revealed || cell.flagged ? 0.001 : 1);
    glintScratch.rotation.set(0, 0, 0);
    glintScratch.updateMatrix();
    glintMesh.setMatrixAt(index, glintScratch.matrix);
    glintMesh.instanceMatrix.needsUpdate = true;
  }

  colorScratch.copy(getCellColor(cell));
  if (isRaised) colorScratch.lerp(new THREE.Color('#b1fff0'), 0.28);
  tileMesh.setColorAt(index, colorScratch);
  tileMesh.instanceMatrix.needsUpdate = true;
  if (tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true;
};

const resizeRenderer = () => {
  if (!renderer || !camera) return;

  const width = canvasWidth.value;
  const height = canvasHeight.value;
  const aspect = width / height;
  const rows = rowCount.value;
  const cols = columnCount.value;
  const elevation = THREE.MathUtils.degToRad(38);
  const azimuth = THREE.MathUtils.degToRad(24);
  const worldWidth = (cols * Math.cos(azimuth) + rows * Math.sin(azimuth)) * CELL_SPACING + 2.2;
  const projectedDepth = (cols * Math.sin(azimuth) + rows * Math.cos(azimuth)) * CELL_SPACING * Math.sin(elevation) + 3.1;
  const frustumHeight = Math.max(projectedDepth, worldWidth / aspect);
  const cameraDistance = Math.max(rows, cols) * 1.25 + 6;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(width, height, false);

  camera.left = -(frustumHeight * aspect) / 2;
  camera.right = (frustumHeight * aspect) / 2;
  camera.top = frustumHeight / 2;
  camera.bottom = -frustumHeight / 2;
  camera.position.set(
    cameraDistance * Math.cos(elevation) * Math.sin(azimuth),
    cameraDistance * Math.sin(elevation),
    cameraDistance * Math.cos(elevation) * Math.cos(azimuth)
  );
  camera.lookAt(0, -0.2, 0);
  camera.updateProjectionMatrix();

  if (directionalLight) {
    const shadowBounds = Math.max(rows, cols) * 1.5;
    directionalLight.shadow.camera.left = -shadowBounds;
    directionalLight.shadow.camera.right = shadowBounds;
    directionalLight.shadow.camera.top = shadowBounds;
    directionalLight.shadow.camera.bottom = -shadowBounds;
    directionalLight.shadow.camera.updateProjectionMatrix();
  }

  renderer.render(scene!, camera);
};

const rebuildBoard = () => {
  if (!scene || !renderer || !tileGeometry || props.board.length === 0) return;

  disposeDynamicBoard();
  const rows = props.board.length;
  const cols = props.board[0]?.length ?? 0;
  if (cols === 0) return;

  const root = new THREE.Group();
  const boardWidth = cols * CELL_SPACING;
  const boardDepth = rows * CELL_SPACING;
  const pedestal = new THREE.Mesh(
    new THREE.BoxGeometry(boardWidth + 0.54, 0.28, boardDepth + 0.54),
    pedestalMaterial!
  );
  dynamicGeometries.push(pedestal.geometry);
  pedestal.position.y = -0.83;
  pedestal.castShadow = true;
  root.add(pedestal);
  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(boardWidth + 0.9, PLATFORM_HEIGHT, boardDepth + 0.9),
    platformMaterial!
  );
  dynamicGeometries.push(platform.geometry);
  platform.position.y = PLATFORM_TOP - PLATFORM_HEIGHT / 2;
  platform.castShadow = true;
  platform.receiveShadow = true;
  root.add(platform);

  const railWidth = boardWidth + 0.86;
  const railDepth = boardDepth + 0.86;
  addRail(root, railWidth, 0.04, 0, railDepth / 2);
  addRail(root, railWidth, 0.04, 0, -railDepth / 2);
  addRail(root, 0.04, railDepth, railWidth / 2, 0);
  addRail(root, 0.04, railDepth, -railWidth / 2, 0);

  // 四角信标让棋盘看起来像一台悬浮的探测仪。
  const beaconGeometry = new THREE.BoxGeometry(0.16, 0.22, 0.16);
  dynamicGeometries.push(beaconGeometry);
  for (const x of [-railWidth / 2, railWidth / 2]) {
    for (const z of [-railDepth / 2, railDepth / 2]) {
      const beacon = new THREE.Mesh(beaconGeometry, railMaterial!);
      beacon.position.set(x, 0.08, z);
      root.add(beacon);
    }
  }

  const markerGeometry = new THREE.BoxGeometry(0.28, 0.07, 0.035);
  dynamicGeometries.push(markerGeometry);
  for (const x of [-boardWidth / 2 + 0.75, boardWidth / 2 - 0.75]) {
    const marker = new THREE.Mesh(markerGeometry, markerMaterial!);
    marker.position.set(x, -0.35, boardDepth / 2 + 0.47);
    root.add(marker);
  }

  const count = rows * cols;
  const mesh = new THREE.InstancedMesh(tileGeometry, tileMaterials, count);
  const caps = new THREE.InstancedMesh(capGeometry!, capMaterial!, count);
  const glints = new THREE.InstancedMesh(glintGeometry!, glintMaterial!, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  glints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  caps.castShadow = true;
  tileMesh = mesh;
  capMesh = caps;
  glintMesh = glints;

  for (let index = 0; index < count; index++) {
    updateTileInstance(index);
    const row = Math.floor(index / cols);
    const col = index % cols;
    const cell = props.board[row][col];

    if (cell.isMine && cell.revealed) {
      const [x, z] = getCellPosition(index);
      root.add(createMine(x, z));
    } else if (cell.flagged && !cell.revealed) {
      const [x, z] = getCellPosition(index);
      root.add(createFlag(x, z));
    } else if (cell.revealed && cell.nearbyMines > 0) {
      const [x, z] = getCellPosition(index);
      root.add(createNumber(cell.nearbyMines, x, z));
    }
  }

  mesh.computeBoundingSphere();
  caps.computeBoundingSphere();
  glints.computeBoundingSphere();
  root.add(mesh);
  root.add(caps);
  root.add(glints);
  boardRoot = root;
  tileMesh = mesh;
  scene.add(root);
  resizeRenderer();
};

const getIntersectedIndex = (event: PointerEvent | MouseEvent): number | null => {
  if (!renderer || !camera || !tileMesh || !canvasElement.value) return null;

  const bounds = canvasElement.value.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return null;

  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
  scene?.updateMatrixWorld(true);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObject(tileMesh, false)[0];
  return hit?.instanceId ?? null;
};

const clearHover = () => {
  if (hoveredInstance.value !== null) {
    updateTileInstance(hoveredInstance.value, false);
    hoveredInstance.value = null;
    if (canvasElement.value) canvasElement.value.style.cursor = 'default';
    if (renderer && scene && camera) renderer.render(scene, camera);
  }
};

const handlePointerMove = (event: PointerEvent) => {
  if (props.gameStatus === 'gameover' || props.gameStatus === 'win') {
    clearHover();
    return;
  }

  const nextIndex = getIntersectedIndex(event);
  if (nextIndex === hoveredInstance.value) return;

  if (hoveredInstance.value !== null) updateTileInstance(hoveredInstance.value, false);
  hoveredInstance.value = nextIndex;
  if (nextIndex !== null) updateTileInstance(nextIndex, true);
  if (canvasElement.value) canvasElement.value.style.cursor = nextIndex === null ? 'default' : 'pointer';
  if (renderer && scene && camera) renderer.render(scene, camera);
};

const handlePointerDown = (event: PointerEvent) => {
  if (event.button !== 0 || props.gameStatus === 'gameover' || props.gameStatus === 'win') return;
  const index = getIntersectedIndex(event);
  if (index === null) return;

  const cols = columnCount.value;
  emit('cell-click', Math.floor(index / cols), index % cols);
};

const handleContextMenu = (event: MouseEvent) => {
  if (props.gameStatus === 'gameover' || props.gameStatus === 'win') return;
  const index = getIntersectedIndex(event);
  if (index === null) return;

  const cols = columnCount.value;
  emit('cell-right-click', Math.floor(index / cols), index % cols);
};

const emitCellClick = (row: number, col: number) => emit('cell-click', row, col);
const emitCellRightClick = (row: number, col: number) => emit('cell-right-click', row, col);

const startAnimation = () => {
  if (!renderer || !scene || !camera) return;
  const elapsed = new THREE.Clock();

  const renderFrame = () => {
    if (!renderer || !scene || !camera) return;

    if (!reducedMotion && boardRoot) {
      const time = elapsed.getElapsedTime();
      boardRoot.rotation.y = Math.sin(time * 0.3) * 0.045;
      boardRoot.position.y = Math.sin(time * 0.8) * 0.045;
    }

    renderer.render(scene, camera);
    animationFrame = window.requestAnimationFrame(renderFrame);
  };

  animationFrame = window.requestAnimationFrame(renderFrame);
};

const initializeScene = () => {
  if (!canvasElement.value) return;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvasElement.value,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power'
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
    scene.add(new THREE.HemisphereLight('#dbfff2', '#17142f', 1.45));

    directionalLight = new THREE.DirectionalLight('#fff1d5', 2.55);
    directionalLight.position.set(-12, 24, 14);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.set(1024, 1024);
    directionalLight.shadow.camera.near = 0.1;
    directionalLight.shadow.camera.far = 140;
    directionalLight.shadow.bias = -0.0002;
    scene.add(directionalLight);

    const violetLight = new THREE.PointLight('#ff789e', 25, 50, 2);
    violetLight.position.set(12, 8, -10);
    scene.add(violetLight);

    const cyanLight = new THREE.PointLight('#61efe0', 25, 42, 2);
    cyanLight.position.set(-10, 6, 10);
    scene.add(cyanLight);

    tileGeometry = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE);
    capGeometry = new THREE.BoxGeometry(TILE_SIZE * 0.73, 0.08, TILE_SIZE * 0.73);
    glintGeometry = new THREE.BoxGeometry(0.16, 0.018, 0.09);
    symbolGeometry = new THREE.BoxGeometry(1, 1, 1);
    mineBodyGeometry = new THREE.IcosahedronGeometry(0.28, 1);
    mineSpikeGeometry = new THREE.ConeGeometry(0.075, 0.22, 6);
    mineBandGeometry = new THREE.TorusGeometry(0.265, 0.018, 4, 16);
    mineFuseGeometry = new THREE.CylinderGeometry(0.075, 0.095, 0.09, 8);
    mineLedGeometry = new THREE.SphereGeometry(0.052, 8, 6);
    const topMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.55,
      metalness: 0.08,
      flatShading: true
    });
    const sideMaterial = new THREE.MeshStandardMaterial({
      color: '#24536f',
      roughness: 0.75,
      metalness: 0.04,
      flatShading: true
    });
    const bottomMaterial = new THREE.MeshStandardMaterial({
      color: '#1a354f',
      roughness: 0.54,
      metalness: 0.18
    });
    tileMaterials = [sideMaterial, sideMaterial, topMaterial, bottomMaterial, sideMaterial, sideMaterial];
    capMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.48,
      metalness: 0.06,
      flatShading: true
    });
    glintMaterial = new THREE.MeshStandardMaterial({
      color: '#c8fff1',
      emissive: '#66cfc9',
      emissiveIntensity: 0.35,
      roughness: 0.45
    });

    platformMaterial = new THREE.MeshStandardMaterial({
      color: '#293650',
      roughness: 0.72,
      metalness: 0.08,
      flatShading: true
    });
    pedestalMaterial = new THREE.MeshStandardMaterial({
      color: '#11182f',
      roughness: 0.8,
      metalness: 0.06,
      flatShading: true
    });
    railMaterial = new THREE.MeshStandardMaterial({
      color: '#ffbd75',
      emissive: '#9a5766',
      emissiveIntensity: 1.2,
      roughness: 0.28,
      metalness: 0.56
    });
    markerMaterial = new THREE.MeshStandardMaterial({
      color: '#9cfff0',
      emissive: '#48d4cb',
      emissiveIntensity: 0.8,
      roughness: 0.35
    });

    resizeRenderer();
    rebuildBoard();
    webglReady.value = true;
    startAnimation();
  } catch {
    if (renderer) renderer.dispose();
    renderer = null;
    webglReady.value = false;
  }
};

watch(() => props.board, rebuildBoard, { deep: true, flush: 'post' });
watch([canvasWidth, canvasHeight], () => {
  resizeRenderer();
  rebuildBoard();
});

onMounted(() => {
  viewportWidth.value = window.innerWidth;
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  resizeListener = () => {
    viewportWidth.value = window.innerWidth;
  };
  window.addEventListener('resize', resizeListener);
  initializeScene();
});

onBeforeUnmount(() => {
  if (resizeListener) window.removeEventListener('resize', resizeListener);
  if (animationFrame) window.cancelAnimationFrame(animationFrame);
  disposeDynamicBoard();
  tileGeometry?.dispose();
  capGeometry?.dispose();
  glintGeometry?.dispose();
  symbolGeometry?.dispose();
  mineBodyGeometry?.dispose();
  mineSpikeGeometry?.dispose();
  mineBandGeometry?.dispose();
  mineFuseGeometry?.dispose();
  mineLedGeometry?.dispose();
  numberGeometries.forEach((geometry) => geometry.dispose());
  numberGeometries.clear();
  tileMaterials.forEach((material) => material.dispose());
  capMaterial?.dispose();
  glintMaterial?.dispose();
  platformMaterial?.dispose();
  pedestalMaterial?.dispose();
  railMaterial?.dispose();
  markerMaterial?.dispose();
  symbolMaterials.forEach((material) => material.dispose());
  symbolMaterials.clear();
  renderer?.dispose();
  renderer = null;
  scene = null;
  camera = null;
});
</script>

<style scoped>
.three-game-board {
  flex: 0 0 auto;
  line-height: 0;
}

.three-board-stage {
  position: relative;
  flex: 0 0 auto;
  cursor: default;
  line-height: 0;
  filter: drop-shadow(0 14px 12px rgba(3, 12, 27, 0.7));
}

.three-board-stage::before {
  position: absolute;
  inset: 12% 8%;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(93, 234, 215, 0.22), transparent 68%);
  content: '';
  pointer-events: none;
  transform: scaleY(0.7);
}

.three-board-canvas {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: manipulation;
}

.three-game-board :deep(.game-board) {
  margin: 0 auto;
}
</style>
