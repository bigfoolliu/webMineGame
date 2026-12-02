// 使用 Web Audio 合成音乐和音效，不依赖外部音频文件。
let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let compressor: DynamicsCompressorNode | null = null;
let audioEnabled = false;
let musicInterval: number | null = null;
let resumePending = false;
let musicStep = 0;

// 轻量循环旋律和低音线组成像素风背景音乐。
const melody = [
  523.25, 0, 392, 466.16, 0, 622.25, 587.33, 0,
  466.16, 392, 0, 349.23, 392, 466.16, 0, 523.25
];
const bassLine = [130.81, 146.83, 174.61, 130.81];
const MUSIC_BEAT_MS = 420;
const MASTER_VOLUME = 1.35;

// 首次需要播放时再创建音频节点，兼容浏览器自动播放限制。
const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined' || !window.AudioContext) return null;

  if (!audioContext) {
    audioContext = new window.AudioContext();
    masterGain = audioContext.createGain();
    compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -4;
    compressor.knee.value = 6;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    masterGain.gain.value = 0.0001;
    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  return audioContext;
};

// 共用振荡器和音量包络生成短促电子音。
const playTone = (
  frequency: number,
  duration: number,
  volume: number,
  waveform: OscillatorType = 'triangle',
  delay = 0
): void => {
  if (!audioEnabled) return;

  const context = getAudioContext();
  if (!context || !masterGain) return;

  const startAt = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();

  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  envelope.gain.setValueAtTime(0.0001, startAt);
  envelope.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  oscillator.connect(envelope);
  envelope.connect(masterGain);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
};

// 按节拍播放旋律，并定期叠加低音。
const playMusicStep = (): void => {
  if (!audioEnabled) return;

  const note = melody[musicStep % melody.length];
  if (note > 0) playTone(note, 0.2, 0.23, 'triangle');

  if (musicStep % 4 === 0) {
    const bass = bassLine[Math.floor(musicStep / 4) % bassLine.length];
    playTone(bass, 0.28, 0.14, 'square');
  }

  musicStep++;
};

// 防止重复创建背景音乐定时器。
const startMusic = (): void => {
  if (!audioEnabled || musicInterval !== null) return;

  musicStep = 0;
  playMusicStep();
  musicInterval = window.setInterval(playMusicStep, MUSIC_BEAT_MS);
};

// 终局或卸载时停止循环，但保留可复用的音频上下文。
export const stopBackgroundMusic = (): void => {
  if (musicInterval !== null) {
    window.clearInterval(musicInterval);
    musicInterval = null;
  }
};

// 开启时恢复音频上下文并启动循环，关闭时停止音乐并静音。
export const setAudioEnabled = (enabled: boolean): void => {
  if (!enabled) {
    audioEnabled = false;
    resumePending = false;
    stopBackgroundMusic();

    if (audioContext && masterGain) {
      masterGain.gain.cancelScheduledValues(audioContext.currentTime);
      masterGain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      void audioContext.suspend();
    }

    return;
  }

  if (audioEnabled && (musicInterval !== null || resumePending)) return;

  const context = getAudioContext();
  if (!context || !masterGain) return;

  audioEnabled = true;
  resumePending = true;
  void context.resume().then(() => {
    resumePending = false;
    if (!audioEnabled || !masterGain) return;

    masterGain.gain.cancelScheduledValues(context.currentTime);
    masterGain.gain.setTargetAtTime(MASTER_VOLUME, context.currentTime, 0.04);
    startMusic();
  }).catch(() => {
    resumePending = false;
  });
};

export const playRevealSound = (): void => {
  // 翻格用两段短音形成清脆的确认反馈。
  playTone(880, 0.07, 0.4, 'square');
  playTone(1174.66, 0.08, 0.28, 'triangle', 0.045);
};

// 插旗与取消旗标使用不同音高，便于区分操作结果。
export const playFlagSound = (flagged: boolean): void => {
  if (flagged) {
    playTone(740, 0.07, 0.36, 'square');
    playTone(988, 0.09, 0.26, 'triangle', 0.045);
  } else {
    playTone(554.37, 0.1, 0.28, 'triangle');
  }
};

export const playVictorySound = (): void => {
  // 逐级上扬的音阶提示胜利。
  [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
    playTone(frequency, 0.22, 0.32, 'triangle', index * 0.11);
  });
  playTone(1567.98, 0.32, 0.22, 'square', 0.45);
};

export const playExplosionSound = (): void => {
  if (!audioEnabled) return;

  const context = getAudioContext();
  if (!context || !masterGain) return;

  const now = context.currentTime;
  const noiseDuration = 0.52;
  const noiseLength = Math.ceil(context.sampleRate * noiseDuration);
  const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);

  // 噪声负责爆裂质感，低频振荡器补足冲击感。
  for (let index = 0; index < noiseLength; index++) {
    const decay = 1 - index / noiseLength;
    noiseData[index] = (Math.random() * 2 - 1) * decay;
  }

  const blast = context.createBufferSource();
  blast.buffer = noiseBuffer;
  const blastFilter = context.createBiquadFilter();
  blastFilter.type = 'lowpass';
  blastFilter.frequency.setValueAtTime(2400, now);
  blastFilter.frequency.exponentialRampToValueAtTime(180, now + 0.46);
  const blastEnvelope = context.createGain();
  blastEnvelope.gain.setValueAtTime(0.0001, now);
  blastEnvelope.gain.exponentialRampToValueAtTime(0.55, now + 0.008);
  blastEnvelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
  blast.connect(blastFilter);
  blastFilter.connect(blastEnvelope);
  blastEnvelope.connect(masterGain);
  blast.start(now);
  blast.stop(now + noiseDuration);

  const crack = context.createBufferSource();
  crack.buffer = noiseBuffer;
  const crackFilter = context.createBiquadFilter();
  crackFilter.type = 'highpass';
  crackFilter.frequency.setValueAtTime(1500, now);
  const crackEnvelope = context.createGain();
  crackEnvelope.gain.setValueAtTime(0.0001, now);
  crackEnvelope.gain.exponentialRampToValueAtTime(0.42, now + 0.004);
  crackEnvelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  crack.connect(crackFilter);
  crackFilter.connect(crackEnvelope);
  crackEnvelope.connect(masterGain);
  crack.start(now);
  crack.stop(now + 0.15);

  const boom = context.createOscillator();
  const boomEnvelope = context.createGain();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(118, now);
  boom.frequency.exponentialRampToValueAtTime(42, now + 0.48);
  boomEnvelope.gain.setValueAtTime(0.0001, now);
  boomEnvelope.gain.exponentialRampToValueAtTime(0.72, now + 0.01);
  boomEnvelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
  boom.connect(boomEnvelope);
  boomEnvelope.connect(masterGain);
  boom.start(now);
  boom.stop(now + 0.52);
};
