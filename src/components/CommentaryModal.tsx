'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  SefariaCommentary,
  deTransliterate,
  extractDivreiHamaschil,
  getCommentaryTitle,
  stripHtml,
} from '@/lib/sefaria';
import {
  copyCommentaryBundle,
  copyHebrewRich,
  copyMarkdownRich,
  copyRichText,
  markdownToHtml,
  markdownToPlainText,
} from '@/lib/clipboard';
import { BidiMarkdown } from './BidiMarkdown';
import { CommentaryFollowUp } from './CommentaryFollowUp';
import { ChatTurn } from './types';

interface CommentaryModalProps {
  comm: SefariaCommentary | null;
  aiTranslation?: string;
  isTranslating: boolean;
  aiExplanation?: string;
  isExplaining: boolean;
  followUpHistory: ChatTurn[];
  followUpStreaming: boolean;
  onClose: () => void;
  onAiTranslate: (comm: SefariaCommentary) => void;
  onAiExplain: (comm: SefariaCommentary, force?: boolean) => void;
  onAskFollowUp: (comm: SefariaCommentary, question: string) => void;
}

type CopyTarget = 'he' | 'translation' | 'explanation' | 'all';

export function CommentaryModal({
  comm,
  aiTranslation,
  isTranslating,
  aiExplanation,
  isExplaining,
  followUpHistory,
  followUpStreaming,
  onClose,
  onAiTranslate,
  onAiExplain,
  onAskFollowUp,
}: CommentaryModalProps) {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);

  if (!comm) return null;

  const title = getCommentaryTitle(comm);
  const dh = extractDivreiHamaschil(comm.he);
  const hasSefariaEn = Boolean(comm.text && comm.text.length > 0);
  const hasTranslation = hasSefariaEn || Boolean(aiTranslation);

  const runCopy = async (target: CopyTarget, action: () => Promise<boolean>) => {
    const ok = await action();
    if (!ok) return;
    setCopiedTarget(target);
    setTimeout(() => {
      setCopiedTarget((curr) => (curr === target ? null : curr));
    }, 1800);
  };

  const handleCopyTranslation = () => {
    const htmlParts: string[] = [];
    const plainParts: string[] = [];
    if (hasSefariaEn) {
      htmlParts.push(`<div style="margin-bottom:8px;line-height:1.6;">${comm.text}</div>`);
      plainParts.push(stripHtml(comm.text));
    }
    if (aiTranslation) {
      htmlParts.push(markdownToHtml(aiTranslation));
      plainParts.push(markdownToPlainText(aiTranslation));
    }
    return copyRichText(htmlParts.join(''), plainParts.join('\n\n'));
  };

  const renderCopyButton = (
    target: CopyTarget,
    label: string,
    action: () => Promise<boolean>
  ) => {
    const isCopied = copiedTarget === target;
    return (
      <button
        type="button"
        onClick={() => void runCopy(target, action)}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer hover:opacity-85"
        style={{
          backgroundColor: isCopied ? 'var(--accent-emerald-soft)' : 'var(--bg-surface)',
          borderColor: isCopied ? 'var(--accent-emerald)' : 'var(--border-subtle)',
          color: isCopied ? 'var(--accent-emerald)' : 'var(--text-secondary)',
        }}
      >
        {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
        <span>{isCopied ? 'Copied' : label}</span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 lg:p-8">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-6xl max-h-[90vh] lg:h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-6 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 flex-shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3
                className="font-study-en font-semibold text-lg sm:text-xl tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {title}
              </h3>
              {comm.compDate && (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  · c. {comm.compDate[0]} CE
                </span>
              )}
            </div>
            <p className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {comm.ref}
              {comm.heVersionTitle ? ` · ${comm.heVersionTitle}` : ''}
              {comm.heLicense && comm.heLicense !== 'unknown' ? ` (${comm.heLicense})` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {!hasSefariaEn && !aiTranslation && (
              <button
                type="button"
                disabled={isTranslating}
                onClick={() => onAiTranslate(comm)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {isTranslating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isTranslating ? 'Translating...' : 'AI Translate'}</span>
              </button>
            )}

            {!aiExplanation && (
              <button
                type="button"
                disabled={isExplaining}
                onClick={() => onAiExplain(comm)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent-emerald-soft)',
                  color: 'var(--accent-emerald)',
                }}
              >
                {isExplaining ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Lightbulb className="w-3.5 h-3.5" />
                )}
                <span>{isExplaining ? 'Explaining...' : 'AI Explain'}</span>
              </button>
            )}

            {renderCopyButton('all', 'Copy All', () =>
              copyCommentaryBundle({
                title,
                ref: comm.ref,
                heHtml: comm.he,
                sefariaEnHtml: hasSefariaEn ? comm.text : undefined,
                aiTranslation,
                aiExplanation,
              })
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:opacity-70 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close commentary dialog"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Stacked on mobile (< lg), Side-by-Side independent columns on desktop (lg+) */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row">
          {/* Left Pane (Desktop): Original Hebrew/Aramaic Text */}
          <div
            className="lg:w-[42%] lg:flex-shrink-0 lg:border-r lg:overflow-y-auto study-scroll p-4 sm:p-6"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Original Text {dh ? '· ד״ה' : ''}
                </span>
                {renderCopyButton('he', 'Copy Text', () => copyHebrewRich(comm.he))}
              </div>
              <div
                dir="rtl"
                className="font-hebrew text-xl sm:text-2xl leading-[2]"
                style={{ color: 'var(--text-primary)' }}
                dangerouslySetInnerHTML={{ __html: comm.he }}
              />
            </section>
          </div>

          {/* Right Pane (Desktop): Translation, AI Explanation & Follow-Up */}
          <div className="lg:flex-1 lg:overflow-y-auto study-scroll p-4 sm:p-6 space-y-5">
            {!hasTranslation && !isTranslating && !aiExplanation && !isExplaining && (
              <div
                className="rounded-xl border border-dashed p-6 sm:p-8 text-center space-y-3"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Generate a translation or in-depth explanation alongside the original text.
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onAiTranslate(comm)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Translate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAiExplain(comm)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent-emerald-soft)',
                      color: 'var(--accent-emerald)',
                    }}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>AI Explain</span>
                  </button>
                </div>
              </div>
            )}

            {/* Translation Section */}
            {(hasSefariaEn || aiTranslation || isTranslating) && (
              <section
                className="rounded-xl border p-4 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {hasSefariaEn && aiTranslation
                        ? 'Sefaria & AI Translation'
                        : hasSefariaEn
                          ? 'Sefaria Translation'
                          : 'AI Translation'}
                    </span>
                  </div>
                  {hasTranslation &&
                    renderCopyButton('translation', 'Copy Translation', handleCopyTranslation)}
                </div>

                {hasSefariaEn && (
                  <div
                    className="font-study-en text-base sm:text-lg leading-[1.8]"
                    style={{ color: 'var(--text-primary)' }}
                    dangerouslySetInnerHTML={{ __html: deTransliterate(comm.text) }}
                  />
                )}

                {(aiTranslation || isTranslating) && (
                  <div
                    className={`ai-prose text-base sm:text-lg ${
                      hasSefariaEn ? 'pt-3 border-t' : ''
                    }`}
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <BidiMarkdown>{aiTranslation || 'Translating...'}</BidiMarkdown>
                  </div>
                )}
              </section>
            )}

            {/* AI Explanation Section */}
            {(aiExplanation || isExplaining) && (
              <section
                className="rounded-xl border p-4 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div
                    className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                    style={{ color: 'var(--accent-emerald)' }}
                  >
                    {isExplaining ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Lightbulb className="w-3.5 h-3.5" />
                    )}
                    <span>AI Explanation</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {aiExplanation &&
                      !isExplaining &&
                      renderCopyButton('explanation', 'Copy Explanation', () =>
                        copyMarkdownRich(aiExplanation)
                      )}
                    {!isExplaining && (
                      <button
                        type="button"
                        onClick={() => onAiExplain(comm, true)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium hover:opacity-80 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                        title="Regenerate explanation"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="ai-prose text-base sm:text-lg">
                  <BidiMarkdown>{aiExplanation || 'Analyzing commentary...'}</BidiMarkdown>
                </div>

                {aiExplanation && !isExplaining && (
                  <CommentaryFollowUp
                    commRef={comm.ref}
                    history={followUpHistory}
                    isStreaming={followUpStreaming}
                    onAsk={(q) => onAskFollowUp(comm, q)}
                  />
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
