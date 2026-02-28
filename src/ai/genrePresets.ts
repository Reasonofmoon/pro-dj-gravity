/**
 * Genre AI Presets — Feature 3
 * 
 * 장르 선택 → Gemini가 최적 파라미터 반환
 */
import { callGemini } from './geminiClient';
import { musicSetupSchema, validateResult, type MusicSetup } from './validation';

const GENRES = [
  { id: 'lofi', name: 'Lo-Fi Hip Hop', emoji: '🎧' },
  { id: 'ambient', name: 'Ambient', emoji: '🌌' },
  { id: 'house', name: 'House', emoji: '🏠' },
  { id: 'trap', name: 'Trap', emoji: '🔥' },
  { id: 'jazz', name: 'Jazz', emoji: '🎷' },
  { id: 'dnb', name: 'Drum & Bass', emoji: '⚡' },
  { id: 'classical', name: 'Classical', emoji: '🎻' },
] as const;

export { GENRES };

function buildGenrePrompt(genreId: string, genreName: string): string {
  return `You are an AI music producer. Generate the optimal configuration for "${genreName}" genre.

Available settings:
- BPM: 60-200
- Scales: "C Minor", "Phrygian", "Major", "Lydian", "Blues"
- Barrier shapes: "Platform", "RampL", "RampR", "Circle", "Triangle", "Bowl", "Diamond", "Funnel"
- Textures: "metal" (Vibraphone), "rubber" (Warm Bass), "glass" (Crystal Bowl), "wood" (Marimba), "ice" (Celesta)
- Rhythm patterns: "fourOnFloor", "offbeat", "breakbeat", "waltz", "trap"
- Tracks: "KICK", "BASS", "LEAD", "FX"

Genre characteristics for "${genreName}":
${genreId === 'lofi' ? 'BPM 70-90, warm textures, jazzy chords, vinyl feel' : ''}
${genreId === 'ambient' ? 'BPM 60-80, crystal/ice textures, wide reverb, sparse' : ''}
${genreId === 'house' ? 'BPM 120-130, 4-on-floor kick, funky bass, bright leads' : ''}
${genreId === 'trap' ? 'BPM 130-160, heavy bass, hi-hat rolls, dark scales' : ''}
${genreId === 'jazz' ? 'BPM 100-140, blues scale, wood/glass textures, swing feel' : ''}
${genreId === 'dnb' ? 'BPM 170-180, breakbeat drums, heavy bass, fast arpeggios' : ''}
${genreId === 'classical' ? 'BPM 80-120, major/lydian, metal/glass textures, melodic' : ''}

Return JSON:
{
  "bpm": number,
  "scale": "scale name",
  "loopBars": 4,
  "barriers": [{"shape": "...", "texture": "...", "x": 0-1, "y": 0-1}, ...8-14 items],
  "rhythm": {"KICK": "pattern|null", "BASS": "pattern|null", "LEAD": "pattern|null", "FX": "pattern|null"},
  "advice": "Korean advice about this genre setup (1-2 sentences)"
}

Return ONLY valid JSON.`;
}

export async function generateGenrePreset(apiKey: string, genreId: string): Promise<{
  success: true; data: MusicSetup;
} | {
  success: false; error: string;
}> {
  const genre = GENRES.find(g => g.id === genreId);
  if (!genre) return { success: false, error: `알 수 없는 장르: ${genreId}` };

  try {
    const raw = await callGemini(apiKey, buildGenrePrompt(genreId, genre.name));
    const validated = validateResult(musicSetupSchema, raw);

    if (validated.success) {
      return { success: true, data: validated.data };
    }

    return { success: false, error: `장르 프리셋 검증 실패: ${validated.errors[0]}` };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'API 호출 실패' };
  }
}
