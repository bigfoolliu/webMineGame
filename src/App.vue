<template>
  <main class="game-container" aria-label="扫雷游戏">
    <!-- 页面框架：品牌信息、难度与计分控件、棋盘和操作提示。 -->
    <header class="game-header">
      <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
      <div class="brand-copy">
        <p class="game-eyebrow">PIXEL ARCADE <span>//</span> MISSION 01</p>
        <h1>扫雷游戏<span class="title-cursor">_</span></h1>
        <p class="game-subtitle">扫描未知区域 · 标记隐藏地雷</p>
      </div>
      <button
        class="audio-toggle"
        :class="{ 'is-muted': !soundEnabled }"
        type="button"
        :aria-pressed="soundEnabled"
        :aria-label="soundEnabled ? '关闭背景音和音效' : '开启背景音和音效'"
        :title="soundEnabled ? '声音已开启，首次操作后播放' : '开启背景音和音效'"
        @click="toggleAudio"
      >
        <svg
          class="audio-icon"
          :class="{ 'is-muted': !soundEnabled }"
          viewBox="0 0 24 24"
          aria-hidden="true"
          shape-rendering="crispEdges"
        >
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
          <path v-if="soundEnabled" d="M15 8v2h2v4h-2v2h-2v-2h2v-4h-2V8zm4-3h2v2h-2v2h2v6h-2v2h-2v-2h2V9h-2V7h2z" fill="currentColor" />
          <path v-else d="m16 9 2 2 2-2 1 1-2 2 2 2-1 1-2-2-2 2-1-1 2-2-2-2z" fill="currentColor" />
        </svg>
      </button>
    </header>
    <div class="game-toolbar">
      <DifficultySelector :difficulty="difficulty" @change="handleDifficultyChange" />
      <GameControls
        :mineCount="mineCount"
        :timeTenths="elapsedTenths"
        :bestTimeTenths="bestTimeTenths"
        :score="currentScore"
        :bestScore="bestScore"
        :gameStatus="gameStatus"
        @reset="resetGame"
      />
    </div>
    <section class="board-section" aria-label="雷区">
      <div class="board-section-heading"><span>FIELD / 3D VIEW</span><span class="board-live">● LIVE SIGNAL</span></div>
      <div class="board-viewport">
        <div class="ocean-fish-layer" :class="{ 'is-cheering': gameStatus === 'win' }" aria-hidden="true">
          <span
            v-for="fish in oceanFish"
            :key="fish.id"
            class="ocean-fish"
            :class="[`fish-${fish.species}`, fish.direction === 'left' ? 'swim-left' : 'swim-right']"
            :style="{
              '--fish-width': `${fish.width}px`,
              '--fish-top': `${fish.top}%`,
              '--fish-duration': `${fish.duration}s`,
              '--fish-delay': `${fish.delay}s`,
              '--fish-opacity': fish.opacity,
              '--fish-still-left': `${fish.stillLeft}%`,
              '--fish-cheer-delay': `${(fish.id % 5) * -0.12}s`,
              '--fish-flip': fish.direction === 'left' ? -1 : 1
            }"
          ></span>
        </div>
        <ThreeGameBoard
          :board="board"
          :gameStatus="gameStatus"
          :triggeredMine="triggeredMine"
          @cell-click="handleCellClick"
          @cell-right-click="handleCellRightClick"
        />
      </div>
      <div class="board-section-footer"><span>◢ 01</span><span>MINESWEEPER SYSTEM</span><span>02 ◣</span></div>
    </section>
    <p class="game-hint"><span>操作指南</span> 左键翻开 <b>+</b> 右键插旗 <b>+</b> 点击表情重新开始</p>
  </main>
</template>

<script setup lang="ts">
import {
  DifficultySelector,
  GameControls,
  ThreeGameBoard,
  oceanFish,
  useMinesweeperGame
} from './features/minesweeper';

// 页面只组合视图；对局状态和交互由扫雷功能模块统一管理。
const {
  difficulty,
  gameStatus,
  board,
  mineCount,
  elapsedTenths,
  currentScore,
  bestScore,
  bestTimeTenths,
  soundEnabled,
  triggeredMine,
  handleDifficultyChange,
  handleCellClick,
  handleCellRightClick,
  resetGame,
  toggleAudio
} = useMinesweeperGame();
</script>
