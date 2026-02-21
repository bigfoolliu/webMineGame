<template>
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
            <span v-if="cell.isMine">💣</span>
            <span v-else-if="cell.nearbyMines > 0" :style="{ color: getNumberColor(cell.nearbyMines) }">
              {{ cell.nearbyMines }}
            </span>
          </template>
          <template v-else-if="cell.flagged">
            <span>🚩</span>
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

const handleCellClick = (row: number, col: number) => {
  emit('cell-click', row, col);
};

const handleCellRightClick = (row: number, col: number) => {
  emit('cell-right-click', row, col);
};

const getNumberColor = (number: number): string => {
  const colors = {
    1: '#0000ff',
    2: '#008000',
    3: '#ff0000',
    4: '#000080',
    5: '#800000',
    6: '#008080',
    7: '#000000',
    8: '#808080'
  };
  return colors[number as keyof typeof colors] || '#000000';
};
</script>

<style scoped>
/* 组件特定样式 */
</style>