import { useState, useEffect, useCallback } from 'react';
import { ChevronRight, ChevronLeft, X, Sparkles, CheckCircle2 } from 'lucide-react';

// ─── MECE 튜토리얼 단계 정의 ──────────────────────────────────
// 루프스테이션 지식 0인 사람도 따라할 수 있도록 설계

export interface TutorialStep {
  id: number;
  phase: string;        // 상위 카테고리
  title: string;
  desc: string;         // 한 줄 설명
  detail: string;       // 상세 안내문
  animation: string;    // CSS 애니메이션 키
  emoji: string;
  highlightId?: string; // DOM ID to spotlight
  practiceAction?: string; // 사용자가 수행할 액션 (자동 진행 트리거)
  keyHint?: string;     // 키보드 단축키 힌트
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  // ── Phase A: 개념 이해 ──
  {
    id: 0, phase: '🎓 개념 이해',
    title: '루프 스테이션이란?',
    desc: '소리를 녹음하고 반복 재생하며 층(layer)을 쌓는 악기',
    detail: '루프 스테이션은 짧은 음악 구간을 녹음한 뒤 반복 재생합니다. 그 위에 새로운 소리를 "오버더빙"으로 겹쳐 쌓으면 혼자서도 밴드 연주가 가능해요!\n\n이 앱에서는 공(Ball)을 떨어뜨려 소리를 만듭니다. 공이 장벽(Barrier)에 충돌하면 음표가 생겨요. 🎵',
    animation: 'animate-fade-in',
    emoji: '🎵',
  },
  {
    id: 1, phase: '🎓 개념 이해',
    title: '4개 트랙 이해하기',
    desc: 'KICK(드럼), BASS(베이스), LEAD(멜로디), FX(효과)',
    detail: '실제 RC-505처럼 4개 독립 트랙이 있어요:\n\n🥁 KICK — 리듬의 뼈대 (비브라폰 질감)\n🎸 BASS — 저음 그루브 (따뜻한 베이스)\n🎹 LEAD — 멜로디 라인 (크리스탈/마림바)\n✨ FX — 효과음/장식 (셀레스타)\n\n각 트랙을 따로 녹음하고 쌓으면 완전한 곡이 됩니다!',
    animation: 'animate-slide-up',
    emoji: '🎛️',
    highlightId: 'track-channels',
  },

  // ── Phase B: 기본 조작 ──
  {
    id: 2, phase: '🎮 기본 조작',
    title: '트랙 선택하기',
    desc: '하단의 트랙 채널을 클릭하거나 키보드 1-4를 누르세요',
    detail: '아래 4개 채널 중 하나를 클릭하면 해당 트랙이 활성화됩니다.\n\n💡 키보드 단축키:\n  1 = KICK  |  2 = BASS  |  3 = LEAD  |  4 = FX\n\n활성 트랙에 LED가 켜지고 캔버스에서 해당 트랙에 소리가 기록돼요.',
    animation: 'animate-bounce-hint',
    emoji: '🎯',
    highlightId: 'track-channels',
    practiceAction: 'SELECT_TRACK',
    keyHint: '1~4',
  },
  {
    id: 3, phase: '🎮 기본 조작',
    title: '장벽 배치하기 (Smart Fill)',
    desc: '"Smart Fill" 버튼으로 자동 장벽 배치 또는 수동 편집',
    detail: '공이 충돌할 장벽(Barrier)이 필요해요.\n\n🚀 가장 쉬운 방법: "Smart Fill" 버튼을 누르면 자동으로 배치됩니다!\n\n수동으로 하려면:\n1. 상단 도구에서 모양(Platform/Bowl/Diamond 등) 선택\n2. "✏️ Edit" 버튼을 켜서 편집 모드 진입\n3. 캔버스 위를 클릭해서 배치\n\n장벽의 질감(Vibraphone/Bass/Crystal 등)에 따라 소리가 달라져요!',
    animation: 'animate-pulse',
    emoji: '🧱',
    highlightId: 'tool-bar',
    practiceAction: 'PLACE_BARRIER',
  },
  {
    id: 4, phase: '🎮 기본 조작',
    title: '녹음 시작 (REC)',
    desc: '페달 버튼을 눌러 녹음 시작 — 빨간불이 켜져요',
    detail: '트랙 아래 둥근 "REC" 페달 버튼을 누르세요.\n\n🔴 빨간불 → 녹음 중! LCD에도 "●REC"이 표시돼요.\n\n💡 키보드: Space (또는 R) 키로도 녹음을 시작할 수 있어요.\n\n녹음이 시작되면 캔버스를 클릭해서 공을 떨어뜨리세요!',
    animation: 'animate-pulse-red',
    emoji: '🔴',
    highlightId: 'pedal-area',
    practiceAction: 'START_REC',
    keyHint: 'Space / R',
  },
  {
    id: 5, phase: '🎮 기본 조작',
    title: '소리 만들기 (공 떨어뜨리기)',
    desc: '캔버스를 클릭하면 공이 떨어지고 장벽에 충돌할 때 소리가 나요',
    detail: '캔버스를 여러 번 클릭해 보세요!\n\n⚡ 클릭 위치로 음높이가 결정돼요 (왼쪽=낮은음, 오른쪽=높은음)\n⚡ 클릭 세기(드래그 길이)가 세면 소리도 커져요\n\n공이 장벽에 부딪힐 때마다 음표가 기록됩니다. 여러 개의 공을 동시에 떨어뜨려 보세요!',
    animation: 'animate-bounce',
    emoji: '⚡',
    highlightId: 'canvas-area',
    practiceAction: 'DROP_BALL',
  },

