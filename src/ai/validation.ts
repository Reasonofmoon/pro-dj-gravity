/**
 * Zod Validation — ConnectEdu-6 validation.ts 패턴 계승
 *
 * AI 응답의 구조를 검증하고, 실패 시 errors 배열을 반환합니다.
 */
import { z } from 'zod';

// ─── Prompt-to-Music 스키마 ────────────────────────────────────
export const barrierSchema = z.object({
  shape: z.enum(['Platform', 'RampL', 'RampR', 'Circle', 'Triangle', 'Bowl', 'Diamond', 'Funnel']),
  texture: z.enum(['metal', 'rubber', 'glass', 'wood', 'ice']),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const rhythmAssignment = z.record(
  z.enum(['KICK', 'BASS', 'LEAD', 'FX']),
  z.string().nullable()
);

export const musicSetupSchema = z.object({
  bpm: z.number().min(60).max(200),
  scale: z.enum(['C Minor', 'Phrygian', 'Major', 'Lydian', 'Blues']),
  loopBars: z.number().min(1).max(8),
  barriers: z.array(barrierSchema).min(4).max(20),
  rhythm: rhythmAssignment,
  advice: z.string().optional(),
});

export type MusicSetup = z.infer<typeof musicSetupSchema>;

// ─── Loop Analysis 스키마 ──────────────────────────────────────
export const loopAnalysisSchema = z.object({
  rhythmScore: z.number().min(1).max(5),
  rhythmFeedback: z.string(),
  dynamicScore: z.number().min(1).max(5),
  dynamicFeedback: z.string(),
  harmonyScore: z.number().min(1).max(5),
  harmonyFeedback: z.string(),
  overallAdvice: z.string(),
  suggestedTrack: z.enum(['KICK', 'BASS', 'LEAD', 'FX']).optional(),
  suggestedPattern: z.string().optional(),
});

export type LoopAnalysis = z.infer<typeof loopAnalysisSchema>;

// ─── Melody Generator 스키마 ───────────────────────────────────
export const melodyEventSchema = z.object({
  time: z.number().min(0),
  note: z.string(),
  velocity: z.number().min(0).max(1),
  texture: z.enum(['metal', 'rubber', 'glass', 'wood', 'ice']),
});

export const melodyResultSchema = z.object({
  events: z.array(melodyEventSchema).min(4).max(64),
  explanation: z.string().optional(),
});

export type MelodyResult = z.infer<typeof melodyResultSchema>;

// ─── Coach Message 스키마 ──────────────────────────────────────
export const coachMessageSchema = z.object({
  message: z.string(),
  action: z.enum(['smartFill', 'switchTrack', 'addRhythm', 'export', 'none']).optional(),
  targetTrack: z.enum(['KICK', 'BASS', 'LEAD', 'FX']).optional(),
});

export type CoachMessage = z.infer<typeof coachMessageSchema>;

/**
 * ConnectEdu-6 validation.ts:107 동일 패턴
 * 범용 검증 함수
 */
export function validateResult<T>(schema: z.ZodType<T>, data: unknown): { success: true; data: T } | { success: false; errors: string[] } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors = result.error.issues.map(
    (issue) => `${issue.path.join('.')}: ${issue.message}`
  );
  return { success: false, errors };
}
