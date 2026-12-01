export type ThemeMode = 'parchment' | 'light' | 'dark';
export type TextZoom = 'sm' | 'md' | 'lg';
export type FocusedPanel = 'none' | 'gemara' | 'translation' | 'commentary';
export type MobileTab = 'gemara' | 'translation' | 'commentary';
export type AiStudyMode = 'explain' | 'breakdown' | 'compare';

export interface StudyBookmark {
  ref: string;
  segmentIndex: number;
  preview: string;
  savedAt: number;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface SurroundingContextPayload {
  prevSegments?: string[];
  nextSegments?: string[];
  rashiText?: string;
  commentariesSummary?: string;
  englishTranslation?: string;
}
