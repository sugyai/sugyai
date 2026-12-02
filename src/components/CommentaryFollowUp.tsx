'use client';

import React, { useState } from 'react';
import { Check, Copy, Loader2, MessageSquare, Send } from 'lucide-react';
import { ChatTurn } from './types';
import { BidiMarkdown } from './BidiMarkdown';
import { copyMarkdownRich } from '@/lib/clipboard';

interface CommentaryFollowUpProps {
  commRef: string;
  history: ChatTurn[];
  isStreaming: boolean;
  onAsk: (question: string) => void;
}

const STARTER_PROMPTS = [
  'Explain this more simply',
  'How does this fit into the סוגיא?',
];

export function CommentaryFollowUp({
  commRef,
  history,
  isStreaming,
  onAsk,
}: CommentaryFollowUpProps) {
  const [input, setInput] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim();
    if (!cleaned || isStreaming) return;
    setInput('');
    onAsk(cleaned);
  };

  const handleCopyTurn = async (idx: number, content: string) => {
    const ok = await copyMarkdownRich(content);
    if (!ok) return;
    setCopiedIdx(idx);
    setTimeout(() => {
      setCopiedIdx((curr) => (curr === idx ? null : curr));
    }, 1600);
  };

  return (
    <div
      className="mt-3.5 pt-3 border-t space-y-2.5"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
          style={{ color: 'var(--text-muted)' }}
        >
          <MessageSquare className="w-3 h-3" style={{ color: 'var(--accent)' }} />
          <span>Follow-Up Questions</span>
        </div>

        {history.length === 0 && (
          <div className="flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isStreaming}
                onClick={() => onAsk(prompt)}
                className="text-[10px] px-2 py-0.5 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div className="space-y-2 max-h-72 overflow-y-auto study-scroll pr-1">
          {history.map((turn, idx) => (
            <div
              key={`${commRef}-q-${idx}`}
              className="p-2.5 sm:p-3 rounded-lg border text-xs sm:text-sm"
              style={{
                backgroundColor:
                  turn.role === 'user' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor:
                  turn.role === 'user' ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    color: turn.role === 'user' ? 'var(--accent)' : 'var(--accent-emerald)',
                  }}
                >
                  {turn.role === 'user' ? 'You' : 'Answer'}
                </span>
                {turn.role === 'assistant' && turn.content && (
                  <button
                    type="button"
                    onClick={() => void handleCopyTurn(idx, turn.content)}
                    className="inline-flex items-center gap-1 text-[10px] font-medium hover:opacity-80 cursor-pointer"
                    style={{
                      color:
                        copiedIdx === idx ? 'var(--accent-emerald)' : 'var(--text-muted)',
                    }}
                  >
                    {copiedIdx === idx ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedIdx === idx ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
              <div className="ai-prose">
                <BidiMarkdown>{turn.content || 'Thinking...'}</BidiMarkdown>
              </div>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a follow-up question about this commentary..."
          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border text-xs sm:text-sm outline-none"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || isStreaming}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer flex items-center gap-1"
          style={{ backgroundColor: 'var(--accent)' }}
          aria-label="Ask follow-up question"
        >
          {isStreaming ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
        </button>
      </form>
    </div>
  );
}
