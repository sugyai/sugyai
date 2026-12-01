'use client';

import React, { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import {
  CommentaryCategory,
  SefariaCommentary,
  classifyCommentary,
  deTransliterate,
  extractDivreiHamaschil,
  getCommentaryTitle,
} from '@/lib/sefaria';
import { FocusedPanel, TextZoom } from './types';

type FilterKind = 'all' | 'rashi' | 'tosafot' | 'rishonim' | 'acharonim' | 'english';

interface CommentaryPaneProps {
  commentaries: SefariaCommentary[];
  textZoom: TextZoom;
  focusedPanel: FocusedPanel;
  aiTranslations: Record<string, string>;
  translatingRefs: Record<string, boolean>;
  aiExplanations: Record<string, string>;
  explainingRefs: Record<string, boolean>;
  className?: string;
  onToggleFocus: () => void;
  onFocusClick: () => void;
  onAiTranslate: (comm: SefariaCommentary) => void;
  onAiExplain: (comm: SefariaCommentary, force?: boolean) => void;
}

const FILTER_OPTIONS: Array<{ id: FilterKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'rashi', label: 'Rashi' },
  { id: 'tosafot', label: 'Tosafot' },
  { id: 'rishonim', label: 'Rishonim' },
  { id: 'acharonim', label: 'Acharonim' },
  { id: 'english', label: 'English' },
];

