'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Minus,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import {
  SefariaCommentary,
  SefariaTextResponse,
  classifyCommentary,
  getCommentarySegmentIndex,
  isDirectPageCommentary,
} from '@/lib/sefaria';
import { parseReferenceInput, toHebrewDaf } from '@/lib/tractates';

interface VilnaModalProps {
  isOpen: boolean;
  refLabel: string;
  data: SefariaTextResponse | null;
  selectedIndex: number;
  hbUrl: string | null;
  onClose: () => void;
  onSelectSegment: (index: number) => void;
}

interface IndexedCommentary {
  comm: SefariaCommentary;
  segmentIndex: number;
}

function sortPageCommentaries(items: SefariaCommentary[]): IndexedCommentary[] {
  return items
    .map((comm) => ({
      comm,
      segmentIndex: getCommentarySegmentIndex(comm) ?? 0,
    }))
    .sort((a, b) => {
      if (a.segmentIndex !== b.segmentIndex) return a.segmentIndex - b.segmentIndex;
      return (a.comm.commentaryNum || 0) - (b.comm.commentaryNum || 0);
    });
}

export function VilnaModal({
  isOpen,
  refLabel,
  data,
  selectedIndex,
  hbUrl,
  onClose,
  onSelectSegment,
}: VilnaModalProps) {
  const [activeSeg, setActiveSeg] = useState(selectedIndex);
  const [scale, setScale] = useState(1);

  const parsed = useMemo(() => parseReferenceInput(data?.ref || refLabel), [data?.ref, refLabel]);
  const isAmudAlef = (parsed?.side ?? 'a') === 'a';

  const { rashiList, tosafotList } = useMemo(() => {
    const comms = (data?.commentary || []).filter(isDirectPageCommentary);
    const rashi = comms.filter((c) => classifyCommentary(c) === 'rashi');
    const tosafot = comms.filter((c) => classifyCommentary(c) === 'tosafot');
    return {
      rashiList: sortPageCommentaries(rashi),
      tosafotList: sortPageCommentaries(tosafot),
    };
  }, [data]);

  if (!isOpen || !data) return null;

  const hebrewTractate = parsed ? `מסכת ${parsed.tractate.he}` : '';
  const hebrewDaf = parsed ? toHebrewDaf(parsed.daf, parsed.side) : '';

  const renderCommentaryColumn = (
    heading: string,
    items: IndexedCommentary[],
    sideLabel: string
  ) => (
    <div className="flex flex-col min-w-0">
      <div
        className="text-center pb-2 mb-3 border-b"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <div
          className="font-hebrew font-bold text-base tracking-wide"
          style={{ color: 'var(--text-primary)' }}
        >
          {heading}
        </div>
        <div
          className="text-[10px] uppercase tracking-widest"
          style={{ color: 'var(--text-muted)' }}
        >
          {sideLabel} ({items.length})
        </div>
      </div>

      {items.length === 0 ? (
        <p
          className="text-xs italic text-center py-6"
          style={{ color: 'var(--text-muted)' }}
        >
          No {sideLabel} on this amud
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map(({ comm, segmentIndex }, idx) => {
            const highlighted = segmentIndex === activeSeg;
            return (
              <div
                key={`${comm.ref}-${idx}`}
                onClick={() => setActiveSeg(segmentIndex)}
                className="rounded-lg px-2 py-1.5 transition-colors cursor-pointer border"
                style={{
                  backgroundColor: highlighted ? 'var(--bg-active)' : 'transparent',
                  borderColor: highlighted ? 'var(--accent)' : 'transparent',
                  fontSize: `${0.875 * scale}rem`,
                }}
              >
                <span
                  className="inline-block text-[9px] font-mono ml-1.5 px-1 rounded align-middle"
                  style={{
                    backgroundColor: highlighted ? 'var(--accent)' : 'var(--bg-muted)',
                    color: highlighted ? '#ffffff' : 'var(--text-muted)',
                  }}
                >
                  {segmentIndex + 1}
                </span>
                <span
                  className="font-hebrew leading-[1.75]"
                  style={{ color: 'var(--text-primary)' }}
                  dangerouslySetInnerHTML={{ __html: comm.he }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // In a classic Vilna Shas, Rashi is on the inner (spine) margin and Tosafot is on the outer margin:
  // Amud Alef (a): Right = Rashi, Center = Gemara, Left = Tosafot
  // Amud Bet  (b): Right = Tosafot, Center = Gemara, Left = Rashi
  const rightColumn = isAmudAlef
    ? renderCommentaryColumn('רש״י', rashiList, 'Rashi')
    : renderCommentaryColumn('תוספות', tosafotList, 'Tosafot');
  const leftColumn = isAmudAlef
    ? renderCommentaryColumn('תוספות', tosafotList, 'Tosafot')
    : renderCommentaryColumn('רש״י', rashiList, 'Rashi');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full h-full max-w-6xl max-h-[92vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-app)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Modal Toolbar */}
        <div
          className="px-3 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 flex-shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Tzuras HaDaf · {data.ref || refLabel}
              </h3>
              <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Click any segment, רש״י, or תוספות to cross-highlight · Seg {activeSeg + 1} selected
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Zoom Controls */}
            <div
              className="flex items-center rounded-lg border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.8, Number((s - 0.1).toFixed(1))))}
                className="p-1.5 hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                title="Decrease page text size"
                aria-label="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span
                className="px-2 text-[11px] font-mono"
                style={{ color: 'var(--text-muted)' }}
              >
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(1))))}
                className="p-1.5 hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                title="Increase page text size"
                aria-label="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectSegment(activeSeg);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Study Seg {activeSeg + 1}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Print or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            {hbUrl && (
              <a
                href={hbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
                title="Open scanned PDF externally on HebrewBooks.org"
              >
                <span className="hidden md:inline">HebrewBooks Scan</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:opacity-70 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close Tzuras HaDaf"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Vilna Page Canvas */}
        <div className="flex-1 overflow-y-auto study-scroll p-3 sm:p-6">
          <div
            dir="rtl"
            className="mx-auto max-w-5xl rounded-xl border-2 shadow-lg p-4 sm:p-8"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Traditional Vilna Running Header */}
            <div
              className="flex items-baseline justify-between pb-3 mb-5 border-b-2"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <span
                className="font-hebrew font-bold text-lg sm:text-xl"
                style={{ color: 'var(--text-primary)' }}
              >
                {hebrewTractate || data.heRef}
              </span>
              <span
                dir="ltr"
                className="font-study-en text-xs sm:text-sm font-semibold uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                {data.ref} · {isAmudAlef ? 'Amud Alef (ע״א)' : 'Amud Bet (ע״ב)'}
              </span>
              <span
                className="font-hebrew font-bold text-xl sm:text-2xl"
                style={{ color: 'var(--accent)' }}
              >
                {hebrewDaf}
              </span>
            </div>

            {/* 3-Column Traditional Vilna Grid (RTL: Right -> Center -> Left) */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.45fr_1fr] gap-5 sm:gap-6 items-start">
              {/* Right Column (Inner on Alef = Rashi; Outer on Bet = Tosafot) */}
              <div className="order-2 md:order-1 md:border-l md:pl-5" style={{ borderColor: 'var(--border-subtle)' }}>
                {rightColumn}
              </div>

              {/* Center Column: Gemara */}
              <div className="order-1 md:order-2">
                <div
                  className="text-center pb-2 mb-3 border-b"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <div
                    className="font-hebrew font-bold text-lg tracking-wide"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    גמרא
                  </div>
                  <div
                    className="text-[10px] uppercase tracking-widest"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Main Text ({data.he.length} segments)
                  </div>
                </div>

                <div className="space-y-2">
                  {data.he.map((line, index) => {
                    const highlighted = index === activeSeg;
                    return (
                      <div
                        key={index}
                        onClick={() => setActiveSeg(index)}
                        className="rounded-lg px-2.5 py-2 transition-colors cursor-pointer border"
                        style={{
                          backgroundColor: highlighted ? 'var(--bg-active)' : 'transparent',
                          borderColor: highlighted ? 'var(--accent)' : 'transparent',
                          fontSize: `${1.15 * scale}rem`,
                        }}
                      >
                        <span
                          className="inline-block text-[10px] font-mono ml-2 px-1.5 py-0.5 rounded align-middle"
                          style={{
                            backgroundColor: highlighted ? 'var(--accent)' : 'var(--bg-muted)',
                            color: highlighted ? '#ffffff' : 'var(--text-muted)',
                          }}
                        >
                          {index + 1}
                        </span>
                        <span
                          className="font-hebrew leading-[1.95]"
                          style={{ color: 'var(--text-primary)' }}
                          dangerouslySetInnerHTML={{ __html: line }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Left Column (Outer on Alef = Tosafot; Inner on Bet = Rashi) */}
              <div className="order-3 md:border-r md:pr-5" style={{ borderColor: 'var(--border-subtle)' }}>
                {leftColumn}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
