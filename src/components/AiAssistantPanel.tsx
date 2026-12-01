'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  BookOpen,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import { AiStudyMode, ChatTurn, TextZoom } from './types';

interface AiAssistantPanelProps {
  refName: string;
  segmentIndex: number;
  textZoom: TextZoom;
  hasCommentaries: boolean;
  outputs: Partial<Record<AiStudyMode, string>>;
  streamingMode: AiStudyMode | null;
  termResult: { term: string; definition: string } | null;
  definingTerm: boolean;
  chatHistory: ChatTurn[];
  chatStreaming: boolean;
  onRunMode: (mode: AiStudyMode, force?: boolean) => void;
  onStopStream: () => void;
  onDefineTerm: (term: string) => void;
  onAskQuestion: (question: string) => void;
}

const MODE_META: Array<{
  id: AiStudyMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'explain', label: 'Deep Explain', icon: Sparkles },
  { id: 'breakdown', label: 'Argument Flow', icon: GitBranch },
  { id: 'compare', label: 'Compare Commentaries', icon: Layers },
];

export function AiAssistantPanel({
  refName,
  segmentIndex,
  textZoom,
  hasCommentaries,
  outputs,
  streamingMode,
  termResult,
  definingTerm,
  chatHistory,
  chatStreaming,
  onRunMode,
  onStopStream,
  onDefineTerm,
  onAskQuestion,
}: AiAssistantPanelProps) {
  const [activeMode, setActiveMode] = useState<AiStudyMode>('explain');
  const [termInput, setTermInput] = useState('');
  const [questionInput, setQuestionInput] = useState('');

  const activeText = outputs[activeMode];
  const isStreamingThis = streamingMode === activeMode;

  const proseSizeClass =
    textZoom === 'sm'
      ? 'text-xs sm:text-sm'
      : textZoom === 'md'
        ? 'text-sm sm:text-base'
        : 'text-base sm:text-lg';

  const handleModeClick = (mode: AiStudyMode) => {
    setActiveMode(mode);
    if (!outputs[mode] && streamingMode !== mode) {
      onRunMode(mode);
    }
  };

  const handleTermSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = termInput.trim();
    if (!cleaned || definingTerm) return;
    onDefineTerm(cleaned);
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = questionInput.trim();
    if (!cleaned || chatStreaming) return;
    setQuestionInput('');
    onAskQuestion(cleaned);
  };

  return (
    <div className="space-y-5">
      {/* Study Mode Action Bar */}
      <div
        className="rounded-xl border p-3 sm:p-4 space-y-3"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-emerald)' }} />
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent-emerald)' }}
            >
              Sugya-Aware AI Study
            </span>
          </div>
          <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
            {refName}:{segmentIndex + 1}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MODE_META.map(({ id, label, icon: Icon }) => {
            const disabled = id === 'compare' && !hasCommentaries;
            const isActive = activeMode === id;
            const hasContent = Boolean(outputs[id]);
            const isBusy = streamingMode === id;

            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                onClick={() => handleModeClick(id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: isActive ? 'var(--accent-emerald-soft)' : 'var(--bg-surface)',
                  borderColor: isActive ? 'var(--accent-emerald)' : 'var(--border-subtle)',
                  color: isActive ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                }}
                title={disabled ? 'No commentaries available for this segment' : label}
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Icon className="w-3.5 h-3.5" />
                )}
                <span>{label}</span>
                {hasContent && !isBusy && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Study Output */}
        {(activeText || isStreamingThis) && (
          <div
            className="rounded-xl border p-3.5 sm:p-4 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                {MODE_META.find((m) => m.id === activeMode)?.label}
              </span>
              {isStreamingThis ? (
                <button
                  type="button"
                  onClick={onStopStream}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border cursor-pointer"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRunMode(activeMode, true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  title="Regenerate"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            <div className={`ai-prose ${proseSizeClass}`}>
              <ReactMarkdown>{activeText || 'Thinking...'}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>

      {/* Aramaic / Hebrew Phrase Lookup */}
      <div
        className="rounded-xl border p-3 space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--text-secondary)' }}
          >
            Aramaic / Term Lookup
          </span>
        </div>
        <form onSubmit={handleTermSubmit} className="flex gap-2">
          <input
            type="text"
            dir="auto"
            value={termInput}
            onChange={(e) => setTermInput(e.target.value)}
            placeholder='Define phrase in context (e.g. תנא היכא קאי, מאי טעמא)...'
            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            disabled={!termInput.trim() || definingTerm}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer flex items-center gap-1"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {definingTerm ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Define</span>}
          </button>
        </form>
        {termResult && (
          <div
            className="p-3 rounded-lg border text-xs sm:text-sm ai-prose"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="font-hebrew font-bold text-base mb-1" dir="rtl" style={{ color: 'var(--accent)' }}>
              {termResult.term}
            </div>
            <ReactMarkdown>{termResult.definition}</ReactMarkdown>
          </div>
        )}
      </div>

      {/* Chavruta Follow-Up Q&A */}
      <div
        className="rounded-xl border p-3 sm:p-4 space-y-3"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-secondary)' }}
            >
              Chavruta Q&amp;A
            </span>
          </div>
          {chatHistory.length === 0 && (
            <div className="hidden sm:flex gap-1.5">
              {['What is the core קושיא?', 'Summarize in 2 lines'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onAskQuestion(preset)}
                  className="text-[10px] px-2 py-0.5 rounded-full border cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
        </div>

        {chatHistory.length > 0 && (
          <div className="space-y-2.5 max-h-80 overflow-y-auto study-scroll pr-1">
            {chatHistory.map((turn, idx) => (
              <div
                key={idx}
                className="p-2.5 sm:p-3 rounded-lg border text-xs sm:text-sm"
                style={{
                  backgroundColor:
                    turn.role === 'user' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor:
                    turn.role === 'user' ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div
                  className="text-[10px] font-bold uppercase tracking-wider mb-1"
                  style={{
                    color: turn.role === 'user' ? 'var(--accent)' : 'var(--accent-emerald)',
                  }}
                >
                  {turn.role === 'user' ? 'You' : 'Chavruta'}
                </div>
                <div className="ai-prose">
                  <ReactMarkdown>{turn.content || '...'}</ReactMarkdown>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAskSubmit} className="flex gap-2">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask a follow-up question about this segment..."
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            disabled={!questionInput.trim() || chatStreaming}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-label="Send question"
          >
            {chatStreaming ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
