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
  if (viewportWidth.value <= 680) return viewportWidth.value <= 380 ? 26 : 30;
  return columnCount.value <= 9 ? 42 : columnCount.value <= 16 ? 34 : 28;
});
const canvasWidth = computed(() => columnCount.value * cellPixelSize.value + 58);
const canvasHeight = computed(() => rowCount.value * cellPixelSize.value + 74);

const CELL_SPACING = 1.04;
const TILE_SIZE = 0.94;
const TILE_HEIGHT = 0.56;
const PLATFORM_HEIGHT = 0.72;
const PLATFORM_TOP = -0.05;

const numberColors: Record<number, string> = {
  1: '#205ac7',
  2: '#1d7046',
  3: '#c23848',
  4: '#3d3f91',
  5: '#873e36',
  6: '#0d6b6e',
  7: '#233148',
  8: '#66717d'
};

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.OrthographicCamera | null = null;
let boardRoot: THREE.Group | null = null;
let tileMesh: THREE.InstancedMesh | null = null;
let capMesh: THREE.InstancedMesh | null = null;
let tileGeometry: THREE.BoxGeometry | null = null;
let capGeometry: THREE.BoxGeometry | null = null;
let tileMaterials: THREE.Material[] = [];
let capMaterial: THREE.MeshStandardMaterial | null = null;
let platformMaterial: THREE.MeshStandardMaterial | null = null;
let pedestalMaterial: THREE.MeshStandardMaterial | null = null;
let railMaterial: THREE.MeshStandardMaterial | null = null;
let dynamicGeometries: THREE.BufferGeometry[] = [];
let symbolMaterials = new Map<string, THREE.SpriteMaterial>();
let directionalLight: THREE.DirectionalLight | null = null;
let animationFrame = 0;
let reducedMotion = false;
let resizeListener: (() => void) | null = null;
let colorScratch = new THREE.Color();
let transformScratch = new THREE.Object3D();
let capScratch = new THREE.Object3D();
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

const createSymbolMaterial = (symbol: string): THREE.SpriteMaterial => {
  const existingMaterial = symbolMaterials.get(symbol);
  if (existingMaterial) return existingMaterial;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingEnabled = false;

  if (symbol === 'flag') {
    context.fillStyle = '#e2f1ff';
    context.fillRect(37, 20, 8, 88);
    context.fillRect(25, 108, 46, 8);
    context.fillStyle = '#ff7a75';
    context.fillRect(45, 24, 48, 9);
    context.fillRect(45, 33, 37, 9);
    context.fillRect(45, 42, 26, 9);
    context.fillStyle = '#ffd4a1';
    context.fillRect(45, 24, 25, 5);
  } else if (symbol === 'mine') {
    context.fillStyle = '#18233e';
    context.fillRect(55, 15, 18, 19);
    context.fillRect(34, 34, 60, 12);
    context.fillRect(22, 46, 84, 48);
    context.fillRect(34, 94, 60, 12);
    context.fillRect(55, 106, 18, 8);
    context.fillRect(14, 59, 8, 22);
    context.fillRect(106, 59, 8, 22);
    context.fillStyle = '#f5c86f';
    context.fillRect(42, 51, 49, 39);
    context.fillStyle = '#fff4cd';
    context.fillRect(42, 51, 17, 15);
    context.fillRect(83, 76, 8, 14);
  } else {
    const number = Number(symbol);
    context.font = '900 96px ui-monospace, SFMono-Regular, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 8;
    context.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    context.strokeText(symbol, 64, 65);
    context.fillStyle = numberColors[number] ?? '#233148';
    context.fillText(symbol, 64, 65);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false
  });
  symbolMaterials.set(symbol, material);
  return material;
};

const createLabel = (symbol: string, x: number, y: number, z: number): THREE.Sprite => {
  const sprite = new THREE.Sprite(createSymbolMaterial(symbol));
  sprite.position.set(x, y, z);
  sprite.scale.set(symbol === 'mine' ? 0.72 : 0.62, symbol === 'mine' ? 0.72 : 0.62, 1);
  sprite.renderOrder = 2;
  return sprite;
};

const disposeDynamicBoard = () => {
  if (!boardRoot) return;

  scene?.remove(boardRoot);
  for (const geometry of dynamicGeometries) geometry.dispose();
  dynamicGeometries = [];
  boardRoot = null;
  tileMesh = null;
  capMesh = null;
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
  const verticalScale = cell.revealed ? 0.28 : 1;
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

  const count = rows * cols;
  const mesh = new THREE.InstancedMesh(tileGeometry, tileMaterials, count);
  const caps = new THREE.InstancedMesh(capGeometry!, capMaterial!, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  caps.castShadow = true;
  tileMesh = mesh;
  capMesh = caps;

  for (let index = 0; index < count; index++) {
    updateTileInstance(index);
    const row = Math.floor(index / cols);
    const col = index % cols;
    const cell = props.board[row][col];

    if (cell.isMine && cell.revealed) {
      const [x, z] = getCellPosition(index);
      root.add(createLabel('mine', x, PLATFORM_TOP + TILE_HEIGHT * 0.28 + 0.05, z));
    } else if (cell.flagged && !cell.revealed) {
      const [x, z] = getCellPosition(index);
      root.add(createLabel('flag', x, PLATFORM_TOP + TILE_HEIGHT + 0.15, z));
    } else if (cell.revealed && cell.nearbyMines > 0) {
      const [x, z] = getCellPosition(index);
      root.add(createLabel(
        String(cell.nearbyMines),
        x,
        PLATFORM_TOP + TILE_HEIGHT * 0.28 + 0.05,
        z
      ));
    }
  }

  mesh.computeBoundingSphere();
  caps.computeBoundingSphere();
  root.add(mesh);
  root.add(caps);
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
  tileMaterials.forEach((material) => material.dispose());
  capMaterial?.dispose();
  platformMaterial?.dispose();
  pedestalMaterial?.dispose();
  railMaterial?.dispose();
  symbolMaterials.forEach((material) => {
    material.map?.dispose();
    material.dispose();
  });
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
