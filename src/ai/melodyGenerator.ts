/**
 * AI Melody Generator — Feature 5
 * 
 * 기존 루프를 분석하고 빈 트랙에 보완 멜로디/리듬 자동 생성
 */
import { callGemini } from './geminiClient';
import { melodyResultSchema, validateResult, type MelodyResult } from './validation';

interface ExistingTrack {
  track: string;
  events: { time: number; note: string; velocity: number; texture: string }[];
}

function buildMelodyPrompt(
  existingTracks: ExistingTrack[],
  targetTrack: string,
  bpm: number,
  scale: string,
  loopBars: number
): string {
  const existing = existingTracks
    .filter(t => t.events.length > 0)
    .map(t => `${t.track}: ${JSON.stringify(t.events.slice(0, 16))}`)
    .join('\n');

  const scaleNotes: Record<string, string[]> = {
    'C Minor': ['C2', 'Eb2', 'F2', 'G2', 'Bb2', 'C3', 'Eb3', 'F3', 'G3', 'Bb3', 'C4'],
    'Phrygian': ['C2', 'Db2', 'Eb2', 'F2', 'G2', 'Ab2', 'Bb2', 'C3', 'Db3', 'Eb3'],
    'Major': ['C2', 'D2', 'E2', 'F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3'],
    'Lydian': ['C2', 'D2', 'E2', 'Gb2', 'G2', 'A2', 'B2', 'C3', 'D3', 'Gb3'],
    'Blues': ['C2', 'Eb2', 'F2', 'Gb2', 'G2', 'Bb2', 'C3', 'Eb3', 'F3', 'Gb3'],
  };

  const loopDuration = (60 / bpm) * 4 * loopBars;
  const notes = scaleNotes[scale] || scaleNotes['C Minor'];

  return `You are a melody composer. Generate events for the ${targetTrack} track that complement existing tracks.

SESSION: BPM ${bpm}, Scale: ${scale}, Loop Duration: ${loopDuration.toFixed(2)}s
Available notes: ${notes.join(', ')}
Textures: "metal" (vibraphone), "rubber" (bass), "glass" (crystal), "wood" (marimba), "ice" (celesta)

EXISTING TRACKS:
${existing || 'None (this is the first track)'}

TARGET TRACK: ${targetTrack}
${targetTrack === 'KICK' ? 'Generate a rhythmic percussive pattern using lower notes' : ''}
${targetTrack === 'BASS' ? 'Generate a bass line using the lowest octave notes' : ''}
${targetTrack === 'LEAD' ? 'Generate a melodic line using mid-high range notes' : ''}
${targetTrack === 'FX' ? 'Generate sparse atmospheric hits using high notes' : ''}

Return JSON:
{
  "events": [
    {"time": 0.0, "note": "C3", "velocity": 0.8, "texture": "wood"},
    ...8-32 events within the loop duration
  ],
  "explanation": "Korean explanation of the generated melody (1 sentence)"
}

RULES:
- All event times must be between 0 and ${loopDuration.toFixed(2)}
- Use notes from the scale only
- Velocity between 0.3 and 1.0
- Choose textures appropriate for the track type
- Events should be rhythmically quantized to 16th notes (${(60 / bpm / 4).toFixed(4)}s grid)
- Return ONLY valid JSON`;
}

export async function generateMelody(
  apiKey: string,
  existingTracks: ExistingTrack[],
  targetTrack: string,
  bpm: number,
  scale: string,
  loopBars: number
): Promise<{ success: true; data: MelodyResult } | { success: false; error: string }> {
  try {
    const raw = await callGemini(apiKey, buildMelodyPrompt(existingTracks, targetTrack, bpm, scale, loopBars));
    const validated = validateResult(melodyResultSchema, raw);

    if (validated.success) {
      return { success: true, data: validated.data };
    }

    return { success: false, error: `멜로디 생성 검증 실패: ${validated.errors[0]}` };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'API 호출 실패' };
  }
}