export function CommentaryPane({
  commentaries,
  textZoom,
  focusedPanel,
  aiTranslations,
  translatingRefs,
  aiExplanations,
  explainingRefs,
  className = '',
  onToggleFocus,
  onFocusClick,
  onAiTranslate,
  onAiExplain,
}: CommentaryPaneProps) {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [expandedRefs, setExpandedRefs] = useState<Record<string, boolean>>({});

  const counts = useMemo(() => {
    const map: Record<FilterKind, number> = {
      all: commentaries.length,
      rashi: 0,
      tosafot: 0,
      rishonim: 0,
      acharonim: 0,
      english: 0,
    };
    for (const c of commentaries) {
      const cat: CommentaryCategory = classifyCommentary(c);
      if (cat === 'rashi') {
        map.rashi += 1;
        map.rishonim += 1;
      } else if (cat === 'tosafot') {
        map.tosafot += 1;
        map.rishonim += 1;
      } else if (cat === 'rishonim') {
        map.rishonim += 1;
      } else if (cat === 'acharonim') {
        map.acharonim += 1;
      }
      if (c.text && c.text.length > 0) {
        map.english += 1;
      }
    }
    return map;
  }, [commentaries]);

  const filtered = useMemo(() => {
    return commentaries.filter((c) => {
      if (filter === 'all') return true;
      if (filter === 'english') return Boolean(c.text && c.text.length > 0);
      const cat = classifyCommentary(c);
      if (filter === 'rishonim') {
        return cat === 'rishonim' || cat === 'rashi' || cat === 'tosafot';
      }
      return cat === filter;
    });
  }, [commentaries, filter]);

  const anyExpanded = filtered.some((c) => expandedRefs[c.ref]);

  const toggleExpandAll = () => {
    if (anyExpanded) {
      setExpandedRefs({});
    } else {
      const next: Record<string, boolean> = {};
      for (const c of filtered) next[c.ref] = true;
      setExpandedRefs(next);
    }
  };

  const heSizeClass =
    textZoom === 'sm' ? 'text-base' : textZoom === 'md' ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl';
  const enSizeClass =
    textZoom === 'sm' ? 'text-sm' : textZoom === 'md' ? 'text-base' : 'text-lg';

  return (
    <section
      className={`flex flex-col min-h-0 transition-all duration-300 ${className}`}
      style={{ backgroundColor: 'var(--bg-app)' }}
      onClick={onFocusClick}
    >
      {/* Pane Header */}
      <div
        className="px-4 py-2.5 border-b flex-shrink-0 flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <h2
          className="text-[11px] font-bold uppercase tracking-widest"
          style={{ color: 'var(--text-muted)' }}
        >
          Commentaries ({filtered.length})
        </h2>
        <div className="flex items-center gap-1">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpandAll();
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer hover:opacity-80"
              style={{ color: 'var(--text-secondary)' }}
              title={anyExpanded ? 'Collapse All' : 'Expand All'}
            >
              {anyExpanded ? (
                <ChevronsDownUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronsUpDown className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{anyExpanded ? 'Collapse' : 'Expand'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFocus();
            }}
            className="hidden lg:inline-flex p-1.5 rounded hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            title={focusedPanel === 'commentary' ? 'Restore Split Layout' : 'Focus Commentaries'}
          >
            {focusedPanel === 'commentary' ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      {commentaries.length > 0 && (
        <div
          className="px-3 py-2 border-b flex gap-1.5 overflow-x-auto scrollbar-hide flex-shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {FILTER_OPTIONS.map(({ id, label }) => {
            if (id !== 'all' && counts[id] === 0) return null;
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {label} <span className="opacity-70">({counts[id]})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Commentary Cards */}
      <div className="flex-1 overflow-y-auto study-scroll p-3 sm:p-4 space-y-2.5">
        {filtered.length > 0 ? (
          filtered.map((comm) => {
            const isExpanded = Boolean(expandedRefs[comm.ref]);
            const dh = extractDivreiHamaschil(comm.he);
            const title = getCommentaryTitle(comm);
            const hasEnglish = Boolean(comm.text && comm.text.length > 0);
            const hasAi = Boolean(aiTranslations[comm.ref]);
            const isTranslating = Boolean(translatingRefs[comm.ref]);
            const hasExplanation = Boolean(aiExplanations[comm.ref]);
            const isExplaining = Boolean(explainingRefs[comm.ref]);

            return (
              <article
                key={comm.ref}
                className="rounded-xl border transition-all overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: isExpanded ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {/* Card Header (separate interactive controls, no nested buttons) */}
                <div
                  className="flex items-start justify-between gap-2 p-3 sm:p-3.5"
                  style={{
                    backgroundColor: isExpanded ? 'var(--bg-elevated)' : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRefs((prev) => ({ ...prev, [comm.ref]: !prev[comm.ref] }))
                    }
                    className="flex-1 min-w-0 text-left flex flex-col gap-1 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs font-extrabold uppercase tracking-wider"
                        style={{ color: 'var(--accent)' }}
                      >
                        {title}
                      </span>
                      {comm.compDate && (
                        <span
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: 'var(--bg-muted)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          c. {comm.compDate[0]} CE
                        </span>
                      )}
                      {hasEnglish && (
                        <span
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: 'var(--accent-emerald-soft)',
                            color: 'var(--accent-emerald)',
                          }}
                        >
                          EN
                        </span>
                      )}
                    </div>
                    {dh && (
                      <div
                        dir="rtl"
                        className="font-hebrew font-bold text-base leading-snug w-full text-right"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {dh}
                      </div>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5 flex-shrink-0 pt-0.5 flex-wrap justify-end">
                    {!hasEnglish && !hasAi && (
                      <button
                        type="button"
                        disabled={isTranslating}
                        onClick={() => {
                          setExpandedRefs((prev) => ({ ...prev, [comm.ref]: true }));
                          onAiTranslate(comm);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                        }}
                        title="Translate commentary with AI"
                      >
                        {isTranslating ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{isTranslating ? 'Translating' : 'Translate'}</span>
                      </button>
                    )}

                    {!hasExplanation && (
                      <button
                        type="button"
                        disabled={isExplaining}
                        onClick={() => {
                          setExpandedRefs((prev) => ({ ...prev, [comm.ref]: true }));
                          onAiExplain(comm);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--accent-emerald-soft)',
                          borderColor: 'var(--accent-emerald)',
                          color: 'var(--accent-emerald)',
                        }}
                        title="Explain commentary in context of the Gemara"
                      >
                        {isExplaining ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Lightbulb className="w-3 h-3" />
                        )}
                        <span>{isExplaining ? 'Explaining' : 'Explain'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRefs((prev) => ({ ...prev, [comm.ref]: !prev[comm.ref] }))
                      }
                      className="p-1 rounded hover:opacity-75 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={isExpanded ? 'Collapse commentary' : 'Expand commentary'}
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Expanded Body */}
                {isExpanded && (
                  <div
                    className="px-3.5 sm:px-5 pb-4 pt-3 border-t space-y-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div
                      dir="rtl"
                      className={`font-hebrew leading-loose ${heSizeClass}`}
                      style={{ color: 'var(--text-primary)' }}
                      dangerouslySetInnerHTML={{ __html: comm.he }}
                    />

                    {hasEnglish && (
                      <div
                        className={`font-study-en leading-relaxed pt-3 border-t ${enSizeClass}`}
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                        dangerouslySetInnerHTML={{ __html: deTransliterate(comm.text) }}
                      />
                    )}

                    {hasAi && (
                      <div
                        className={`p-3.5 rounded-xl border ai-prose ${enSizeClass}`}
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <div
                          className="text-[10px] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>AI Translation</span>
                        </div>
                        <ReactMarkdown>{aiTranslations[comm.ref]}</ReactMarkdown>
                      </div>
                    )}

                    {(hasExplanation || isExplaining) && (
                      <div
                        className={`p-3.5 rounded-xl border ai-prose ${enSizeClass}`}
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--accent-emerald)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div
                            className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
                            style={{ color: 'var(--accent-emerald)' }}
                          >
                            {isExplaining ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Lightbulb className="w-3 h-3" />
                            )}
                            <span>AI Explanation</span>
                          </div>
                          {!isExplaining && (
                            <button
                              type="button"
                              onClick={() => onAiExplain(comm, true)}
                              className="inline-flex items-center gap-1 text-[10px] font-medium hover:opacity-80 cursor-pointer"
                              style={{ color: 'var(--text-muted)' }}
                              title="Regenerate explanation"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Refresh</span>
                            </button>
                          )}
                        </div>
                        <ReactMarkdown>
                          {aiExplanations[comm.ref] || 'Analyzing commentary...'}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        ) : (
          <div className="py-16 text-center flex flex-col items-center gap-2.5">
            <ScrollText className="w-8 h-8 opacity-30" style={{ color: 'var(--text-muted)' }} />
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              {commentaries.length === 0
                ? 'No commentaries for this segment'
                : 'No commentaries match this filter'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
