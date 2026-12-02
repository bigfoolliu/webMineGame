// 对外只暴露页面需要的组件、状态入口、配置和领域类型。
export { default as DifficultySelector } from './components/DifficultySelector.vue';
export { default as GameControls } from './components/GameControls.vue';
export { default as ThreeGameBoard } from './components/ThreeGameBoard.vue';
export { useMinesweeperGame } from './composables/useMinesweeperGame';
export { DIFFICULTY_CONFIG } from './config/difficulty';
export { oceanFish } from './data/oceanFish';
export type {
  Cell,
  Difficulty,
  DifficultyConfig,
  GameStatus,
  ScoreHistory,
  ScoreRecord
} from './types';