  // ── Phase C: 루프 완성 ──
  {
    id: 6, phase: '🔄 루프 완성',
    title: '루프 확정 (PLAY)',
    desc: '다시 페달을 누르면 녹음이 끝나고 루프가 반복 재생돼요',
    detail: '원하는 만큼 공을 떨어뜨렸으면, 다시 페달을 누르세요!\n\n🟢 초록불 → 루프 재생 중! LCD에 "▶PLAY"가 표시돼요.\n\n이제 녹음한 소리가 자동으로 반복됩니다. 이게 "루프"예요!\n\n💡 팁: BPM(템포)과 루프 길이(마디)가 루프의 정확도를 결정해요.',
    animation: 'animate-slide-up',
    emoji: '🟢',
    highlightId: 'pedal-area',
    practiceAction: 'COMMIT_LOOP',
    keyHint: 'Space',
  },
  {
    id: 7, phase: '🔄 루프 완성',
    title: '오버더빙 (DUB)',
    desc: 'PLAY 중 다시 페달 → 기존 루프 위에 새 소리를 겹쳐 녹음',
    detail: '루프가 돌아가는 상태에서 다시 페달을 누르면?\n\n🟡 노란불 → 오버더빙 모드! "◉DUB"\n\n기존 루프는 계속 재생되면서 그 위에 새 소리가 추가돼요.\n원하는 만큼 공을 더 떨어뜨리고, 다시 페달을 누르면 오버더빙이 완료됩니다.\n\n이렇게 층(layer)을 쌓아 올리는 게 루프 스테이션의 핵심이에요! 🎶',
    animation: 'animate-pulse',
    emoji: '🟡',
    highlightId: 'pedal-area',
    practiceAction: 'OVERDUB',
    keyHint: 'Space',
  },

