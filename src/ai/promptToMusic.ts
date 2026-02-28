/**
 * Prompt-to-Music — Feature 2
 * 
 * 자연어 프롬프트 → 음악 설정 JSON 변환
 * "로파이 힙합 만들어줘" → { bpm, scale, barriers, rhythm }
 */
import { callGemini } from './geminiClient';
import { musicSetupSchema, validateResult, type MusicSetup } from './validation';

function buildPrompt(userPrompt: string): string {
  return `You are an AI music producer for a physics-based loop station app.
The user describes a music style and you output the optimal configuration.

USER REQUEST: "${userPrompt}"

Available settings:
- BPM: 60-200
- Scales: "C Minor", "Phrygian", "Major", "Lydian", "Blues"
- Barrier shapes: "Platform", "RampL", "RampR", "Circle", "Triangle", "Bowl", "Diamond", "Funnel"
- Textures (each produces a different instrument):
  - "metal" = Vibraphone (bright bell)
  - "rubber" = Warm Bass (deep sine)
  - "glass" = Crystal Bowl (shimmering AM synth)
  - "wood" = Marimba (warm wooden percussion)
  - "ice" = Celesta (high sparkling bells)
- Rhythm patterns: "fourOnFloor", "offbeat", "breakbeat", "waltz", "trap"
- Tracks: "KICK", "BASS", "LEAD", "FX"
- Loop bars: 1, 2, 4, 8

Return a JSON object with EXACTLY this structure:
{
  "bpm": 85,
  "scale": "C Minor",
  "loopBars": 4,
  "barriers": [
    {"shape": "Bowl", "texture": "glass", "x": 0.3, "y": 0.4},
    {"shape": "Platform", "texture": "wood", "x": 0.6, "y": 0.6}
  ],
  "rhythm": {
    "KICK": "fourOnFloor",
    "BASS": "offbeat",
    "LEAD": null,
    "FX": null
  },
  "advice": "Korean advice about the generated setup"
}

RULES:
- Place 8-14 barriers in musically meaningful positions
- x and y are normalized 0-1 coordinates (left-right, top-bottom)
- Choose textures that match the requested genre
- Set rhythm to null for tracks the user should fill manually
- advice should be in Korean, 1-2 sentences
- Return ONLY valid JSON, no markdown`;
}

export async function promptToMusic(apiKey: string, userPrompt: string): Promise<{
  success: true; data: MusicSetup;
} | {
  success: false; error: string;
}> {
  try {
    const raw = await callGemini(apiKey, buildPrompt(userPrompt));
    const validated = validateResult(musicSetupSchema, raw);

    if (validated.success) {
      return { success: true, data: validated.data };
    }

    // ConnectEdu-6 패턴: 검증 실패 시 1회 재시도
    console.warn('[promptToMusic] Validation failed, retrying...', validated.errors.slice(0, 3));
    const retry = await callGemini(apiKey, buildPrompt(userPrompt + '\n\nPREVIOUS ATTEMPT HAD ERRORS. Be extra careful with JSON structure.'));
    const retryValidated = validateResult(musicSetupSchema, retry);

    if (retryValidated.success) {
      return { success: true, data: retryValidated.data };
    }

    // Graceful degradation: 원본 데이터라도 반환 시도
    return { success: false, error: `검증 실패: ${retryValidated.errors.slice(0, 3).join(', ')}` };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Gemini API 호출 실패' };
  }
}
