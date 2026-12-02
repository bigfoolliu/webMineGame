import type { Difficulty, DifficultyConfig } from '../types';

// 每档难度集中配置棋盘尺寸和地雷数，避免规则散落在视图中。
export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  easy: { rows: 9, cols: 9, mines: 10 },
  medium: { rows: 16, cols: 16, mines: 40 },
  hard: { rows: 16, cols: 30, mines: 99 }
};
