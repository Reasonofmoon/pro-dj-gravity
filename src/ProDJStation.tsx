import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Play, Download, Sparkles, Drum, Shuffle, Music, ChevronRight, X, Wand2, Settings, Send, Loader2, BarChart3, Bot } from 'lucide-react';
import * as Tone from 'tone';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import TutorialOverlay from './TutorialOverlay';
import { getApiKey } from './ai/geminiClient';
import { promptToMusic } from './ai/promptToMusic';
import { generateGenrePreset, GENRES } from './ai/genrePresets';
import { getCoachAdvice } from './ai/musicCoach';
import { analyzeLoops } from './ai/loopAnalyzer';
import type { MusicSetup, LoopAnalysis, CoachMessage } from './ai/validation';

// ─── CONSTANTS ───────────────────────────────────────────────────

const TRACK_TYPES = ['KICK', 'BASS', 'LEAD', 'FX'] as const;
type TrackType = (typeof TRACK_TYPES)[number];

const TRACK_COLORS: Record<TrackType, string> = {
  KICK: '#ef4444', BASS: '#3b82f6', LEAD: '#10b981', FX: '#f59e0b',
};
const TRACK_GLOW: Record<TrackType, string> = {
  KICK: 'rgba(239, 68, 68, 0.4)', BASS: 'rgba(59, 130, 246, 0.4)',
  LEAD: 'rgba(16, 185, 129, 0.4)', FX: 'rgba(245, 158, 11, 0.4)',
};

const SCALES: Record<string, string[]> = {
  'C Minor': ['C2', 'Eb2', 'F2', 'G2', 'Bb2', 'C3', 'Eb3', 'F3', 'G3', 'Bb3', 'C4'],
  'Phrygian': ['C2', 'Db2', 'Eb2', 'F2', 'G2', 'Ab2', 'Bb2', 'C3', 'Db3', 'Eb3'],
  'Major': ['C2', 'D2', 'E2', 'F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3'],
  'Lydian': ['C2', 'D2', 'E2', 'Gb2', 'G2', 'A2', 'B2', 'C3', 'D3', 'Gb3'],
  'Blues': ['C2', 'Eb2', 'F2', 'Gb2', 'G2', 'Bb2', 'C3', 'Eb3', 'F3', 'Gb3'],
  'Pentatonic': ['C2', 'D2', 'E2', 'G2', 'A2', 'C3', 'D3', 'E3', 'G3', 'A3'],
  'Dorian': ['C2', 'D2', 'Eb2', 'F2', 'G2', 'A2', 'Bb2', 'C3', 'D3', 'Eb3'],
};

// Each texture has a complete, distinct sound profile
// Each texture maps to a distinct INSTRUMENT, not just an oscillator.
// synthKind: 'fm' = FMSynth (bells/marimba), 'am' = AMSynth (crystal), 'basic' = Synth (warm)
const TEXTURES = {
  metal: {
    name: 'Vibraphone',    // 비브라폰 — 맑은 금속 벨 소리
    restitution: 0.95, color: '#e2e8f0',
    synthKind: 'fm' as const,
    fmHarmonicity: 6, fmModIndex: 12,   // high harmonicity → metallic bell
    filterFreq: 8000, filterType: 'lowpass' as BiquadFilterType,
    envelope: { attack: 0.001, decay: 0.8, sustain: 0.05, release: 2.0 },
    modEnvelope: { attack: 0.001, decay: 0.5, sustain: 0.02, release: 1.5 },
    reverbWet: 0.4, reverbDecay: 3.0,
    delayTime: '8n', delayFeedback: 0.12, delayWet: 0.08,
    noteDuration: '4n', detune: 0, octaveShift: 0,
  },
  rubber: {
    name: 'Warm Bass',     // 따뜻한 베이스 — 어쿠스틱 우드베이스 느낌
    restitution: 0.6, color: '#f59e0b',
    synthKind: 'basic' as const,
    oscType: 'sine' as OscillatorType,
    filterFreq: 600, filterType: 'lowpass' as BiquadFilterType,
    envelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.4 },
    reverbWet: 0.08, reverbDecay: 0.5,
    delayTime: '16n', delayFeedback: 0, delayWet: 0,
    noteDuration: '8n', detune: 0, octaveShift: -1,
  },
  glass: {
    name: 'Crystal Bowl',  // 크리스탈 싱잉볼 — 깨끗하고 투명한 음
    restitution: 0.85, color: '#a5f3fc',
    synthKind: 'am' as const,
    amHarmonicity: 3.5,     // AM synthesis → shimmering crystal
    filterFreq: 12000, filterType: 'lowpass' as BiquadFilterType,
    envelope: { attack: 0.005, decay: 0.3, sustain: 0.5, release: 3.5 },
    modEnvelope: { attack: 0.01, decay: 0.5, sustain: 0.3, release: 3.0 },
    reverbWet: 0.55, reverbDecay: 4.5,
    delayTime: '4n', delayFeedback: 0.25, delayWet: 0.2,
    noteDuration: '2n', detune: 0, octaveShift: 1,
  },
  wood: {
    name: 'Marimba',       // 마림바 — 따뜻하고 둥근 나무 타격음
    restitution: 0.4, color: '#92400e',
    synthKind: 'fm' as const,
    fmHarmonicity: 4, fmModIndex: 2,    // low mod → warm wooden tone
    filterFreq: 3000, filterType: 'lowpass' as BiquadFilterType,
    envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.3 },
    modEnvelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.2 },
    reverbWet: 0.15, reverbDecay: 1.0,
    delayTime: '16n', delayFeedback: 0, delayWet: 0,
    noteDuration: '8n', detune: 0, octaveShift: 0,
  },
  ice: {
    name: 'Celesta',       // 셀레스타 — 글로켄슈필 같은 맑고 높은 음
    restitution: 0.99, color: '#60a5fa',
    synthKind: 'fm' as const,
    fmHarmonicity: 8, fmModIndex: 5,    // celesta bell tone
    filterFreq: 10000, filterType: 'lowpass' as BiquadFilterType,
    envelope: { attack: 0.001, decay: 0.15, sustain: 0.1, release: 2.2 },
    modEnvelope: { attack: 0.001, decay: 0.1, sustain: 0.05, release: 1.5 },
    reverbWet: 0.35, reverbDecay: 3.5,
    delayTime: '8n.', delayFeedback: 0.2, delayWet: 0.15,
    noteDuration: '4n', detune: 0, octaveShift: 1,
  },
};

type TextureKey = keyof typeof TEXTURES;
type ShapeType = 'Platform' | 'RampL' | 'RampR' | 'Circle' | 'Triangle' | 'Bowl' | 'Diamond' | 'Funnel';

interface PhysicsBarrier { id: string; type: ShapeType; x: number; y: number; w: number; h: number; texture: TextureKey; }
interface Ball { x: number; y: number; vx: number; vy: number; radius: number; color: string; track: TrackType; trail: { x: number; y: number; alpha: number }[]; age: number; }

// ─── MUSIC INTELLIGENCE: QUANTIZATION ───────────────────────────

function quantizeTime(time: number, bpm: number, subdivision: number = 16): number {
  const beatDuration = 60 / bpm;
  const gridUnit = beatDuration / (subdivision / 4);
  return Math.round(time / gridUnit) * gridUnit;
}

// ─── MUSIC INTELLIGENCE: RHYTHM PATTERNS ────────────────────────

const RHYTHM_PATTERNS: Record<string, { name: string; emoji: string; beats: number[] }> = {
  fourOnFloor: { name: '4-on-Floor', emoji: '🥁', beats: [0, 1, 2, 3] },
  offbeat: { name: 'Off-beat', emoji: '🎵', beats: [0.5, 1.5, 2.5, 3.5] },
  breakbeat: { name: 'Breakbeat', emoji: '💥', beats: [0, 0.75, 1.5, 2, 3, 3.5] },
  waltz: { name: 'Waltz', emoji: '💃', beats: [0, 1, 2] },
  trap: { name: 'Trap Hi-hat', emoji: '⚡', beats: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.25, 3.5, 3.75] },
};

// ─── PER-TEXTURE SYNTH VOICE ────────────────────────────────────
// Uses FMSynth (bells/marimba), AMSynth (crystal), or basic Synth (bass)
// for distinctly different, clear musical tones per texture.

interface TextureVoice { synth: Tone.PolySynth; filter: Tone.Filter; delay: Tone.FeedbackDelay; reverb: Tone.Reverb; }

