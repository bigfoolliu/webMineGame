<template>
  <!-- WebGL 不可用时使用此 DOM 棋盘作为可交互的降级视图。 -->
  <div
    class="game-board"
    :style="{
      gridTemplateRows: `repeat(${board.length}, 1fr)`,
      gridTemplateColumns: `repeat(${board[0]?.length || 0}, 1fr)`
    }"
  >
    <Cell
      v-for="(row, rowIndex) in board"
      :key="rowIndex"
    >
      <template v-for="(cell, colIndex) in row" :key="colIndex">
        <div
          class="game-cell"
          :class="{
            'revealed': cell.revealed,
            'flagged': cell.flagged,
            'mine': cell.isMine && cell.revealed
          }"
          @click="handleCellClick(rowIndex, colIndex)"
          @contextmenu.prevent="handleCellRightClick(rowIndex, colIndex)"
        >
          <template v-if="cell.revealed">
            <svg v-if="cell.isMine" class="cell-icon mine-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
              <path d="M7 1h3v2H8v2H6V3h1zM4 5h8v2h2v6h-2v2H4v-2H2V7h2z" fill="#11182d" />
              <path d="M5 7h6v5H5z" fill="#f6c866" />
              <path d="M5 7h2v2H5zM10 10h1v2h-1z" fill="#fff4cd" />
              <path d="M12 2h2v2h-2zM14 4h1v2h-1z" fill="#fff4cd" />
            </svg>
            <span v-else-if="cell.nearbyMines > 0" :style="{ color: getNumberColor(cell.nearbyMines) }">
              {{ cell.nearbyMines }}
            </span>
          </template>
          <template v-else-if="cell.flagged">
            <svg class="cell-icon flag-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
              <path d="M3 1h2v13H3zM1 14h8v2H1z" fill="#dce9f4" />
              <path d="M5 2h8v2h-2v2H5z" fill="#ff7a75" />
              <path d="M5 2h4v1H5z" fill="#ffd0ad" />
            </svg>
          </template>
        </div>
      </template>
    </Cell>
  </div>
</template>

<script setup lang="ts">
import { defineProps, defineEmits } from 'vue';
import Cell from './Cell.vue';
import type { Cell as CellType, GameStatus } from '../types';

defineProps<{
  board: CellType[][];
  gameStatus: GameStatus;
}>();

const emit = defineEmits<{
  'cell-click': [row: number, col: number];
  'cell-right-click': [row: number, col: number];
}>();

// 将格子事件交给对局层处理，展示组件不直接修改棋盘状态。
const handleCellClick = (row: number, col: number) => {
  emit('cell-click', row, col);
};

const handleCellRightClick = (row: number, col: number) => {
  emit('cell-right-click', row, col);
};

const getNumberColor = (number: number): string => {
  // 数字颜色沿用经典扫雷配色，未知值使用深色兜底。
  const colors = {
    1: '#205ac7',
    2: '#1d7046',
    3: '#c23848',
    4: '#3d3f91',
    5: '#873e36',
    6: '#0d6b6e',
    7: '#233148',
    8: '#66717d'
  };
  return colors[number as keyof typeof colors] || '#000000';
};
</script>
