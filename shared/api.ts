// Types and limits shared by the browser app and the local API server.
import { z } from 'zod';

export const LIMITS = {
  sentenceChars: 300,
  contextChars: 600,
  termChars: 40,
  glossaryEntries: 30,
  glossaryFieldChars: 120,
} as const;

export const GlossaryHint = z.object({
  term: z.string().min(1).max(LIMITS.termChars),
  vi: z.string().max(LIMITS.glossaryFieldChars),
  kind: z.string().max(20).optional(),
  note: z.string().max(LIMITS.glossaryFieldChars).optional(),
});
export type GlossaryHint = z.infer<typeof GlossaryHint>;

/** Request body for POST /api/lookup. Offsets are UTF-16 indexes into `sentence`. */
export const LookupRequest = z.object({
  sentence: z.string().min(1).max(LIMITS.sentenceChars),
  start: z.number().int().min(0),
  end: z.number().int().min(1),
  context: z.string().max(LIMITS.contextChars).optional(),
  glossary: z.array(GlossaryHint).max(LIMITS.glossaryEntries).optional(),
});
export type LookupRequest = z.infer<typeof LookupRequest>;

export interface LookupResult {
  /** The meaningful unit Claude chose, as an exact slice of the sentence. */
  unit: { start: number; end: number; text: string };
  pinyin: string;
  meaningVi: string;
  roleVi: string;
}

export const AnalyzeRequest = z.object({
  sentence: z.string().min(1).max(LIMITS.sentenceChars),
  context: z.string().max(LIMITS.contextChars).optional(),
  glossary: z.array(GlossaryHint).max(LIMITS.glossaryEntries).optional(),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequest>;

/** A half-open UTF-16 range [start, end) relative to the analysed sentence. */
export type Range = [number, number];

export interface AnalysisPhrase {
  text: string; // pieces joined with "…" for a discontinuous construction
  ranges: Range[];
  pinyin: string;
  labelVi: string; // chủ ngữ, động từ, ...
  glossVi: string;
}

export interface AnalysisSegment {
  text: string;
  pinyin: string; // "" for punctuation
  start: number;
  end: number;
}

export interface AnalysisResult {
  sentence: string;
  translationVi: string;
  segments: AnalysisSegment[] | null; // null when the provider's segmentation did not match the text
  phrases: AnalysisPhrase[];
  notes: { titleVi: string; bodyVi: string }[];
}

export type ApiErrorCode =
  | 'not_configured'
  | 'bad_request'
  | 'timeout'
  | 'invalid_provider_data'
  | 'auth'
  | 'rate_limited'
  | 'provider_error'
  | 'refused'
  | 'network'
  | 'local_unavailable'
  | 'local_model_missing';

export interface ApiError {
  error: { code: ApiErrorCode; messageVi: string };
}

export interface StatusResponse {
  configured: boolean;
  model: string | null;
  /** Which AI answers contextual questions: Claude (paid API) or a free local model in Ollama. */
  provider?: 'claude' | 'ollama' | null;
}
