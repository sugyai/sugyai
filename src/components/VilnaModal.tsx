'use client';

import React, { useMemo, useRef, useState } from 'react';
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

  const gemaraRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const rashiRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const tosafotRefs = useRef<Record<number, HTMLDivElement | null>>({});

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

  const rashiMatchCount = useMemo(
    () => rashiList.filter((i) => i.segmentIndex === activeSeg).length,
    [rashiList, activeSeg]
  );
  const tosafotMatchCount = useMemo(
    () => tosafotList.filter((i) => i.segmentIndex === activeSeg).length,
    [tosafotList, activeSeg]
  );

  if (!isOpen || !data) return null;

  const hebrewTractate = parsed ? `מסכת ${parsed.tractate.he}` : '';
  const hebrewDaf = parsed ? toHebrewDaf(parsed.daf, parsed.side) : '';

  const selectAndGlide = (
    segIndex: number,
    source: 'gemara' | 'rashi' | 'tosafot'
  ) => {
    setActiveSeg(segIndex);
    requestAnimationFrame(() => {
      if (source !== 'gemara') {
        gemaraRefs.current[segIndex]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
      if (source !== 'rashi') {
        rashiRefs.current[segIndex]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
      if (source !== 'tosafot') {
        tosafotRefs.current[segIndex]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    });
  };

  const renderCommentaryColumn = (
    heading: string,
    items: IndexedCommentary[],
    sideLabel: string,
    kind: 'rashi' | 'tosafot',
    matchCount: number
  ) => {
    const refMap = kind === 'rashi' ? rashiRefs : tosafotRefs;
    const seenSegments = new Set<number>();

    return (
      <div className="flex flex-col min-w-0 md:h-full md:min-h-0">
        {/* Sticky Column Header with Active Match Indicator */}
        <div
          className="text-center pb-2.5 mb-2 border-b flex-shrink-0"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <div
            className="font-hebrew font-bold text-base tracking-wide"
            style={{ color: 'var(--text-primary)' }}
          >
            {heading}
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-0.5 flex-wrap">
            <span
              className="text-[10px] uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {sideLabel} ({items.length})
            </span>
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
              style={{
                backgroundColor: matchCount > 0 ? 'var(--accent-soft)' : 'var(--bg-muted)',
                color: matchCount > 0 ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {matchCount > 0
                ? `${matchCount} on Seg ${activeSeg + 1}`
                : `None on Seg ${activeSeg + 1}`}
            </span>
          </div>
        </div>

        {/* Independent Scrollable Column */}
        <div className="md:flex-1 md:overflow-y-auto study-scroll pl-1">
          {items.length === 0 ? (
            <p
              className="text-xs italic text-center py-6"
              style={{ color: 'var(--text-muted)' }}
            >
              No {sideLabel} on this amud
            </p>
          ) : (
            <div className="space-y-2.5 pb-4">
              {items.map(({ comm, segmentIndex }, idx) => {
                const highlighted = segmentIndex === activeSeg;
                const isFirstForSegment = !seenSegments.has(segmentIndex);
                seenSegments.add(segmentIndex);

                return (
                  <div
                    key={`${comm.ref}-${idx}`}
                    ref={(el) => {
                      if (isFirstForSegment) {
                        refMap.current[segmentIndex] = el;
                      }
                    }}
                    onClick={() => selectAndGlide(segmentIndex, kind)}
                    className="rounded-lg px-2.5 py-2 transition-colors cursor-pointer border"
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
      </div>
    );
  };

  // Classic Vilna Shas margin order:
  // Amud Alef (a): Right = Rashi, Center = Gemara, Left = Tosafot
  // Amud Bet  (b): Right = Tosafot, Center = Gemara, Left = Rashi
  const rightColumn = isAmudAlef
    ? renderCommentaryColumn('רש״י', rashiList, 'Rashi', 'rashi', rashiMatchCount)
    : renderCommentaryColumn('תוספות', tosafotList, 'Tosafot', 'tosafot', tosafotMatchCount);
  const leftColumn = isAmudAlef
    ? renderCommentaryColumn('תוספות', tosafotList, 'Tosafot', 'tosafot', tosafotMatchCount)
    : renderCommentaryColumn('רש״י', rashiList, 'Rashi', 'rashi', rashiMatchCount);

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
                Click any segment, רש״י, or תוספות to auto-scroll &amp; highlight · Seg {activeSeg + 1}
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

        {/* Vilna Page Frame (Independent 3-Column Scroll on Desktop, Stacked Scroll on Mobile) */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden p-2.5 sm:p-4">
          <div
            dir="rtl"
            className="mx-auto max-w-5xl md:h-full rounded-xl border-2 shadow-lg p-4 sm:p-6 flex flex-col min-h-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Traditional Vilna Running Header */}
            <div
              className="flex items-baseline justify-between pb-3 mb-4 border-b-2 flex-shrink-0"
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

            {/* 3-Column Traditional Vilna Grid with Independent Column Scrolling */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.45fr_1fr] gap-5 flex-1 md:min-h-0">
              {/* Right Column */}
              <div
                className="order-2 md:order-1 md:border-l md:pl-4 md:h-full md:min-h-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {rightColumn}
              </div>

              {/* Center Column: Gemara */}
              <div className="order-1 md:order-2 flex flex-col min-w-0 md:h-full md:min-h-0">
                <div
                  className="text-center pb-2.5 mb-2 border-b flex-shrink-0"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <div
                    className="font-hebrew font-bold text-lg tracking-wide"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    גמרא
                  </div>
                  <div
                    className="text-[10px] uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Main Text ({data.he.length} segments)
                  </div>
                </div>

                <div className="md:flex-1 md:overflow-y-auto study-scroll pl-1 space-y-2 pb-4">
                  {data.he.map((line, index) => {
                    const highlighted = index === activeSeg;
                    return (
                      <div
                        key={index}
                        ref={(el) => {
                          gemaraRefs.current[index] = el;
                        }}
                        onClick={() => selectAndGlide(index, 'gemara')}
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

              {/* Left Column */}
              <div
                className="order-3 md:border-r md:pr-4 md:h-full md:min-h-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {leftColumn}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
