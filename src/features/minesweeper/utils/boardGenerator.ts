import type { Cell } from '../types';

/** 生成棋盘、随机布雷并填充邻雷计数。 */
export const generateBoard = (rows: number, cols: number, mineCount: number): Cell[][] => {
  // 每格独立初始化，避免共享单元格对象。
  const board: Cell[][] = Array(rows).fill(null).map(() => 
    Array(cols).fill(null).map(() => ({
      isMine: false,
      nearbyMines: 0,
      revealed: false,
      flagged: false
    }))
  );

  placeMines(board, mineCount);

  calculateNearbyMines(board);

  return board;
};

/** 随机选取尚未布雷的格子，直到达到目标数量。 */
const placeMines = (board: Cell[][], mineCount: number): void => {
  const rows = board.length;
  const cols = board[0].length;
  let placedMines = 0;

  while (placedMines < mineCount) {
    const row = Math.floor(Math.random() * rows);
    const col = Math.floor(Math.random() * cols);

    if (!board[row][col].isMine) {
      board[row][col].isMine = true;
      placedMines++;
    }
  }
};

/** 为每个安全格填入相邻地雷数。 */
const calculateNearbyMines = (board: Cell[][]): void => {
  const rows = board.length;
  const cols = board[0].length;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!board[row][col].isMine) {
        board[row][col].nearbyMines = countNearbyMines(board, row, col);
      }
    }
  }
};

/** 统计单个格子周围的地雷数。 */
const countNearbyMines = (board: Cell[][], row: number, col: number): number => {
  const rows = board.length;
  const cols = board[0].length;
  let count = 0;

  // 遍历相邻区域并跳过单元格自身。
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
      if (r !== row || c !== col) {
        if (board[r][c].isMine) {
          count++;
        }
      }
    }
  }

  return count;
};