  // ── Phase D: 고급 조작 ──
  {
    id: 8, phase: '⚡ 고급 조작',
    title: '실수 되돌리기 (Undo/Redo)',
    desc: '마지막 오버더빙을 취소하고 복구할 수 있어요',
    detail: '오버더빙이 마음에 안 들면?\n\n↩️ UNDO 버튼 (또는 U 키): 마지막에 추가한 소리를 제거\n↪️ Shift+U: 제거한 소리를 다시 복구\n\n실제 Ditto 루퍼에서는 1.5초 길게 눌러서 Undo를 하지만,\n이 앱에서는 UNDO 버튼이나 U 키로 간편하게 할 수 있어요!',
    animation: 'animate-fade-in',
    emoji: '↩️',
    keyHint: 'U / Shift+U',
  },
  {
    id: 9, phase: '⚡ 고급 조작',
    title: '정지/재개 & 뮤트',
    desc: '트랙을 정지시키거나 뮤트해서 다이내믹한 믹스를 만드세요',
    detail: '■ STOP 버튼: 트랙 재생을 멈춰요 (다시 페달 누르면 재개)\n📢 MUTED/FX 버튼: 트랙 소리를 끄고 켜요\n\n💡 키보드 단축키:\n  Space×2 (빠르게 두 번) = 현재 트랙 정지\n  M = 뮤트 토글\n\n여러 트랙을 뮤트/언뮤트하면서 "라이브 믹스"를 만들어보세요! 🎧',
    animation: 'animate-slide-up',
    emoji: '⏯️',
    keyHint: 'Space×2 / M',
  },

  // ── Phase E: 마무리 ──
  {
    id: 10, phase: '🏁 마무리',
    title: '다른 트랙에 층 쌓기',
    desc: '트랙을 바꿔가며 KICK→BASS→LEAD→FX 순서로 쌓아보세요',
    detail: '프로 루퍼들의 일반적인 순서:\n\n1️⃣ KICK — 리듬 패턴을 먼저 깔고\n2️⃣ BASS — 베이스 라인을 추가하고\n3️⃣ LEAD — 멜로디를 올리고\n4️⃣ FX — 효과음으로 마무리\n\n💡 "🎵 Auto Match" 버튼으로 AI가 자동으로 리듬을 채워줄 수도 있어요!\n\n각 트랙을 선택(숫자 1-4) → 녹음 → 루프 → 다음 트랙으로!',
    animation: 'animate-bounce-hint',
    emoji: '📚',
  },
  {
    id: 11, phase: '🏁 마무리',
    title: '내보내기 (WAV 다운로드)',
    desc: '완성된 루프를 WAV 파일로 다운로드하세요',
    detail: '만족스러운 루프가 완성되면?\n\n💾 "Export WAV" 버튼을 누르면 고품질 WAV 파일로 다운로드돼요.\n\n축하해요! 🎉 이제 루프 스테이션의 기본을 모두 배웠어요!\n\n📌 단축키 모음:\n  1-4 = 트랙  |  Space = 페달  |  R = 녹음\n  M = 뮤트  |  U = 되돌리기  |  ↑↓ = BPM',
    animation: 'animate-fade-in',
    emoji: '🎉',
    highlightId: 'export-btn',
  },
];

// ─── TUTORIAL OVERLAY COMPONENT ─────────────────────────────────

interface TutorialOverlayProps {
  isVisible: boolean;
  onClose: () => void;
  currentStep: number;
  onStepChange: (step: number) => void;
}

