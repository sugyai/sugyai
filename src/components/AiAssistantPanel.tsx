'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Workflow,
} from 'lucide-react';
import {
  SefariaCommentary,
  classifyCommentary,
  extractDivreiHamaschil,
  getCommentaryTitle,
} from '@/lib/sefaria';
import { AiStudyMode, ChatTurn, SugyaFlowchartData, TextZoom } from './types';
import { BidiMarkdown } from './BidiMarkdown';
import { SugyaFlowchart } from './SugyaFlowchart';

interface AiAssistantPanelProps {
  refName: string;
  segmentIndex: number;
  textZoom: TextZoom;
  commentaries: SefariaCommentary[];
  outputs: Partial<Record<Exclude<AiStudyMode, 'flowchart'>, string>>;
  flowchart: SugyaFlowchartData | null;
  streamingMode: AiStudyMode | null;
  termResult: { term: string; definition: string } | null;
  definingTerm: boolean;
  chatHistory: ChatTurn[];
  chatStreaming: boolean;
  onRunMode: (mode: AiStudyMode, force?: boolean, selectedRefs?: string[]) => void;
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
  { id: 'flowchart', label: 'Flowchart', icon: Workflow },
  { id: 'compare', label: 'Compare', icon: Layers },
];

export function AiAssistantPanel({
  refName,
  segmentIndex,
  textZoom,
  commentaries,
  outputs,
  flowchart,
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
  const [selectedCompareRefsBySeg, setSelectedCompareRefsBySeg] = useState<
    Record<string, string[]>
  >({});

  const segId = `${refName}:${segmentIndex}`;

  // Default compare selection: Rashi + Tosafot if both exist, otherwise first two distinct commentaries
  const defaultCompareRefs = useMemo(() => {
    if (commentaries.length < 2) return commentaries.map((c) => c.ref);
    const firstRashi = commentaries.find((c) => classifyCommentary(c) === 'rashi');
    const firstTosafot = commentaries.find((c) => classifyCommentary(c) === 'tosafot');
    if (firstRashi && firstTosafot) return [firstRashi.ref, firstTosafot.ref];
    return commentaries.slice(0, 2).map((c) => c.ref);
  }, [commentaries]);

  const selectedCompareRefs = selectedCompareRefsBySeg[segId] ?? defaultCompareRefs;

  const toggleCompareRef = (ref: string) => {
    setSelectedCompareRefsBySeg((prev) => {
      const current = prev[segId] ?? defaultCompareRefs;
      const exists = current.includes(ref);
      const next = exists ? current.filter((r) => r !== ref) : [...current, ref];
      return { ...prev, [segId]: next };
    });
  };

  const isStreamingThis = streamingMode === activeMode;
  const activeText = activeMode !== 'flowchart' ? outputs[activeMode] : undefined;

  const proseSizeClass =
    textZoom === 'sm'
      ? 'text-xs sm:text-sm'
      : textZoom === 'md'
        ? 'text-sm sm:text-base'
        : 'text-base sm:text-lg';

  const handleModeClick = (mode: AiStudyMode) => {
    setActiveMode(mode);
    if (mode === 'compare') {
      // Let user choose which commentaries to compare first rather than auto-running blindly
      return;
    }
    if (mode === 'flowchart') {
      if (!flowchart && streamingMode !== 'flowchart') {
        onRunMode('flowchart');
      }
      return;
    }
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
            const disabled = id === 'compare' && commentaries.length < 2;
            const isActive = activeMode === id;
            const hasContent =
              id === 'flowchart' ? Boolean(flowchart) : Boolean(outputs[id]);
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
                title={
                  disabled
                    ? 'At least 2 commentaries are needed to compare'
                    : label
                }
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

        {/* Selectable Commentary Picker (when Compare tab is active) */}
        {activeMode === 'compare' && commentaries.length >= 2 && (
          <div
            className="rounded-xl border p-3 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Choose 2 or more commentaries to compare:
              </span>
              <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                {selectedCompareRefs.length} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto study-scroll pr-1">
              {commentaries.map((comm) => {
                const checked = selectedCompareRefs.includes(comm.ref);
                const title = getCommentaryTitle(comm);
                const dh = extractDivreiHamaschil(comm.he);
                const shortDh = dh ? dh.slice(0, 22) + (dh.length > 22 ? '…' : '') : '';
                return (
                  <button
                    key={comm.ref}
                    type="button"
                    onClick={() => toggleCompareRef(comm.ref)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer"
                    style={{
                      backgroundColor: checked
                        ? 'var(--accent-emerald-soft)'
                        : 'var(--bg-elevated)',
                      borderColor: checked
                        ? 'var(--accent-emerald)'
                        : 'var(--border-subtle)',
                      color: checked ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                    }}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded flex items-center justify-center border flex-shrink-0"
                      style={{
                        borderColor: checked
                          ? 'var(--accent-emerald)'
                          : 'var(--border-strong)',
                        backgroundColor: checked ? 'var(--accent-emerald)' : 'transparent',
                        color: '#ffffff',
                      }}
                    >
                      {checked && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className="font-medium">{title}</span>
                    {shortDh && (
                      <bdi dir="rtl" className="font-hebrew text-[11px] opacity-80">
                        {shortDh}
                      </bdi>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={selectedCompareRefs.length < 2 || streamingMode === 'compare'}
                onClick={() => onRunMode('compare', true, selectedCompareRefs)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-emerald)' }}
              >
                {streamingMode === 'compare' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Layers className="w-3.5 h-3.5" />
                )}
                <span>
                  {streamingMode === 'compare'
                    ? 'Analyzing...'
                    : `Compare Selected (${selectedCompareRefs.length})`}
                </span>
              </button>
              {selectedCompareRefs.length < 2 && (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Select at least 2
                </span>
              )}
            </div>
          </div>
        )}

        {/* Active Study Output: Flowchart Mode */}
        {activeMode === 'flowchart' && (flowchart || isStreamingThis) && (
          <div
            className="rounded-xl border p-3.5 sm:p-4 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="flex items-center justify-between gap-2 pb-2 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Sugya Flowchart
              </span>
              {isStreamingThis ? (
                <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--accent-emerald)' }}>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Mapping שקלא וטריא...</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onRunMode('flowchart', true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  title="Regenerate flowchart"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            {flowchart ? (
              <SugyaFlowchart data={flowchart} />
            ) : (
              <div className="py-8 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent)' }} />
                <span>Building visual flowchart of the סוגיא...</span>
              </div>
            )}
          </div>
        )}

        {/* Active Study Output: Text Modes */}
        {activeMode !== 'flowchart' && (activeText || isStreamingThis) && (
          <div
            className="rounded-xl border p-3.5 sm:p-4 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="flex items-center justify-between gap-2 pb-2 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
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
                  onClick={() =>
                    onRunMode(
                      activeMode,
                      true,
                      activeMode === 'compare' ? selectedCompareRefs : undefined
                    )
                  }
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
              <BidiMarkdown>{activeText || 'Analyzing...'}</BidiMarkdown>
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
            placeholder="Define phrase in context (e.g. תנא היכא קאי, מאי טעמא)..."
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
            <div
              className="font-hebrew font-bold text-base mb-1"
              dir="rtl"
              style={{ color: 'var(--accent)' }}
            >
              {termResult.term}
            </div>
            <BidiMarkdown>{termResult.definition}</BidiMarkdown>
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
                  <BidiMarkdown>{turn.content || '...'}</BidiMarkdown>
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
