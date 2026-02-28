/**
 * Loop Quality Analyzer — Feature 4
 * 
 * 녹음된 루프 이벤트 데이터를 분석하여 음악적 품질 피드백 제공
 */
import { callGemini } from './geminiClient';
import { loopAnalysisSchema, validateResult, type LoopAnalysis } from './validation';

interface TrackEvents {
  track: string;
  events: { time: number; note: string; velocity: number; texture: string }[];
  isLooping: boolean;
}

function buildAnalysisPrompt(tracks: TrackEvents[], bpm: number, scale: string): string {
  const trackData = tracks
    .filter(t => t.events.length > 0)
    .map(t => `${t.track} (${t.events.length} events, ${t.isLooping ? 'LOOPING' : 'not looping'}):\n  ${JSON.stringify(t.events.slice(0, 20))}`)
    .join('\n\n');

  return `You are a music production quality analyzer. Analyze these loop events and rate the composition.

SESSION: BPM ${bpm}, Scale: ${scale}

TRACK DATA:
${trackData || 'No events recorded yet.'}

Rate each category 1-5 stars and provide Korean feedback.

Return JSON:
{
  "rhythmScore": 1-5,
  "rhythmFeedback": "Korean feedback about rhythm consistency",
  "dynamicScore": 1-5,
  "dynamicFeedback": "Korean feedback about velocity/dynamics",
  "harmonyScore": 1-5,
  "harmonyFeedback": "Korean feedback about note selection and harmony",
  "overallAdvice": "Korean advice for improvement (2-3 sentences)",
  "suggestedTrack": "KICK|BASS|LEAD|FX" (which track needs work most),
  "suggestedPattern": "fourOnFloor|offbeat|breakbeat|waltz|trap" (recommended pattern)
}

Return ONLY valid JSON.`;
}

export async function analyzeLoops(
  apiKey: string,
  tracks: TrackEvents[],
  bpm: number,
  scale: string
): Promise<{ success: true; data: LoopAnalysis } | { success: false; error: string }> {
  try {
    const raw = await callGemini(apiKey, buildAnalysisPrompt(tracks, bpm, scale));
    const validated = validateResult(loopAnalysisSchema, raw);

    if (validated.success) {
      return { success: true, data: validated.data };
    }

    return { success: false, error: `분석 검증 실패: ${validated.errors[0]}` };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'API 호출 실패' };
  }
}
