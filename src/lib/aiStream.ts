import {
  ChatTurn,
  SelectedCommentaryPayload,
  SugyaFlowchartData,
  SurroundingContextPayload,
} from '@/components/types';

export interface AiStreamPayload {
  action:
    | 'translate'
    | 'explain'
    | 'explain_commentary'
    | 'breakdown'
    | 'compare'
    | 'ask'
    | 'define';
  text: string;
  context: string;
  surroundingContext?: SurroundingContextPayload;
  selectedCommentaries?: SelectedCommentaryPayload[];
  question?: string;
  term?: string;
  history?: ChatTurn[];
}

export async function streamAiAction(
  payload: AiStreamPayload,
  onChunk: (accumulated: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch('/api/ai-action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, stream: true }),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(message);
  }

  if (!response.body) {
    const data = (await response.json()) as { result?: string; error?: string };
    if (data.error) throw new Error(data.error);
    const full = data.result || '';
    onChunk(full);
    return full;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    accumulated += decoder.decode(value, { stream: true });
    onChunk(accumulated);
  }

  accumulated += decoder.decode();
  onChunk(accumulated);
  return accumulated;
}

export async function fetchSugyaFlowchart(
  payload: {
    text: string;
    context: string;
    surroundingContext?: SurroundingContextPayload;
  },
  signal?: AbortSignal
): Promise<SugyaFlowchartData> {
  const response = await fetch('/api/ai-action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'flowchart',
      ...payload,
      stream: false,
    }),
    signal,
  });

  const data = (await response.json()) as {
    flowchart?: SugyaFlowchartData;
    error?: string;
  };

  if (!response.ok || data.error || !data.flowchart) {
    throw new Error(data.error || 'Failed to generate sugya flowchart');
  }

  return data.flowchart;
}
