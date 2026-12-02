import type { Difficulty, ScoreHistory, ScoreRecord } from '../types';

// 版本号用于未来调整存档格式时识别旧数据。
const SCORE_STORAGE_KEY = 'webMineGame.scoreHistory.v1';

// 首次启动或存档损坏时使用空记录继续游戏。
export const createEmptyScoreHistory = (): ScoreHistory => ({
  easy: [],
  medium: [],
  hard: []
});

// 读取存档前校验字段，拒绝不完整或精度异常的记录。
const isScoreRecord = (value: unknown): value is ScoreRecord => {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;
  return typeof record.score === 'number'
    && Number.isFinite(record.score)
    && record.score >= 0
    && Number.isSafeInteger(record.score * 2)
    && typeof record.time === 'number'
    && Number.isFinite(record.time)
    && record.time >= 0
    && typeof record.recordedAt === 'string'
    && typeof record.won === 'boolean';
};

// 逐档过滤无效数据，避免旧版或损坏记录影响展示。
// 读取并过滤存档；解析失败时返回空记录以保证游戏可继续。
export const readScoreHistory = (): ScoreHistory => {
  try {
    const rawHistory = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (!rawHistory) return createEmptyScoreHistory();

    const parsed: unknown = JSON.parse(rawHistory);
    if (typeof parsed !== 'object' || parsed === null) return createEmptyScoreHistory();

    const stored = parsed as Record<string, unknown>;
    return {
      easy: Array.isArray(stored.easy) ? stored.easy.filter(isScoreRecord) : [],
      medium: Array.isArray(stored.medium) ? stored.medium.filter(isScoreRecord) : [],
      hard: Array.isArray(stored.hard) ? stored.hard.filter(isScoreRecord) : []
    };
  } catch {
    return createEmptyScoreHistory();
  }
};

export const writeScoreHistory = (history: ScoreHistory): void => {
  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // 本地存储不可用时保留当前会话内存中的成绩。
  }
};

// 返回新的历史对象，避免修改调用方持有的旧记录。
export const addScoreRecord = (
  history: ScoreHistory,
  difficulty: Difficulty,
  record: ScoreRecord
): ScoreHistory => {
  const nextHistory: ScoreHistory = {
    easy: [...history.easy],
    medium: [...history.medium],
    hard: [...history.hard]
  };
  nextHistory[difficulty].unshift(record);
  writeScoreHistory(nextHistory);
  return nextHistory;
};
