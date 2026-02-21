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
