/**
 * Gemini API Client — ConnectEdu-6 아키텍처 계승
 * 
 * 핵심 패턴:
 * - @google/genai SDK 직접 사용
 * - responseMimeType: 'application/json' 으로 구조화 출력
 * - JSON 파싱 + 코드 펜스 정리
 */
import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-2.5-flash';

/**
 * ConnectEdu-6 route.ts:182 동일 패턴
 * callGemini: 단일 API 호출 + JSON 파싱 헬퍼
 */
export async function callGemini(apiKey: string, prompt: string): Promise<Record<string, unknown>> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
    },
  });
  const raw = response.text ?? '';
  // ConnectEdu-6 동일: 코드 펜스 제거 후 JSON 파싱
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned);
}

/**
 * ConnectEdu-6 route.ts:217 동일 패턴
 * 병렬 호출 + graceful degradation
 */
export async function callGeminiParallel(
  apiKey: string,
  prompts: string[]
): Promise<Record<string, unknown>[]> {
  const results = await Promise.allSettled(
    prompts.map(p => callGemini(apiKey, p))
  );
  return results.map(r =>
    r.status === 'fulfilled' ? r.value : {}
  );
}

/**
 * API 키 가져오기: 환경변수 또는 사용자 입력
 */
export function getApiKey(userKey?: string): string | null {
  return userKey || import.meta.env.VITE_GEMINI_API_KEY || null;
}