export default function TutorialOverlay({ isVisible, onClose, currentStep, onStepChange }: TutorialOverlayProps) {
  const [isAnimating, setIsAnimating] = useState(false);
  const step = TUTORIAL_STEPS[currentStep];
  const totalSteps = TUTORIAL_STEPS.length;
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const goNext = useCallback(() => {
    if (currentStep < totalSteps - 1) {
      setIsAnimating(true);
      setTimeout(() => { onStepChange(currentStep + 1); setIsAnimating(false); }, 200);
    }
  }, [currentStep, totalSteps, onStepChange]);

  const goPrev = useCallback(() => {
    if (currentStep > 0) {
      setIsAnimating(true);
      setTimeout(() => { onStepChange(currentStep - 1); setIsAnimating(false); }, 200);
    }
  }, [currentStep, onStepChange]);

  // Keyboard navigation
  useEffect(() => {
    if (!isVisible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === 'Enter') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isVisible, goNext, goPrev, onClose]);

  if (!isVisible || !step) return null;

  // Group phases for mini-map
  const phases = [...new Set(TUTORIAL_STEPS.map(s => s.phase))];
  const currentPhase = step.phase;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Main Card */}
      <div
        className={`relative z-10 w-full max-w-2xl mx-4 rounded-2xl overflow-hidden shadow-2xl ${isAnimating ? 'opacity-0 scale-95' : 'opacity-100 scale-100'} transition-all duration-200`}
        onClick={e => e.stopPropagation()}
        style={{
          background: 'linear-gradient(180deg, #1a1a2e 0%, #16213e 50%, #0f0f23 100%)',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        {/* Progress Bar */}
        <div className="h-1 bg-zinc-800">
          <div className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 transition-all duration-500"
            style={{ width: `${progress}%` }} />
        </div>

        {/* Phase Mini-Map */}
        <div className="flex items-center gap-1 px-6 pt-4">
          {phases.map((p, i) => (
            <div key={p} className="flex items-center gap-1">
              {i > 0 && <div className="w-4 h-px bg-zinc-700" />}
              <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${p === currentPhase ? 'bg-blue-500/20 text-blue-300 font-bold' : 'text-zinc-600'}`}>
                {p}
              </span>
            </div>
          ))}
        </div>

        {/* Step Counter & Close */}
        <div className="flex items-center justify-between px-6 pt-3">
          <span className="text-zinc-500 text-sm font-mono">{currentStep + 1} / {totalSteps}</span>
          <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors p-1.5 rounded-full hover:bg-zinc-800">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-5">
          {/* Emoji + Title */}
          <div className="flex items-center gap-4 mb-4">
            <div className={`text-5xl ${step.animation}`}>{step.emoji}</div>
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">{step.title}</h2>
              <p className="text-zinc-400 text-sm mt-0.5">{step.desc}</p>
            </div>
          </div>

          {/* Detail Box */}
          <div className="bg-black/30 rounded-xl p-5 text-sm text-zinc-300 leading-relaxed whitespace-pre-line"
            style={{ fontFamily: 'var(--font-lcd, monospace)', borderLeft: '3px solid rgba(99, 102, 241, 0.4)' }}>
            {step.detail}
          </div>

          {/* Keyboard Hint */}
          {step.keyHint && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-zinc-500">⌨️ 단축키:</span>
              <span className="px-2 py-0.5 bg-zinc-800 rounded text-xs text-blue-300 font-mono border border-zinc-700">
                {step.keyHint}
              </span>
            </div>
          )}

          {/* Practice Action Hint */}
          {step.practiceAction && (
            <div className="mt-3 px-4 py-2.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 flex items-center gap-3">
              <Sparkles size={16} className="text-yellow-400 shrink-0" />
              <span className="text-xs text-yellow-300/80">이 대화창을 닫고 직접 해보세요! 다시 열려면 "📖 Tutorial" 버튼을 누르세요.</span>
            </div>
          )}
        </div>

        {/* Step Dots */}
        <div className="flex items-center justify-center gap-1.5 pb-3">
          {TUTORIAL_STEPS.map((_, i) => (
            <button key={i} onClick={() => onStepChange(i)}
              className={`rounded-full transition-all ${i === currentStep ? 'w-6 h-2 bg-blue-400' : i < currentStep ? 'w-2 h-2 bg-blue-800' : 'w-2 h-2 bg-zinc-700'}`} />
          ))}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between px-6 pb-5">
          <button onClick={goPrev} disabled={currentStep === 0}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${currentStep === 0 ? 'text-zinc-700 cursor-not-allowed' : 'text-zinc-300 hover:bg-zinc-800'}`}>
            <ChevronLeft size={16} /> 이전
          </button>

          {currentStep === totalSteps - 1 ? (
            <button onClick={onClose}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-green-600 to-emerald-600 text-white hover:from-green-500 hover:to-emerald-500 transition-all shadow-lg shadow-green-900/30">
              <CheckCircle2 size={16} /> 튜토리얼 완료! 시작하기
            </button>
          ) : (
            <button onClick={goNext}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-900/30">
              다음 <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