function createTextureVoice(tex: typeof TEXTURES[TextureKey], volumeNode: Tone.Volume): TextureVoice {
  const reverb = new Tone.Reverb({ decay: tex.reverbDecay, wet: tex.reverbWet }).connect(volumeNode);
  const delay = new Tone.FeedbackDelay({ delayTime: tex.delayTime, feedback: tex.delayFeedback, wet: tex.delayWet }).connect(reverb);
  const filter = new Tone.Filter(tex.filterFreq, tex.filterType).connect(delay);

  let synth: Tone.PolySynth;

  if (tex.synthKind === 'fm') {
    // FMSynth: bell-like, marimba, celesta tones
    synth = new Tone.PolySynth(Tone.FMSynth).connect(filter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (synth as any).set({
      harmonicity: (tex as Record<string, unknown>).fmHarmonicity ?? 4,
      modulationIndex: (tex as Record<string, unknown>).fmModIndex ?? 5,
      envelope: tex.envelope,
      modulation: { type: 'sine' },
      modulationEnvelope: (tex as Record<string, unknown>).modEnvelope ?? tex.envelope,
      detune: tex.detune,
    });
  } else if (tex.synthKind === 'am') {
    // AMSynth: shimmering crystal, singing bowl
    synth = new Tone.PolySynth(Tone.AMSynth).connect(filter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (synth as any).set({
      harmonicity: (tex as Record<string, unknown>).amHarmonicity ?? 3,
      envelope: tex.envelope,
      modulation: { type: 'sine' },
      modulationEnvelope: (tex as Record<string, unknown>).modEnvelope ?? tex.envelope,
      detune: tex.detune,
    });
  } else {
    // Basic Synth: clean sine for warm bass
    synth = new Tone.PolySynth(Tone.Synth).connect(filter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (synth as any).set({
      oscillator: { type: (tex as Record<string, unknown>).oscType ?? 'sine' },
      envelope: tex.envelope,
      detune: tex.detune,
    });
  }

  return { synth, filter, delay, reverb };
}

// ─── TRACK STATE MACHINE (RC-505/Ditto 패턴) ────────────────────
type TrackState = 'EMPTY' | 'RECORDING' | 'PLAYING' | 'OVERDUBBING' | 'STOPPED';

class TrackManager {
  public part: Tone.Part | null = null;
  public events: { time: number; note: string; velocity: number; texture: TextureKey }[] = [];
  public state: TrackState = 'EMPTY';
  public isMuted = false;
  public volumeNode: Tone.Volume;
  public voices: Record<TextureKey, TextureVoice>;
  public loopBars = 4;

  // Undo/Redo — RC-505 패턴: 마지막 오버더빙 레이어 단위
  private undoStack: typeof this.events[] = [];
  private redoStack: typeof this.events[] = [];

  // Backward compatibility getters
  get isRecording() { return this.state === 'RECORDING' || this.state === 'OVERDUBBING'; }

  constructor(_trackType: TrackType) {
    this.volumeNode = new Tone.Volume(0).toDestination();
    this.voices = {} as Record<TextureKey, TextureVoice>;
    for (const key of Object.keys(TEXTURES) as TextureKey[]) {
      this.voices[key] = createTextureVoice(TEXTURES[key], this.volumeNode);
    }
  }

  // ── RECORD: 첫 녹음 시작 (EMPTY → RECORDING) ──
  start() {
    this.events = [];
    this.undoStack = [];
    this.redoStack = [];
    if (this.part) { this.part.dispose(); this.part = null; }
    this.state = 'RECORDING';
  }

  // ── OVERDUB: 기존 루프 위에 새 이벤트 추가 (PLAYING → OVERDUBBING) ──
  overdub() {
    if (this.state !== 'PLAYING' && this.state !== 'STOPPED') return;
    this.undoStack.push([...this.events]); // 현재 상태 백업
    this.redoStack = []; // 새 오버더빙시 redo 스택 클리어
    this.state = 'OVERDUBBING';
  }

  record(xPercent: number, force: number, textureName: TextureKey, scale: string[]) {
    if (this.state !== 'RECORDING' && this.state !== 'OVERDUBBING') return;
    const tex = TEXTURES[textureName];
    const noteIndex = Math.floor(xPercent * (scale.length - 1));
    let note = scale[Math.max(0, Math.min(noteIndex, scale.length - 1))];
    if (tex.octaveShift !== 0) {
      const match = note.match(/^([A-Gb#]+)(\d+)$/);
      if (match) note = match[1] + String(Math.max(1, parseInt(match[2]) + tex.octaveShift));
    }
    const bps = Tone.Transport.bpm.value / 60;
    const beatsPerLoop = this.loopBars * 4;
    const loopDurationSec = beatsPerLoop / bps;
    const time = Tone.Transport.seconds % loopDurationSec;
    const vel = Math.min(Math.max(force, 0.05), 1);
    this.events.push({ time, note, velocity: vel, texture: textureName });
    const voice = this.voices[textureName];
    voice.synth.triggerAttackRelease(note, tex.noteDuration, undefined, vel);
  }

  // ── COMMIT LOOP: 녹음/오버더빙 종료 → PLAYING ──
  commitLoop(quantize: boolean = true, bpm: number = 128) {
    if (this.state !== 'RECORDING' && this.state !== 'OVERDUBBING') return;
    if (this.part) this.part.dispose();
    if (this.events.length === 0) { this.part = null; this.state = 'EMPTY'; return; }

    if (quantize) {
      this.events = this.events.map(e => ({ ...e, time: quantizeTime(e.time, bpm) }));
    }

    const bps = bpm / 60;
    const beatsPerLoop = this.loopBars * 4;
    const loopDurationSec = beatsPerLoop / bps;

    this.part = new Tone.Part((time, val) => {
      if (this.isMuted) return;
      const tex = TEXTURES[val.texture as TextureKey];
      const voice = this.voices[val.texture as TextureKey];
      voice.synth.triggerAttackRelease(val.note, tex.noteDuration, time, val.velocity);
    }, this.events.map(e => ({ time: e.time, note: e.note, velocity: e.velocity, texture: e.texture })));
    this.part.loop = true;
    this.part.loopStart = 0;
    this.part.loopEnd = loopDurationSec;
    this.part.start(0);
    this.state = 'PLAYING';
  }

  // ── STOP: 재생 정지 (PLAYING → STOPPED) ──
  stop() {
    if (this.part) { this.part.stop(); }
    if (this.state === 'PLAYING' || this.state === 'OVERDUBBING') {
      if (this.state === 'OVERDUBBING') this.commitLoop(true, Tone.Transport.bpm.value);
      this.state = 'STOPPED';
    }
  }

  // ── RESUME: 정지에서 재개 (STOPPED → PLAYING) ──
  resume() {
    if (this.state !== 'STOPPED' || !this.part) return;
    this.part.start(0);
    this.state = 'PLAYING';
  }

  // ── UNDO: 마지막 오버더빙 취소 (Ditto 1.5초 홀드 패턴) ──
  undo(bpm: number) {
    if (this.undoStack.length === 0) return;
    this.redoStack.push([...this.events]);
    this.events = this.undoStack.pop()!;
    this._rebuildPart(bpm);
  }

  // ── REDO: 취소한 오버더빙 복구 ──
  redo(bpm: number) {
    if (this.redoStack.length === 0) return;
    this.undoStack.push([...this.events]);
    this.events = this.redoStack.pop()!;
    this._rebuildPart(bpm);
  }

  // ── 내부: Part 재구성 ──
  private _rebuildPart(bpm: number) {
    if (this.part) this.part.dispose();
    if (this.events.length === 0) { this.part = null; this.state = 'EMPTY'; return; }
    const bps = bpm / 60;
    const loopDurationSec = (this.loopBars * 4) / bps;
    this.part = new Tone.Part((time, val) => {
      if (this.isMuted) return;
      const tex = TEXTURES[val.texture as TextureKey];
      const voice = this.voices[val.texture as TextureKey];
      voice.synth.triggerAttackRelease(val.note, tex.noteDuration, time, val.velocity);
    }, this.events.map(e => ({ time: e.time, note: e.note, velocity: e.velocity, texture: e.texture })));
    this.part.loop = true;
    this.part.loopStart = 0;
    this.part.loopEnd = loopDurationSec;
    if (this.state === 'PLAYING' || this.state === 'STOPPED') this.part.start(0);
  }

  // ── PEDAL TAP: RC-505 상태 전이 (메인 풋스위치 1탭) ──
  pedalTap(bpm: number) {
    switch (this.state) {
      case 'EMPTY':
        this.start(); // → RECORDING
        break;
      case 'RECORDING':
        this.commitLoop(true, bpm); // → PLAYING
        break;
      case 'PLAYING':
        this.overdub(); // → OVERDUBBING
        break;
      case 'OVERDUBBING':
        this.commitLoop(true, bpm); // → PLAYING
        break;
      case 'STOPPED':
        this.resume(); // → PLAYING
        break;
    }
  }

  toggleMute() { this.isMuted = !this.isMuted; this.volumeNode.mute = this.isMuted; }
  clear() {
    this.events = [];
    this.undoStack = [];
    this.redoStack = [];
    if (this.part) { this.part.dispose(); this.part = null; }
    this.state = 'EMPTY';
  }
  dispose() {
    this.clear();
    for (const voice of Object.values(this.voices)) {
      voice.synth.dispose(); voice.filter.dispose(); voice.delay.dispose(); voice.reverb.dispose();
    }
    this.volumeNode.dispose();
  }
}

// ─── GUIDED WORKFLOW STEPS ──────────────────────────────────────

const GUIDE_STEPS = [
  { id: 1, title: 'Choose Track', desc: 'Pick KICK, BASS, LEAD, or FX', emoji: '🎯' },
  { id: 2, title: 'Place Barriers', desc: 'Use "Smart Fill" or edit manually', emoji: '🧱' },
  { id: 3, title: 'Record', desc: 'Press the REC pedal', emoji: '🔴' },
  { id: 4, title: 'Drop Balls', desc: 'Click the canvas', emoji: '⚡' },
  { id: 5, title: 'Commit Loop', desc: 'Press pedal again to loop', emoji: '🔁' },
  { id: 6, title: 'Layer More', desc: 'Switch tracks and repeat', emoji: '📚' },
  { id: 7, title: 'Export', desc: 'Download your mix as WAV', emoji: '💾' },
];

// ─── MAIN COMPONENT ─────────────────────────────────────────────

export default function ProDJStation() {
  const [hasStarted, setHasStarted] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [activeTrack, setActiveTrack] = useState<TrackType>('KICK');
  const [selectedShape, setSelectedShape] = useState<ShapeType>('Platform');
  const [selectedTexture, setSelectedTexture] = useState<TextureKey>('metal');
  const [bpm, setBpm] = useState(128);
  const [currentScale, setCurrentScale] = useState('C Minor');
  const [gravity, setGravity] = useState(0.25);
  const [ballCount, setBallCount] = useState(0);
  const [loopBars, setLoopBars] = useState(4);
  const [guideStep, setGuideStep] = useState(1);
  const [showGuide, setShowGuide] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  // ─── TRACK STATE (RC-505/Ditto 패턴: refs → React state 동기화) ──
  const [trackStates, setTrackStates] = useState<Record<TrackType, {
    state: TrackState;
    isMuted: boolean;
    eventCount: number;
    canUndo: boolean;
    canRedo: boolean;
  }>>({
    KICK: { state: 'EMPTY', isMuted: false, eventCount: 0, canUndo: false, canRedo: false },
    BASS: { state: 'EMPTY', isMuted: false, eventCount: 0, canUndo: false, canRedo: false },
    LEAD: { state: 'EMPTY', isMuted: false, eventCount: 0, canUndo: false, canRedo: false },
    FX: { state: 'EMPTY', isMuted: false, eventCount: 0, canUndo: false, canRedo: false },
  });

  // ─── AI STATE (ConnectEdu-6 패턴 계승) ──────────────────────
  const [apiKey, setApiKey] = useState('');
  const [showAISettings, setShowAISettings] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [coachMessage, setCoachMessage] = useState<CoachMessage | null>(null);
  const [analysisResult, setAnalysisResult] = useState<LoopAnalysis | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tracksRef = useRef<Record<TrackType, TrackManager | null>>({ KICK: null, BASS: null, LEAD: null, FX: null });
  const analyzerRef = useRef<Tone.Analyser | null>(null);
  const ballsRef = useRef<Ball[]>([]);
  const barriersRef = useRef<PhysicsBarrier[]>([]);
  const requestRef = useRef<number>(0);
  const canvasSizeRef = useRef({ w: 800, h: 450 });

  // ── syncTrackState: ref→state 동기화 (RC-505 패턴) ──
  const syncTrackState = useCallback(() => {
    setTrackStates(() => {
      const next = {} as typeof trackStates;
      TRACK_TYPES.forEach(t => {
        const mgr = tracksRef.current[t];
        next[t] = {
          state: mgr?.state ?? 'EMPTY',
          isMuted: mgr?.isMuted ?? false,
          eventCount: mgr?.events.length ?? 0,
          canUndo: (mgr as any)?.undoStack?.length > 0,
          canRedo: (mgr as any)?.redoStack?.length > 0,
        };
      });
      return next;
    });
  }, []);

  // ── Init Audio ──
  const initAudio = useCallback(async () => {
    await Tone.start();
    Tone.Transport.bpm.value = bpm;
    TRACK_TYPES.forEach((t) => { tracksRef.current[t] = new TrackManager(t); });
    analyzerRef.current = new Tone.Analyser('waveform', 256);
    Tone.getDestination().connect(analyzerRef.current);
    setHasStarted(true);
    Tone.Transport.start();
  }, [bpm]);

  useEffect(() => { if (hasStarted) Tone.Transport.bpm.value = bpm; }, [bpm, hasStarted]);
  useEffect(() => { TRACK_TYPES.forEach(t => { const mgr = tracksRef.current[t]; if (mgr) mgr.loopBars = loopBars; }); }, [loopBars]);

  // ── Add Barrier ──
  const addBarrier = useCallback((x: number, y: number) => {
    const newBarrier: PhysicsBarrier = {
      id: Math.random().toString(36).substr(2, 9),
      type: selectedShape, x: x - 40, y: y - 10, w: 80, h: 20, texture: selectedTexture,
    };
    barriersRef.current = [...barriersRef.current, newBarrier];
    syncTrackState();
  }, [selectedShape, selectedTexture, syncTrackState]);

  // ── Smart Fill: auto-place barriers ──
  const smartFill = useCallback(() => {
    const W = canvasSizeRef.current.w;
    const H = canvasSizeRef.current.h;
    const textures: TextureKey[] = ['metal', 'glass', 'wood', 'rubber', 'ice'];
    const shapes: ShapeType[] = ['Platform', 'RampL', 'RampR', 'Bowl', 'Diamond'];
    const newBarriers: PhysicsBarrier[] = [];
    const rows = 4;
    const cols = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (W / (cols + 1)) * (c + 1) - 40 + (r % 2 === 0 ? 0 : W / (cols + 1) / 2);
        const y = (H / (rows + 1)) * (r + 1) - 10;
        newBarriers.push({
          id: Math.random().toString(36).substr(2, 9),
          type: shapes[(r + c) % shapes.length],
          x, y, w: 80, h: 20,
          texture: textures[(r * cols + c) % textures.length],
        });
      }
    }
    barriersRef.current = [...barriersRef.current, ...newBarriers];
    syncTrackState();
    if (guideStep === 2) setGuideStep(3);
  }, [guideStep, syncTrackState]);

  // ── AUTO-MATCH RHYTHM: 음악 이론 기반 자동 리듬 생성 ──────────
  const autoMatchRhythm = useCallback(() => {
    const scale = SCALES[currentScale];
    const beatDur = 60 / bpm;
    const beatsPerLoop = loopBars * 4; // e.g., 16 beats for 4 bars

    // KICK — 펀더멘탈 리듬 뼈대
    const kickMgr = tracksRef.current.KICK;
    if (kickMgr && !kickMgr.part) {
      kickMgr.events = [];
      // 4-on-floor base + ghost kick accents
      const kickPattern = bpm >= 140
        ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].filter(b => b % 4 === 0 || b % 4 === 3) // Trap-style
        : bpm >= 120
          ? [0, 2, 4, 6, 8, 10, 12, 14] // 4-on-floor
          : [0, 3, 4, 7, 8, 11, 12, 15]; // Breakbeat swing
      kickPattern.forEach(beat => {
        const isStrong = beat % 4 === 0;
        kickMgr.events.push({
          time: beat * beatDur,
          note: scale[0], // root note
          velocity: isStrong ? 0.85 + Math.random() * 0.15 : 0.4 + Math.random() * 0.2,
          texture: 'wood' as TextureKey, // warm percussive
        });
      });
      kickMgr.commitLoop(true, bpm);
    }

    // BASS — 코드톤 기반 저음 라인
    const bassMgr = tracksRef.current.BASS;
    if (bassMgr && !bassMgr.part) {
      bassMgr.events = [];
      // Bass: root on beats 1 & 3, 5th on beat 2, approach note before beat 4
      const bassNotes = [
        { beat: 0, noteIdx: 0, vel: 0.9 },     // root
        { beat: 2, noteIdx: 0, vel: 0.7 },     // root octave
        { beat: 4, noteIdx: 4, vel: 0.8 },     // 5th
        { beat: 6, noteIdx: 3, vel: 0.6 },     // 4th
        { beat: 8, noteIdx: 0, vel: 0.85 },    // root
        { beat: 10, noteIdx: 2, vel: 0.65 },   // 3rd (m3 or M3 depending on scale)
        { beat: 12, noteIdx: 4, vel: 0.8 },    // 5th
        { beat: 14, noteIdx: 6, vel: 0.55 },   // 7th approach
      ];
      bassNotes.filter(n => n.beat < beatsPerLoop).forEach(({ beat, noteIdx, vel }) => {
        const safeIdx = Math.min(noteIdx, scale.length - 1);
        bassMgr.events.push({
          time: beat * beatDur,
          note: scale[safeIdx],
          velocity: vel + (Math.random() - 0.5) * 0.1,
          texture: 'rubber' as TextureKey, // deep warm bass
        });
      });
      bassMgr.commitLoop(true, bpm);
    }

    // LEAD — 스케일 기반 멜로디 프레이즈
    const leadMgr = tracksRef.current.LEAD;
    if (leadMgr && !leadMgr.part) {
      leadMgr.events = [];
      // Generate a melody using scale degrees with rhythmic interest
      const melodyPattern = bpm >= 130
        ? [0, 1, 2, 4, 6, 7, 8, 10, 12, 14, 15] // fast = more notes
        : [0, 2, 4, 6, 8, 10, 12, 14];             // moderate tempo
      // Create ascending/descending melodic contour
      const contour = [4, 5, 6, 7, 6, 5, 4, 3, 5, 7, 8, 6, 5, 4, 3, 2];
      melodyPattern.filter(b => b < beatsPerLoop).forEach((beat, i) => {
        const noteIdx = contour[i % contour.length] % scale.length;
        const isAccent = i % 4 === 0;
        leadMgr.events.push({
          time: beat * beatDur,
          note: scale[noteIdx],
          velocity: isAccent ? 0.75 + Math.random() * 0.2 : 0.45 + Math.random() * 0.25,
          texture: 'glass' as TextureKey, // crystal clear melody
        });
      });
      leadMgr.commitLoop(true, bpm);
    }

    // FX — 스파스 악센트와 고스트 노트
    const fxMgr = tracksRef.current.FX;
    if (fxMgr && !fxMgr.part) {
      fxMgr.events = [];
      // Sparse rhythmic accents — hi-hat feel with fills
      const fxBeats = bpm >= 140
        ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 8.5, 9, 9.5, 10, 11, 12, 13, 14, 15]
        : [1, 3, 5, 7, 9, 11, 13, 15]; // off-beat accents
      fxBeats.filter(b => b < beatsPerLoop).forEach((beat) => {
        const noteIdx = Math.floor(Math.random() * scale.length);
        fxMgr.events.push({
          time: beat * beatDur,
          note: scale[noteIdx],
          velocity: 0.2 + Math.random() * 0.35, // subtle
          texture: 'ice' as TextureKey, // shimmer FX
        });
      });
      fxMgr.commitLoop(true, bpm);
    }

    // Auto-place barriers to match the music
    if (barriersRef.current.length === 0) {
      smartFill();
    }

    syncTrackState();
  }, [currentScale, bpm, loopBars, smartFill]);

  // ── Auto-Rhythm: drop balls in musical pattern ──
  const autoRhythm = useCallback((patternKey: string = 'fourOnFloor') => {
    const pattern = RHYTHM_PATTERNS[patternKey];
    if (!pattern) return;
    const W = canvasSizeRef.current.w;
    const scale = SCALES[currentScale];
    pattern.beats.forEach((beat, idx) => {
      setTimeout(() => {
        const xPos = ((idx / pattern.beats.length) * 0.8 + 0.1) * W;
        ballsRef.current.push({
          x: xPos, y: 20 + Math.random() * 30,
          vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2,
          radius: 8 + Math.random() * 3, color: TRACK_COLORS[activeTrack],
          track: activeTrack, trail: [], age: 0,
        });
        setBallCount(ballsRef.current.length);
        // If recording, also create a quantized event
        const mgr = tracksRef.current[activeTrack];
        if (mgr?.isRecording) {
          const noteIdx = Math.floor((xPos / W) * (scale.length - 1));
          const note = scale[Math.max(0, Math.min(noteIdx, scale.length - 1))];
          const vel = 0.5 + Math.random() * 0.5;
          const beatDur = 60 / bpm;
          mgr.events.push({ time: beat * beatDur, note, velocity: vel, texture: 'metal' });
          mgr.voices.metal.synth.triggerAttackRelease(note, '8n', undefined, vel);
        }
      }, beat * (60 / bpm) * 1000);
    });
    if (guideStep === 4) setGuideStep(5);
  }, [currentScale, activeTrack, bpm, guideStep]);

  // ── One-Click Remix ──
  const oneClickRemix = useCallback(() => {
    barriersRef.current = [];
    ballsRef.current = [];
    setBallCount(0);
    TRACK_TYPES.forEach(t => tracksRef.current[t]?.clear());
    syncTrackState();
    // Auto-fill barriers
    smartFill();
    // Start recording on all tracks with different rhythms
    const patterns = Object.keys(RHYTHM_PATTERNS);
    TRACK_TYPES.forEach((t, i) => {
      const mgr = tracksRef.current[t];
      if (!mgr) return;
      mgr.start();
      setTimeout(() => {
        setActiveTrack(t);
        autoRhythm(patterns[i % patterns.length]);
        setTimeout(() => {
          mgr.commitLoop(true, bpm);
          syncTrackState();
        }, 3000);
      }, i * 3500);
    });
  }, [smartFill, autoRhythm, bpm]);

  // ── Export Mix as WAV ──
  const exportMix = useCallback(async () => {
    setIsExporting(true);
    try {
      const recorder = new Tone.Recorder();
      Tone.getDestination().connect(recorder);
      recorder.start();
      // Record for one full loop duration
      const beatDur = 60 / bpm;
      const loopDuration = loopBars * 4 * beatDur;
      await new Promise(resolve => setTimeout(resolve, loopDuration * 1000 + 500));
      const blob = await recorder.stop();
      Tone.getDestination().disconnect(recorder);
      recorder.dispose();
      // Download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gravity-loop-${bpm}bpm-${currentScale.replace(/\s+/g, '-')}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    }
    setIsExporting(false);
  }, [bpm, loopBars, currentScale]);

  // ── Canvas Resize ──
  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(dpr, dpr);
      canvasSizeRef.current = { w: rect.width, h: rect.height };
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [hasStarted]);

  // ── Physics Loop ──
  useEffect(() => {
    if (!hasStarted) return;
    const loop = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const W = canvasSizeRef.current.w;
      const H = canvasSizeRef.current.h;
      const barriers = barriersRef.current;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const dpr = window.devicePixelRatio || 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(dpr, dpr);
      ctx.restore();

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#09090b');
      bg.addColorStop(1, '#0c0c0f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255,255,255,0.02)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      barriers.forEach(b => {
        const tex = TEXTURES[b.texture];
        ctx.globalAlpha = isEditMode ? 0.85 : 1;
        ctx.shadowBlur = 8;
        ctx.shadowColor = tex.color;
        ctx.fillStyle = tex.color;
        ctx.beginPath();
        switch (b.type) {
          case 'Platform': ctx.rect(b.x, b.y, b.w, b.h); break;
          case 'Circle': ctx.arc(b.x + b.w/2, b.y + b.h/2, b.w/2, 0, Math.PI * 2); break;
          case 'Triangle': ctx.moveTo(b.x, b.y + b.h); ctx.lineTo(b.x + b.w/2, b.y); ctx.lineTo(b.x + b.w, b.y + b.h); break;
          case 'RampL': ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); break;
          case 'RampR': ctx.moveTo(b.x + b.w, b.y); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); break;
          case 'Bowl': ctx.arc(b.x + b.w/2, b.y, b.w/2, 0, Math.PI); break;
          case 'Diamond': ctx.moveTo(b.x + b.w/2, b.y); ctx.lineTo(b.x + b.w, b.y + b.h/2); ctx.lineTo(b.x + b.w/2, b.y + b.h); ctx.lineTo(b.x, b.y + b.h/2); break;
          case 'Funnel': ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.w*0.4, b.y + b.h); ctx.lineTo(b.x + b.w*0.6, b.y + b.h); ctx.lineTo(b.x + b.w, b.y); break;
        }
        ctx.fill();
        if (isEditMode) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke(); }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      });

      const scale = SCALES[currentScale];
      const toRemove: number[] = [];

      ballsRef.current.forEach((ball, idx) => {
        ball.vy += gravity;
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.age++;
        ball.trail.push({ x: ball.x, y: ball.y, alpha: 1 });
        if (ball.trail.length > 12) ball.trail.shift();
        ball.trail.forEach(t => t.alpha *= 0.85);

        if (ball.x - ball.radius < 0) { ball.x = ball.radius; ball.vx = Math.abs(ball.vx) * 0.9; }
        if (ball.x + ball.radius > W) { ball.x = W - ball.radius; ball.vx = -Math.abs(ball.vx) * 0.9; }
        if (ball.y + ball.radius > H) {
          ball.vy *= -0.65; ball.y = H - ball.radius; ball.vx *= 0.98;
          const force = Math.abs(ball.vy) / 12;
          if (force > 0.05) tracksRef.current[ball.track]?.record(ball.x / W, force, 'metal', scale);
          if (Math.abs(ball.vy) < 0.3 && Math.abs(ball.vx) < 0.3) toRemove.push(idx);
        }

        barriers.forEach(b => {
          if (b.type === 'Circle') {
            const cx = b.x + b.w/2, cy = b.y + b.h/2;
            const dx = ball.x - cx, dy = ball.y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const minDist = ball.radius + b.w/2;
            if (dist < minDist && dist > 0) {
              const nx = dx / dist, ny = dy / dist;
              const dot = ball.vx * nx + ball.vy * ny;
              const rest = TEXTURES[b.texture].restitution;
              ball.vx = (ball.vx - 2 * dot * nx) * rest; ball.vy = (ball.vy - 2 * dot * ny) * rest;
              ball.x = cx + nx * minDist; ball.y = cy + ny * minDist;
              const force = Math.abs(dot) / 10;
              if (force > 0.03) tracksRef.current[ball.track]?.record(ball.x / W, Math.min(force, 1), b.texture, scale);
            }
          } else {
            if (ball.x + ball.radius > b.x && ball.x - ball.radius < b.x + b.w && ball.y + ball.radius > b.y && ball.y - ball.radius < b.y + b.h) {
              const tex = TEXTURES[b.texture];
              const ob = (ball.y + ball.radius) - b.y, ot = (b.y + b.h) - (ball.y - ball.radius);
              const ol = (ball.x + ball.radius) - b.x, or2 = (b.x + b.w) - (ball.x - ball.radius);
              const m = Math.min(ob, ot, ol, or2);
              if (m === ob) { ball.vy = -Math.abs(ball.vy) * tex.restitution; ball.y = b.y - ball.radius; }
              else if (m === ot) { ball.vy = Math.abs(ball.vy) * tex.restitution; ball.y = b.y + b.h + ball.radius; }
              else if (m === ol) { ball.vx = -Math.abs(ball.vx) * tex.restitution; ball.x = b.x - ball.radius; }
              else { ball.vx = Math.abs(ball.vx) * tex.restitution; ball.x = b.x + b.w + ball.radius; }
              const force = Math.abs(ball.vy) / 12;
              if (force > 0.03) tracksRef.current[ball.track]?.record(ball.x / W, Math.min(force, 1), b.texture, scale);
            }
          }
        });

        ball.trail.forEach((t) => {
          if (t.alpha < 0.05) return;
          ctx.beginPath(); ctx.arc(t.x, t.y, ball.radius * 0.5 * t.alpha, 0, Math.PI * 2);
          ctx.fillStyle = ball.color; ctx.globalAlpha = t.alpha * 0.3; ctx.fill();
        });
        ctx.globalAlpha = 1;
        const grad = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 0, ball.x, ball.y, ball.radius);
        grad.addColorStop(0, '#fff'); grad.addColorStop(0.4, ball.color); grad.addColorStop(1, 'rgba(0,0,0,0.3)');
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = grad; ctx.fill();
        ctx.shadowBlur = 15; ctx.shadowColor = ball.color;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'transparent'; ctx.fill(); ctx.shadowBlur = 0;
      });

      if (toRemove.length > 0) ballsRef.current = ballsRef.current.filter((_, i) => !toRemove.includes(i));

      if (analyzerRef.current) {
        const values = analyzerRef.current.getValue() as Float32Array;
        ctx.beginPath(); ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < values.length; i++) {
          const x = (i / values.length) * W;
          const y = ((values[i] as number) + 1) / 2 * 50 + (H - 60);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      const transportPos = Tone.Transport.seconds % 4;
      const xPos = (transportPos / 4) * W;
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xPos, 0); ctx.lineTo(xPos, H); ctx.stroke();

      requestRef.current = requestAnimationFrame(loop);
    };
    requestRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(requestRef.current);
  }, [hasStarted, gravity, currentScale, isEditMode]);

  // ── Drop Ball / Add Barrier ──
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (isEditMode) {
      addBarrier(x, y);
    } else {
      ballsRef.current.push({
        x, y, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 2,
        radius: 7 + Math.random() * 4, color: TRACK_COLORS[activeTrack], track: activeTrack, trail: [], age: 0,
      });
      setBallCount(ballsRef.current.length);
      if (guideStep === 4) setGuideStep(5);
    }
  }, [isEditMode, activeTrack, addBarrier, guideStep]);

  const clearAllBalls = useCallback(() => { ballsRef.current = []; setBallCount(0); }, []);
  const clearAllBarriers = useCallback(() => { barriersRef.current = []; syncTrackState(); }, [syncTrackState]);

  // ─── AI HANDLER FUNCTIONS (ConnectEdu-6 패턴 계승) ──────────────

  const applyMusicSetup = useCallback((setup: MusicSetup) => {
    setBpm(setup.bpm);
    setCurrentScale(setup.scale);
    setLoopBars(setup.loopBars);
    barriersRef.current = [];
    const canvas = canvasRef.current;
    if (canvas) {
      setup.barriers.forEach((b, i) => {
        barriersRef.current.push({
          id: `ai-${Date.now()}-${i}`,
          type: b.shape as ShapeType,
          x: b.x * canvas.width,
          y: b.y * canvas.height,
          w: 80 + Math.random() * 40,
          h: 20 + Math.random() * 15,
          texture: b.texture as TextureKey,
        });
      });
    }
    if (setup.rhythm) {
      Object.entries(setup.rhythm).forEach(([track, pattern]) => {
        if (pattern && RHYTHM_PATTERNS[pattern]) {
          setActiveTrack(track as TrackType);
          setTimeout(() => autoRhythm(pattern), 100);
        }
      });
    }
    if (setup.advice) {
      setCoachMessage({ message: setup.advice, action: 'none' });
    }
    syncTrackState();
  }, [autoRhythm]);

  const handlePromptToMusic = useCallback(async () => {
    const key = getApiKey(apiKey);
    if (!key) { setAiError('API 키가 필요합니다. AI 설정에서 입력해주세요.'); setShowAISettings(true); return; }
    if (!aiPrompt.trim()) return;
    setAiLoading(true); setAiError('');
    const result = await promptToMusic(key, aiPrompt);
    if (result.success) { applyMusicSetup(result.data); setAiPrompt(''); }
    else { setAiError(result.error); }
    setAiLoading(false);
  }, [apiKey, aiPrompt, applyMusicSetup]);

  const handleGenrePreset = useCallback(async (genreId: string) => {
    const key = getApiKey(apiKey);
    if (!key) { setAiError('API 키가 필요합니다. AI 설정에서 입력해주세요.'); setShowAISettings(true); return; }
    setAiLoading(true); setAiError('');
    const result = await generateGenrePreset(key, genreId);
    if (result.success) { applyMusicSetup(result.data); }
    else { setAiError(result.error); }
    setAiLoading(false);
  }, [apiKey, applyMusicSetup]);

  const handleAnalyze = useCallback(async () => {
    const key = getApiKey(apiKey);
    if (!key) { setAiError('API 키가 필요합니다.'); setShowAISettings(true); return; }
    setAiLoading(true); setAiError('');
    const tracks = TRACK_TYPES.map(t => ({
      track: t,
      events: tracksRef.current[t]?.events ?? [],
      isLooping: !!tracksRef.current[t]?.part,
    }));
    const result = await analyzeLoops(key, tracks, bpm, currentScale);
    if (result.success) { setAnalysisResult(result.data); setShowAnalysis(true); }
    else { setAiError(result.error); }
    setAiLoading(false);
  }, [apiKey, bpm, currentScale]);

  const requestCoachAdvice = useCallback(async () => {
    const key = getApiKey(apiKey);
    if (!key) return;
    const trackStatus: Record<string, { events: number; isRecording: boolean; hasLoop: boolean; isMuted: boolean }> = {};
    TRACK_TYPES.forEach(t => {
      const tm = tracksRef.current[t];
      trackStatus[t] = { events: tm?.events.length ?? 0, isRecording: tm?.isRecording ?? false, hasLoop: !!tm?.part, isMuted: tm?.isMuted ?? false };
    });
    const textures = barriersRef.current.map(b => b.texture);
    const msg = await getCoachAdvice(key, {
      bpm, scale: currentScale, loopBars, activeTrack,
      trackStatus, barrierCount: barriersRef.current.length,
      textures: [...new Set(textures)],
    });
    if (msg) setCoachMessage(msg);
  }, [apiKey, bpm, currentScale, loopBars, activeTrack]);

  useEffect(() => {
    const key = getApiKey(apiKey);
    if (!key) return;
    const timer = setTimeout(() => requestCoachAdvice(), 2000);
    return () => clearTimeout(timer);
  }, [activeTrack, requestCoachAdvice, apiKey]);

  const hasAnyLoop = TRACK_TYPES.some(t => ['PLAYING', 'OVERDUBBING', 'STOPPED'].includes(trackStates[t].state));

  // ─── KEYBOARD SHORTCUTS (RC-505 키보드 제스처 맵) ───────────────
  const keyboardHandlers = useMemo(() => ({
    onTrackSelect: (track: TrackType) => setActiveTrack(track),
    onPedalTap: () => { const mgr = tracksRef.current[activeTrack]; if (mgr) { mgr.pedalTap(bpm); syncTrackState(); } },
    onStop: () => { const mgr = tracksRef.current[activeTrack]; if (mgr) { mgr.stop(); syncTrackState(); } },
    onMuteToggle: () => { const mgr = tracksRef.current[activeTrack]; if (mgr) { mgr.toggleMute(); syncTrackState(); } },
    onUndo: () => { const mgr = tracksRef.current[activeTrack]; if (mgr) { mgr.undo(bpm); syncTrackState(); } },
    onRedo: () => { const mgr = tracksRef.current[activeTrack]; if (mgr) { mgr.redo(bpm); syncTrackState(); } },
    onClear: () => { const mgr = tracksRef.current[activeTrack]; if (mgr) { mgr.clear(); syncTrackState(); } },
    onBpmChange: (delta: number) => setBpm(prev => Math.max(40, Math.min(300, prev + delta))),
  }), [activeTrack, bpm, syncTrackState]);
  useKeyboardShortcuts(keyboardHandlers, hasStarted);

  // ─── RENDER ───────────────────────────────────────────────────

  if (!hasStarted) {
    return (
      <>
      <div className="flex flex-col items-center justify-center min-h-screen bg-black select-none overflow-hidden relative">
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-1/3 left-1/3 w-80 h-80 bg-red-600 rounded-full blur-[200px] opacity-10" />
          <div className="absolute bottom-1/3 right-1/3 w-72 h-72 bg-amber-600 rounded-full blur-[180px] opacity-8" />
        </div>
        <div className="flex flex-col items-center gap-8 relative z-10 animate-fade-in">
          <div className="chassis-panel px-16 py-10 flex flex-col items-center gap-6">
            <div className="text-xs tracking-[0.5em] text-zinc-600 font-bold uppercase">RC-Gravity MKII</div>
            <div className="red-stripe w-80" />
            <h1 className="text-5xl font-black tracking-tight text-white text-center">
              GRAVITY <span className="text-red-500">LOOP STATION</span>
            </h1>
            <p className="text-zinc-500 text-sm tracking-[0.2em] uppercase" style={{ fontFamily: 'var(--font-lcd)' }}>
              Physics-Driven Music Producer
            </p>
            <div className="flex gap-8 text-xs text-zinc-600 font-bold uppercase tracking-wider">
              {['4 Tracks', '5 Textures', 'Export WAV', 'Smart Fill'].map(f => (
                <div key={f} className="flex items-center gap-2"><div className="led bg-green-500 led-on" /> {f}</div>
              ))}
            </div>
            <button onClick={initAudio} className="pedal-btn mt-6" style={{ width: 140, height: 140 }}>
              <div className="pedal-ring pedal-ring-play" />
              <div className="flex flex-col items-center gap-2">
                <Play size={36} className="text-green-400" />
                <span className="text-xs font-bold text-zinc-400 tracking-widest">START</span>
              </div>
            </button>
            <p className="text-xs text-zinc-600 mt-2">초보자도 전문가처럼 • 가이드 워크플로우 내장</p>
            <button onClick={() => setShowTutorial(true)} className="mt-3 px-5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm text-blue-300 font-bold transition-colors border border-zinc-700">
              📖 튜토리얼 보기
            </button>
          </div>
        </div>
      </div>
      <TutorialOverlay isVisible={showTutorial} onClose={() => setShowTutorial(false)} currentStep={tutorialStep} onStepChange={setTutorialStep} />
      </>
    );
  }

  return (
    <div className="flex flex-col w-full h-screen bg-[#0a0a0c] select-none overflow-hidden">
      {/* ═══ TOP PANEL ═══ */}
      <div className="chassis shrink-0">
        <div className="red-stripe" />
        <div className="flex items-stretch px-6 py-4 gap-6">
          {/* Left: BPM + Gravity */}
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-center gap-2">
              <label className="text-xs font-bold text-zinc-600 uppercase tracking-widest">BPM</label>
              <div className="knob" />
              <input type="range" min={60} max={200} step={1} value={bpm} onChange={e => setBpm(+e.target.value)} className="h-slider w-24" />
              <span className="text-sm font-bold text-zinc-300" style={{ fontFamily: 'var(--font-lcd)' }}>{bpm}</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <label className="text-xs font-bold text-zinc-600 uppercase tracking-widest">Gravity</label>
              <div className="knob" />
              <input type="range" min={0.05} max={0.8} step={0.01} value={gravity} onChange={e => setGravity(+e.target.value)} className="h-slider w-24" />
              <span className="text-sm font-bold text-zinc-300" style={{ fontFamily: 'var(--font-lcd)' }}>{gravity.toFixed(2)}</span>
            </div>
          </div>

          {/* Center: LCD */}
          <div className="flex-1 flex items-center justify-center">
            <div className="lcd-display px-10 py-4 w-full max-w-xl flex flex-col items-center gap-2">
              <div className="flex w-full justify-between text-xs opacity-60"><span>MEMORY</span><span>REC/PLAY</span></div>
              <div className="text-3xl font-bold tracking-wider">{bpm} BPM — {currentScale}</div>
              <div className="flex gap-8 text-xs mt-1">
                {TRACK_TYPES.map(t => {
                  const { state: ts, isMuted } = trackStates[t];
                  const stateColor = ts === 'RECORDING' ? 'text-red-400 animate-lcd-blink'
                    : ts === 'OVERDUBBING' ? 'text-yellow-400 animate-pulse'
                    : ts === 'PLAYING' ? 'text-green-400'
                    : ts === 'STOPPED' ? 'text-zinc-500'
                    : isMuted ? 'text-zinc-600 line-through' : 'opacity-30';
                  const stateLabel = ts === 'RECORDING' ? '●REC'
                    : ts === 'OVERDUBBING' ? '◉DUB'
                    : ts === 'PLAYING' ? '▶PLAY'
                    : ts === 'STOPPED' ? '■STOP'
                    : isMuted ? 'MUTE' : '—';
                  return (
                    <span key={t} className={`font-bold ${stateColor}`}>
                      {t} {stateLabel}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Scale, Loop, Edit */}
          <div className="flex items-center gap-5">
            <div className="flex flex-col items-center gap-2">
              <label className="text-xs font-bold text-zinc-600 uppercase tracking-widest">Scale</label>
              <select value={currentScale} onChange={e => setCurrentScale(e.target.value)} className="hw-select">{Object.keys(SCALES).map(s => <option key={s} value={s}>{s}</option>)}</select>
            </div>
            <div className="flex flex-col items-center gap-2">
              <label className="text-xs font-bold text-zinc-600 uppercase tracking-widest">Loop Bars</label>
              <div className="flex gap-1.5">{[1, 2, 4, 8].map(bars => (
                <button key={bars} onClick={() => setLoopBars(bars)} className={`min-w-[44px] min-h-[44px] rounded-lg text-sm font-bold transition-all ${loopBars === bars ? 'bg-red-600 text-white shadow-[0_0_12px_rgba(220,38,38,0.4)]' : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700'}`}>{bars}</button>
              ))}</div>
            </div>
            <div className="flex flex-col gap-2">
              <button onClick={() => setIsEditMode(!isEditMode)} className={`min-h-[44px] px-5 rounded-lg text-sm font-bold uppercase tracking-wider border transition-all ${isEditMode ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.3)]' : 'bg-zinc-800 border-zinc-700 text-zinc-500 hover:border-zinc-600'}`}>
                {isEditMode ? '● EDIT' : 'EDIT'}
              </button>
              <div className="flex gap-1.5">
                <button onClick={clearAllBalls} className="min-h-[36px] px-3 bg-zinc-800 hover:bg-red-900/50 rounded text-xs font-bold text-zinc-600 hover:text-red-400 transition-all">CLR</button>
                <button onClick={clearAllBarriers} className="min-h-[36px] px-3 bg-zinc-800 hover:bg-amber-900/50 rounded text-xs font-bold text-zinc-600 hover:text-amber-400 transition-all">RST</button>
              </div>
            </div>
          </div>
        </div>
        <div className="red-stripe" />
      </div>

      {/* ═══ AFFORDANCE ACTION BAR (Smart Producer Tools) ═══ */}
      <div className="shrink-0 bg-zinc-950/80 border-b border-zinc-800/50 px-6 py-3 flex flex-col gap-3">
        {/* Row 1: Original tools */}
        <div className="flex items-center gap-3 overflow-x-auto">
          <button onClick={smartFill} className="action-btn bg-gradient-to-r from-violet-600 to-purple-600 text-white border-violet-500/30 hover:from-violet-500 hover:to-purple-500">
            <Sparkles size={20} /> Smart Fill
          </button>
          <button onClick={autoMatchRhythm} className="action-btn bg-gradient-to-r from-green-600 to-teal-600 text-white border-green-500/30 hover:from-green-500 hover:to-teal-500 shadow-[0_0_16px_rgba(16,185,129,0.3)]">
            <Music size={20} /> 🎵 Auto Match
          </button>
          <div className="flex gap-2">
            {Object.entries(RHYTHM_PATTERNS).map(([key, p]) => (
              <button key={key} onClick={() => autoRhythm(key)} className="action-btn bg-gradient-to-r from-orange-600 to-amber-600 text-white border-orange-500/30 hover:from-orange-500 hover:to-amber-500">
                <Drum size={18} /> {p.emoji} {p.name}
              </button>
            ))}
          </div>
          <button onClick={oneClickRemix} className="action-btn bg-gradient-to-r from-pink-600 to-rose-600 text-white border-pink-500/30 hover:from-pink-500 hover:to-rose-500">
            <Shuffle size={20} /> Remix
          </button>
          <button onClick={exportMix} disabled={isExporting || !hasAnyLoop} className={`action-btn ${hasAnyLoop ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white border-cyan-500/30 hover:from-cyan-500 hover:to-blue-500' : 'bg-zinc-800 text-zinc-600 border-zinc-700 cursor-not-allowed'}`}>
            <Download size={20} /> {isExporting ? 'Exporting…' : 'Export WAV'}
          </button>
          <button onClick={handleAnalyze} disabled={aiLoading || !hasAnyLoop} className={`action-btn ${hasAnyLoop ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-500/30' : 'bg-zinc-800 text-zinc-600 border-zinc-700 cursor-not-allowed'}`}>
            <BarChart3 size={20} /> Analyze
          </button>
          <button onClick={() => { setTutorialStep(0); setShowTutorial(true); }} className="action-btn bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-indigo-500/30 hover:from-indigo-500 hover:to-blue-500">
            📖 Tutorial
          </button>
          <div className="w-px h-8 bg-zinc-700/50 mx-1" />
          <button onClick={() => setShowAISettings(!showAISettings)} className={`action-btn ${getApiKey(apiKey) ? 'bg-gradient-to-r from-green-700 to-emerald-700 text-white border-green-500/30' : 'bg-zinc-800 text-amber-400 border-amber-500/30 animate-pulse'}`}>
            <Settings size={18} /> {getApiKey(apiKey) ? 'AI ✓' : 'API Key'}
          </button>
        </div>

        {/* Row 2: AI Prompt Bar + Genre */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 flex-1 bg-zinc-900/80 border border-zinc-700/50 rounded-xl px-4 py-2">
            <Wand2 size={18} className="text-violet-400 shrink-0" />
            <input
              type="text"
              value={aiPrompt}
              onChange={e => setAiPrompt(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && aiPrompt.trim()) handlePromptToMusic(); }}
              placeholder="AI에게 요청: '로파이 힙합 만들어줘', '몽환적인 앰비언트', 'trap beat with heavy bass'..."
              className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
              disabled={aiLoading}
            />
            <button onClick={handlePromptToMusic} disabled={aiLoading || !aiPrompt.trim()} className={`min-h-[40px] px-4 rounded-lg text-sm font-bold transition-all ${aiLoading ? 'bg-zinc-700 text-zinc-400' : 'bg-violet-600 hover:bg-violet-500 text-white'}`}>
              {aiLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
          <select
            onChange={e => { if (e.target.value) handleGenrePreset(e.target.value); e.target.value = ''; }}
            disabled={aiLoading}
            className="hw-select min-w-[160px] text-sm"
            defaultValue=""
          >
            <option value="" disabled>🎭 Genre AI</option>
            {GENRES.map(g => <option key={g.id} value={g.id}>{g.emoji} {g.name}</option>)}
          </select>
        </div>

        {/* AI Settings Panel */}
        {showAISettings && (
          <div className="flex items-center gap-3 bg-zinc-900/60 border border-zinc-700/30 rounded-xl px-4 py-3">
            <Bot size={18} className="text-zinc-400" />
            <label className="text-xs text-zinc-500 shrink-0">Gemini API Key:</label>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="AIzaSy... (.env의 VITE_GEMINI_API_KEY 또는 여기 입력)"
              className="flex-1 px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-600 text-zinc-200 text-xs focus:border-violet-500 focus:outline-none transition"
            />
            <button onClick={() => setShowAISettings(false)} className="text-zinc-500 hover:text-zinc-300"><X size={16} /></button>
          </div>
        )}

        {/* AI Error/Status */}
        {aiError && (
          <div className="text-xs text-red-400 bg-red-900/20 px-4 py-2 rounded-lg">⚠️ {aiError}</div>
        )}
      </div>

      {/* ═══ CENTER — Canvas ═══ */}
      <div className="flex-1 relative bg-[#08080a] cursor-crosshair overflow-hidden" style={{ minHeight: 200 }}>
        <canvas ref={canvasRef} onMouseDown={handleCanvasClick} className="w-full h-full" />
        <div className="absolute top-4 left-5 pointer-events-none">
          <span className="text-xs font-bold text-zinc-600 uppercase tracking-widest" style={{ fontFamily: 'var(--font-lcd)' }}>
            {isEditMode ? '⬡ CLICK TO PLACE BARRIERS' : `● CLICK TO DROP BALLS — ${ballCount} active`}
          </span>
        </div>
        <div className="absolute bottom-4 left-5 flex items-center gap-2 pointer-events-none">
          <div className="w-3 h-3 rounded-full animate-pulse" style={{ backgroundColor: TRACK_COLORS[activeTrack], boxShadow: `0 0 8px ${TRACK_GLOW[activeTrack]}` }} />
          <span className="text-sm font-bold" style={{ color: TRACK_COLORS[activeTrack], fontFamily: 'var(--font-lcd)' }}>{activeTrack}</span>
        </div>
        {/* AI Coach Message */}
        {coachMessage && (
          <div className="absolute bottom-4 right-5 max-w-xs bg-zinc-900/90 border border-violet-500/30 rounded-xl px-4 py-3 shadow-lg pointer-events-auto">
            <div className="flex items-start gap-2">
              <Bot size={16} className="text-violet-400 shrink-0 mt-0.5" />
              <p className="text-xs text-zinc-300 leading-relaxed">{coachMessage.message}</p>
            </div>
            <button onClick={() => setCoachMessage(null)} className="absolute top-1 right-2 text-zinc-600 hover:text-zinc-400"><X size={12} /></button>
          </div>
        )}
        {/* Analysis Panel */}
        {showAnalysis && analysisResult && (
          <div className="absolute top-4 right-5 w-72 bg-zinc-900/95 border border-emerald-500/30 rounded-xl p-4 shadow-lg pointer-events-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-emerald-400 flex items-center gap-2"><BarChart3 size={16} /> Loop Analysis</span>
              <button onClick={() => setShowAnalysis(false)} className="text-zinc-600 hover:text-zinc-400"><X size={14} /></button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2"><span className="w-16 text-zinc-500">리듬</span><span className="text-amber-400">{'★'.repeat(analysisResult.rhythmScore)}{'☆'.repeat(5 - analysisResult.rhythmScore)}</span><span className="text-zinc-400 flex-1 truncate">{analysisResult.rhythmFeedback}</span></div>
              <div className="flex items-center gap-2"><span className="w-16 text-zinc-500">다이나믹</span><span className="text-amber-400">{'★'.repeat(analysisResult.dynamicScore)}{'☆'.repeat(5 - analysisResult.dynamicScore)}</span><span className="text-zinc-400 flex-1 truncate">{analysisResult.dynamicFeedback}</span></div>
              <div className="flex items-center gap-2"><span className="w-16 text-zinc-500">화성</span><span className="text-amber-400">{'★'.repeat(analysisResult.harmonyScore)}{'☆'.repeat(5 - analysisResult.harmonyScore)}</span><span className="text-zinc-400 flex-1 truncate">{analysisResult.harmonyFeedback}</span></div>
              <div className="mt-2 pt-2 border-t border-zinc-700/50 text-zinc-300">{analysisResult.overallAdvice}</div>
            </div>
          </div>
        )}
        {isEditMode && (
          <div className="absolute top-4 right-5 flex flex-col gap-3 items-end">
            <div className="chassis-panel px-4 py-3 flex gap-3 items-center">
              <span className="text-xs font-bold text-zinc-600 uppercase">Shape:</span>
              <select value={selectedShape} onChange={e => setSelectedShape(e.target.value as ShapeType)} className="hw-select text-sm py-2">
                {(['Platform','Circle','Triangle','RampL','RampR','Bowl','Diamond','Funnel'] as ShapeType[]).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="chassis-panel px-4 py-3 flex gap-3 items-center">
              <span className="text-xs font-bold text-zinc-600 uppercase">Texture:</span>
              <div className="flex gap-2">
                {(Object.keys(TEXTURES) as TextureKey[]).map(t => (
                  <button key={t} onClick={() => setSelectedTexture(t)} className={`w-8 h-8 rounded-full border-2 transition-all ${selectedTexture === t ? 'border-white scale-125' : 'border-transparent opacity-50 hover:opacity-80'}`} style={{ backgroundColor: TEXTURES[t].color }} title={TEXTURES[t].name} />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step Guide overlay */}
        {showGuide && (
          <div className="absolute bottom-4 right-5 chassis-panel p-5 w-80 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-zinc-400 flex items-center gap-2"><Music size={16} className="text-blue-400" /> Producer Guide</span>
              <button onClick={() => setShowGuide(false)} className="text-zinc-600 hover:text-zinc-400"><X size={16} /></button>
            </div>
            <div className="space-y-2">
              {GUIDE_STEPS.map(step => (
                <div key={step.id} className={`flex items-center gap-3 py-1.5 ${step.id === guideStep ? 'text-white' : step.id < guideStep ? 'text-zinc-600' : 'text-zinc-700'}`}>
                  <div className={`step-badge ${step.id === guideStep ? 'step-badge-active animate-bounce-hint' : step.id < guideStep ? 'step-badge-done' : 'step-badge-pending'}`}>
                    {step.id < guideStep ? '✓' : step.emoji}
                  </div>
                  <div>
                    <div className="text-sm font-bold">{step.title}</div>
                    <div className="text-xs text-zinc-500">{step.desc}</div>
                  </div>
                  {step.id === guideStep && <ChevronRight size={16} className="text-blue-400 animate-bounce-hint ml-auto" />}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══ BOTTOM — Track Channels ═══ */}
      <div className="chassis shrink-0">
        <div className="red-stripe" />
        <div className="grid grid-cols-4 gap-0 divide-x divide-zinc-800/50">
          {TRACK_TYPES.map(t => {
            const isActive = activeTrack === t;
            const { state: ts, isMuted, eventCount, canUndo } = trackStates[t];
            const isRec = ts === 'RECORDING';
            const isOverdub = ts === 'OVERDUBBING';
            const isPlaying = ts === 'PLAYING';
            const isStopped = ts === 'STOPPED';
            return (
              <div key={t} onClick={() => { setActiveTrack(t); if (guideStep === 1) setGuideStep(2); }}
                className={`flex flex-col items-center py-5 px-4 cursor-pointer transition-all ${isActive ? 'bg-zinc-900/30' : 'hover:bg-zinc-900/15'}`}
              >
                <div className="flex gap-2 mb-3">
                  <button onClick={e => { e.stopPropagation(); tracksRef.current[t]?.toggleMute(); syncTrackState(); }} className={`pill-btn ${isMuted ? 'pill-btn-red active' : 'pill-btn-red'}`}>{isMuted ? 'MUTED' : 'FX'}</button>
                  {canUndo && <button onClick={e => { e.stopPropagation(); tracksRef.current[t]?.undo(bpm); syncTrackState(); }} className="pill-btn pill-btn-green" title="Undo last overdub">UNDO</button>}
                  <button onClick={e => { e.stopPropagation(); setActiveTrack(t); if (guideStep === 1) setGuideStep(2); }} className={`pill-btn ${isActive ? 'pill-btn-green active' : 'pill-btn-green'}`}>TRACK</button>
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <div className={`led ${isActive ? 'led-on' : 'led-off'}`} style={{ backgroundColor: TRACK_COLORS[t] }} />
                  <span className="text-sm font-black tracking-widest" style={{ color: isActive ? TRACK_COLORS[t] : '#555', fontFamily: 'var(--font-lcd)' }}>{t}</span>
                </div>
                <div className="text-xs text-zinc-500 mb-3" style={{ fontFamily: 'var(--font-lcd)' }}>{eventCount} events</div>
                <div className="relative" onClick={e => e.stopPropagation()}>
                  <button onClick={() => {
                    const mgr = tracksRef.current[t];
                    if (!mgr) return;
                    mgr.pedalTap(bpm);
                    if (guideStep === 3 && mgr.state === 'RECORDING') setGuideStep(4);
                    if (guideStep === 5 && mgr.state === 'PLAYING') setGuideStep(6);
                    syncTrackState();
                  }} className="pedal-btn">
                    <div className={`pedal-ring ${isRec ? 'pedal-ring-rec animate-pulse-red' : isOverdub ? 'pedal-ring-rec animate-pulse' : isPlaying ? 'pedal-ring-play' : isMuted ? 'pedal-ring-muted' : ''}`}
                      style={isOverdub ? { borderColor: '#eab308' } : undefined} />
                    {isRec ? (
                      <div className="flex flex-col items-center gap-1"><div className="w-5 h-5 rounded-sm bg-white" /><span className="text-xs font-bold text-zinc-400">STOP</span></div>
                    ) : isOverdub ? (
                      <div className="flex flex-col items-center gap-1"><div className="w-5 h-5 rounded-full bg-yellow-400 animate-pulse" /><span className="text-xs font-bold text-yellow-500">DUB</span></div>
                    ) : isPlaying ? (
                      <div className="flex flex-col items-center gap-1"><Play size={24} className="text-green-400" /><span className="text-xs font-bold text-green-500">PLAY</span></div>
                    ) : isStopped ? (
                      <div className="flex flex-col items-center gap-1"><div className="w-5 h-5 rounded-sm bg-zinc-500" /><span className="text-xs font-bold text-zinc-400">STOP</span></div>
                    ) : (
                      <div className="flex flex-col items-center gap-1"><div className="w-4 h-4 rounded-full bg-red-500" /><span className="text-xs font-bold text-zinc-400">REC</span></div>
                    )}
                  </button>
                  {(isPlaying || isOverdub || isStopped) && (
                    <button onClick={() => { tracksRef.current[t]?.stop(); syncTrackState(); }}
                      className="absolute -right-3 -top-1 w-6 h-6 rounded-full bg-zinc-800 border border-zinc-600 flex items-center justify-center text-xs hover:bg-red-900 transition-colors"
                      title="Stop (double-tap)">■</button>
                  )}
                </div>
                <div className="mt-3 text-xl font-black" style={{ color: isActive ? TRACK_COLORS[t] : '#333' }}>{TRACK_TYPES.indexOf(t) + 1}</div>
                <button onClick={e => { e.stopPropagation(); tracksRef.current[t]?.clear(); syncTrackState(); }} className="mt-1 text-xs font-bold text-zinc-700 hover:text-red-400 transition-colors uppercase tracking-wider min-h-[36px]">clear/hold</button>
              </div>
            );
          })}
        </div>
      </div>
      <TutorialOverlay isVisible={showTutorial} onClose={() => setShowTutorial(false)} currentStep={tutorialStep} onStepChange={setTutorialStep} />
    </div>
  );
}
