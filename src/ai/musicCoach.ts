/**
 * AI Music Coach — Feature 1
 * 
 * 세션 상태를 분석하고 실시간 작곡 조언 제공
 */
import { callGemini } from './geminiClient';
import { coachMessageSchema, validateResult, type CoachMessage } from './validation';

interface SessionState {
  bpm: number;
  scale: string;
  loopBars: number;
  activeTrack: string;
  trackStatus: Record<string, { events: number; isRecording: boolean; hasLoop: boolean; isMuted: boolean }>;
  barrierCount: number;
  textures: string[];
}

function buildCoachPrompt(state: SessionState): string {
  const trackSummary = Object.entries(state.trackStatus)
    .map(([name, s]) => `${name}: ${s.hasLoop ? `LOOP(${s.events}events)` : s.isRecording ? 'RECORDING' : s.isMuted ? 'MUTED' : 'EMPTY'}`)
    .join(', ');

  return `You are a friendly music production coach for a physics-based loop station.
Analyze the current session and give ONE actionable suggestion.

SESSION STATE:
- BPM: ${state.bpm}, Scale: ${state.scale}, Loop: ${state.loopBars} bars
- Active Track: ${state.activeTrack}
- Tracks: ${trackSummary}
- Barriers: ${state.barrierCount} placed (textures: ${state.textures.join(', ') || 'none'})

Return JSON:
{
  "message": "Korean advice (1-2 sentences, friendly tone, use emoji)",
  "action": "smartFill|switchTrack|addRhythm|export|none",
  "targetTrack": "KICK|BASS|LEAD|FX" (optional, only if action involves a specific track)
}

PRIORITY:
1. If no barriers → suggest Smart Fill
2. If all tracks empty → suggest starting with KICK
3. If only KICK has loop → suggest adding BASS
4. If 3+ tracks have loops → suggest Export
5. Otherwise → give style/harmony advice

Return ONLY valid JSON.`;
}

export async function getCoachAdvice(apiKey: string, state: SessionState): Promise<CoachMessage | null> {
  try {
    const raw = await callGemini(apiKey, buildCoachPrompt(state));
    const validated = validateResult(coachMessageSchema, raw);
    return validated.success ? validated.data : null;
  } catch {
    return null; // Coach is non-critical — fail silently
  }
}
