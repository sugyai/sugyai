export type ThemeMode = 'parchment' | 'light' | 'dark';
export type TextZoom = 'sm' | 'md' | 'lg';
export type FocusedPanel = 'none' | 'gemara' | 'translation' | 'commentary';
export type MobileTab = 'gemara' | 'translation' | 'commentary';
export type AiStudyMode = 'explain' | 'breakdown' | 'flowchart' | 'compare';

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

export interface SelectedCommentaryPayload {
  title: string;
  ref: string;
  he: string;
  en?: string;
}

export interface SurroundingContextPayload {
  prevSegments?: string[];
  nextSegments?: string[];
  rashiText?: string;
  commentariesSummary?: string;
  englishTranslation?: string;
}

export type FlowchartNodeType =
  | 'mishnah'
  | 'question'
  | 'answer'
  | 'proof'
  | 'refutation'
  | 'conclusion';

export interface SugyaFlowchartNode {
  id: string;
  type: FlowchartNodeType;
  hebrewLabel: string;
  title: string;
  summary: string;
  detail: string;
}

export interface SugyaFlowchartEdge {
  from: string;
  to: string;
  label?: string;
}

export interface SugyaFlowchartData {
  title: string;
  summary: string;
  nodes: SugyaFlowchartNode[];
  edges: SugyaFlowchartEdge[];
}
