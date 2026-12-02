// 单元格类型
export interface Cell {
  isMine: boolean;
  nearbyMines: number;
  revealed: boolean;
  flagged: boolean;
}

// 难度级别
export type Difficulty = 'easy' | 'medium' | 'hard';

// 游戏状态
export type GameStatus = 'ready' | 'playing' | 'gameover' | 'win';

// 难度配置
export interface DifficultyConfig {
  rows: number;
  cols: number;
  mines: number;
}

// 单局成绩保存原始秒数，展示精度由计分组件控制。
export interface ScoreRecord {
  score: number;
  time: number;
  recordedAt: string;
  won: boolean;
}

// 分难度保留成绩，便于独立计算最高分和最快通关时间。
export type ScoreHistory = Record<Difficulty, ScoreRecord[]>;
