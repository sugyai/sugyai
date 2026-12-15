'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  ChevronDown,
  Clock,
  Grid,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  TRACTATES,
  SEDER_ORDER,
  SederName,
  parseReferenceInput,
  findTractate,
  toHebrewDaf,
} from '@/lib/tractates';
import { TractatePerek, fetchTractatePerakim } from '@/lib/sefaria';
import { StudyBookmark } from './types';

interface ReferenceModalProps {
  isOpen: boolean;
  currentRef: string;
  history: string[];
  bookmarks: StudyBookmark[];
  onClose: () => void;
  onNavigate: (ref: string, segmentIndex?: number) => void;
  onRemoveBookmark: (ref: string, segmentIndex: number) => void;
  onClearHistory: () => void;
  onLoadDafYomi: () => void;
}

const HEB_PEREK_NUM = [
  '',
  'פ״א',
  'פ״ב',
  'פ״ג',
  'פ״ד',
  'פ״ה',
  'פ״ו',
  'פ״ז',
  'פ״ח',
  'פ״ט',
  'פ״י',
  'פי״א',
  'פי״ב',
  'פי״ג',
  'פי״ד',
  'פט״ו',
  'פט״ז',
  'פי״ז',
  'פי״ח',
  'פי״ט',
  'פ״כ',
  'פכ״א',
  'פכ״ב',
  'פכ״ג',
  'פכ״ד',
];

function formatPerekLabel(num: number): string {
  return HEB_PEREK_NUM[num] || `פ׳ ${num}`;
}

function buildAmudimInRange(
  startDaf: number,
  startSide: 'a' | 'b',
  endDaf: number,
  endSide: 'a' | 'b'
): Array<{ daf: number; side: 'a' | 'b'; key: string; he: string }> {
  const list: Array<{ daf: number; side: 'a' | 'b'; key: string; he: string }> = [];
  for (let d = startDaf; d <= endDaf; d++) {
    for (const side of ['a', 'b'] as const) {
      if (d === startDaf && startSide === 'b' && side === 'a') continue;
      if (d === endDaf && endSide === 'a' && side === 'b') continue;
      list.push({
        daf: d,
        side,
        key: `${d}${side}`,
        he: toHebrewDaf(d, side),
      });
    }
  }
  return list;
}

export function ReferenceModal({
  isOpen,
  currentRef,
  history,
  bookmarks,
  onClose,
  onNavigate,
  onRemoveBookmark,
  onClearHistory,
  onLoadDafYomi,
}: ReferenceModalProps) {
  const currentParsed = useMemo(() => parseReferenceInput(currentRef), [currentRef]);

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'browse' | 'saved'>('browse');
  const [selectedSeder, setSelectedSeder] = useState<SederName | 'All'>('All');
  const [pickerTractate, setPickerTractate] = useState(
    () => currentParsed?.tractate.en || 'Berakhot'
  );
  const [viewMode, setViewMode] = useState<'perakim' | 'dafim'>('perakim');
  const [perekFilter, setPerekFilter] = useState('');
  const [expandedPerekNum, setExpandedPerekNum] = useState<number | null>(null);
  const [perakimByTractate, setPerakimByTractate] = useState<Record<string, TractatePerek[]>>({});

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const activeTractateInfo = useMemo(
    () => findTractate(pickerTractate) || TRACTATES[0],
    [pickerTractate]
  );

  const supportsPerakim = activeTractateInfo.hasPerakim !== false;

  // Fetch Perakim (Chapters) for the selected tractate from Sefaria's index API
  useEffect(() => {
    if (!isOpen || !supportsPerakim) return;
    const id = activeTractateInfo.id;
    if (Object.prototype.hasOwnProperty.call(perakimByTractate, id)) return;

    let cancelled = false;
    async function loadPerakim() {
      const list = await fetchTractatePerakim(id);
      if (cancelled) return;
      setPerakimByTractate((prev) => ({ ...prev, [id]: list }));
    }

    void loadPerakim();
    return () => {
      cancelled = true;
    };
  }, [isOpen, supportsPerakim, activeTractateInfo.id, perakimByTractate]);

  const parsedQuery = useMemo(() => parseReferenceInput(query), [query]);

  const filteredTractates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TRACTATES.filter((t) => {
      if (selectedSeder !== 'All' && t.seder !== selectedSeder) return false;
      if (!q) return true;
      return (
        t.en.toLowerCase().includes(q) ||
        t.he.includes(q) ||
        t.aliases.some((a) => a.includes(q))
      );
    });
  }, [query, selectedSeder]);

  const hasLoadedPerakim =
    !supportsPerakim ||
    Object.prototype.hasOwnProperty.call(perakimByTractate, activeTractateInfo.id);
  const perakim = useMemo(
    () => (supportsPerakim ? perakimByTractate[activeTractateInfo.id] || [] : []),
    [supportsPerakim, perakimByTractate, activeTractateInfo.id]
  );
  const isLoadingPerakim = supportsPerakim && !hasLoadedPerakim;

  const filteredPerakim = useMemo(() => {
    const q = perekFilter.trim().toLowerCase();
    if (!q) return perakim;
    return perakim.filter((p) => {
      const rangeStr = `${p.startDaf}${p.startSide} ${p.endDaf}${p.endSide} ${toHebrewDaf(
        p.startDaf,
        p.startSide
      )} ${toHebrewDaf(p.endDaf, p.endSide)}`;
      return (
        p.enTitle.toLowerCase().includes(q) ||
        p.heTitle.includes(perekFilter.trim()) ||
        String(p.number) === q ||
        rangeStr.toLowerCase().includes(q)
      );
    });
  }, [perakim, perekFilter]);

  const allAmudim = useMemo(
    () =>
      buildAmudimInRange(
        activeTractateInfo.minDaf ?? 2,
        activeTractateInfo.minSide ?? 'a',
        activeTractateInfo.maxDaf,
        'b'
      ),
    [activeTractateInfo.minDaf, activeTractateInfo.minSide, activeTractateInfo.maxDaf]
  );

  const filteredAllAmudim = useMemo(() => {
    const q = perekFilter.trim().toLowerCase();
    if (!q) return allAmudim;
    return allAmudim.filter(
      (a) => a.key.includes(q) || a.he.includes(perekFilter.trim()) || String(a.daf) === q
    );
  }, [allAmudim, perekFilter]);

  if (!isOpen) return null;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedQuery) {
      onNavigate(parsedQuery.ref);
      onClose();
    }
  };

  const openAmud = (daf: number, side: 'a' | 'b', segmentIndex = 0) => {
    onNavigate(`${activeTractateInfo.en} ${daf}${side}`, segmentIndex);
    onClose();
  };

  const isCurrentAmud = (daf: number, side: 'a' | 'b') =>
    currentParsed?.tractate.id === activeTractateInfo.id &&
    currentParsed.daf === daf &&
    currentParsed.side === side;

  const isCurrentPerek = (p: TractatePerek) => {
    if (currentParsed?.tractate.id !== activeTractateInfo.id) return false;
    const curVal = currentParsed.daf * 2 + (currentParsed.side === 'b' ? 1 : 0);
    const startVal = p.startDaf * 2 + (p.startSide === 'b' ? 1 : 0);
    const endVal = p.endDaf * 2 + (p.endSide === 'b' ? 1 : 0);
    return curVal >= startVal && curVal <= endVal;
  };

  const effectiveViewMode =
    !isLoadingPerakim && perakim.length === 0 ? 'dafim' : viewMode;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/55"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full sm:max-w-2xl h-[min(86vh,700px)] rounded-t-2xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Top Search Input */}
        <form
          onSubmit={handleQuickSubmit}
          className="p-3 sm:p-4 border-b flex items-center gap-2.5 flex-shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Jump directly (e.g. "bm 21a", "Shabbat 31a", "ברכות")...'
            className="flex-1 bg-transparent text-sm sm:text-base outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded hover:opacity-70 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded-md text-xs font-medium border cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            Esc
          </button>
        </form>

        {/* Direct Match Banner */}
        {parsedQuery && (
          <button
            type="button"
            onClick={() => {
              onNavigate(parsedQuery.ref);
              onClose();
            }}
            className="mx-3 mt-3 px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer flex-shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
            }}
          >
            <div>
              <span
                className="text-[10px] font-bold uppercase tracking-wider block"
                style={{ color: 'var(--accent)' }}
              >
                Direct Jump
              </span>
              <span
                className="font-study-en font-semibold text-base"
                style={{ color: 'var(--text-primary)' }}
              >
                {parsedQuery.ref}
              </span>
              <span
                className="font-hebrew text-sm ml-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                ({parsedQuery.tractate.he} {toHebrewDaf(parsedQuery.daf, parsedQuery.side)})
              </span>
            </div>
            <ArrowRight className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </button>
        )}

        {/* Mode Tabs */}
        <div
          className="px-3 sm:px-4 pt-3 flex items-center justify-between gap-2 border-b flex-shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setTab('browse')}
              className="pb-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer"
              style={{
                borderColor: tab === 'browse' ? 'var(--accent)' : 'transparent',
                color: tab === 'browse' ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              Browse Shas
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className="pb-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer"
              style={{
                borderColor: tab === 'saved' ? 'var(--accent)' : 'transparent',
                color: tab === 'saved' ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              Saved &amp; Recent ({bookmarks.length + history.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onLoadDafYomi();
              onClose();
            }}
            className="mb-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--accent)',
            }}
          >
            <Calendar className="w-3 h-3" />
            <span>Daf Yomi</span>
          </button>
        </div>

        {/* Body (non-scrolling flex column in Browse mode to eliminate nested scroll compositing flashes) */}
        {tab === 'browse' ? (
          <div
            className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 sm:p-4 gap-3"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
              {/* Seder Filter Chips */}
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedSeder('All')}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border cursor-pointer"
                  style={{
                    backgroundColor:
                      selectedSeder === 'All' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor:
                      selectedSeder === 'All' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: selectedSeder === 'All' ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  All Sedarim
                </button>
                {SEDER_ORDER.map((seder) => {
                  const short = seder.split(' ')[0];
                  const active = selectedSeder === seder;
                  return (
                    <button
                      key={seder}
                      type="button"
                      onClick={() => setSelectedSeder(seder)}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>

              {/* Tractate Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 flex-shrink-0 overflow-y-auto overscroll-contain study-scroll pr-1">
                {filteredTractates.map((t) => {
                  const active = activeTractateInfo.en === t.en;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setPickerTractate(t.en);
                        setExpandedPerekNum(null);
                        setPerekFilter('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-1"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        <div
                          className="text-xs font-semibold truncate"
                          style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                        >
                          {t.en}
                        </div>
                        <div className="text-[10px] font-hebrew" style={{ color: 'var(--text-muted)' }}>
                          <bdi dir="rtl">
                            {toHebrewDaf(t.minDaf ?? 2, t.minSide ?? 'a')}–{toHebrewDaf(t.maxDaf, 'b')}
                          </bdi>
                        </div>
                      </div>
                      <span
                        className="font-hebrew text-sm flex-shrink-0"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {t.he}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Perek & Daf Navigator */}
              <div
                className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl border p-3 sm:p-3.5 gap-2.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {/* Navigator Header + View Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 min-h-[30px] flex-shrink-0">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="font-study-en font-semibold text-sm sm:text-base"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {activeTractateInfo.en}
                    </span>
                    <span
                      className="font-hebrew text-base font-medium"
                      style={{ color: 'var(--accent)' }}
                    >
                      {activeTractateInfo.he}
                    </span>
                  </div>

                  {perakim.length > 0 ? (
                    <div
                      className="flex p-0.5 rounded-lg border text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('perakim')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                        style={{
                          backgroundColor:
                            effectiveViewMode === 'perakim'
                              ? 'var(--accent-soft)'
                              : 'transparent',
                          color:
                            effectiveViewMode === 'perakim'
                              ? 'var(--accent)'
                              : 'var(--text-muted)',
                        }}
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Perakim ({perakim.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('dafim')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                        style={{
                          backgroundColor:
                            effectiveViewMode === 'dafim'
                              ? 'var(--accent-soft)'
                              : 'transparent',
                          color:
                            effectiveViewMode === 'dafim'
                              ? 'var(--accent)'
                              : 'var(--text-muted)',
                        }}
                      >
                        <Grid className="w-3 h-3" />
                        <span>All Dafim</span>
                      </button>
                    </div>
                  ) : (
                    <div
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <Grid className="w-3 h-3" />
                      <span>All Dafim</span>
                    </div>
                  )}
                </div>

                {/* Filter Perek / Daf Input */}
                <div
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border flex-shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    dir="auto"
                    value={perekFilter}
                    onChange={(e) => setPerekFilter(e.target.value)}
                    placeholder={
                      effectiveViewMode === 'perakim'
                        ? 'Filter by perek name (e.g. אלו מציאות, Metziot) or daf...'
                        : 'Filter by daf (e.g. 21, כ״א)...'
                    }
                    className="flex-1 bg-transparent text-xs outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                  {perekFilter && (
                    <button
                      type="button"
                      onClick={() => setPerekFilter('')}
                      className="p-0.5 hover:opacity-70 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Navigator Content */}
                {isLoadingPerakim ? (
                  <div
                    className="flex-1 min-h-0 space-y-1.5 overflow-hidden pr-1"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div
                      className="flex items-center gap-2 px-3 py-1.5 text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
                      <span>Loading perakim for {activeTractateInfo.en}...</span>
                    </div>
                    {[0, 1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="h-12 rounded-xl border opacity-60"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      />
                    ))}
                  </div>
                ) : effectiveViewMode === 'perakim' ? (
                  <div
                    className="flex-1 min-h-0 space-y-1.5 overflow-y-auto overscroll-contain study-scroll pr-1"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {filteredPerakim.length === 0 ? (
                      <p className="text-xs italic text-center py-6" style={{ color: 'var(--text-muted)' }}>
                        No perakim match &ldquo;{perekFilter}&rdquo;.
                      </p>
                    ) : (
                      filteredPerakim.map((perek) => {
                        const isExpanded = expandedPerekNum === perek.number;
                        const activeHere = isCurrentPerek(perek);
                        const perekAmudim = isExpanded
                          ? buildAmudimInRange(
                              perek.startDaf,
                              perek.startSide,
                              perek.endDaf,
                              perek.endSide
                            )
                          : [];

                        return (
                          <div
                            key={perek.number}
                            className="rounded-xl border overflow-hidden transition-colors"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor:
                                isExpanded || activeHere
                                  ? 'var(--accent)'
                                  : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 px-3 py-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPerekNum(isExpanded ? null : perek.number)
                                }
                                className="flex-1 min-w-0 text-left flex items-center gap-2.5 cursor-pointer"
                              >
                                <span
                                  className="font-hebrew text-xs font-bold px-2 py-0.5 rounded-md flex-shrink-0"
                                  style={{
                                    backgroundColor: activeHere
                                      ? 'var(--accent)'
                                      : 'var(--bg-muted)',
                                    color: activeHere ? '#ffffff' : 'var(--text-secondary)',
                                  }}
                                >
                                  {formatPerekLabel(perek.number)}
                                </span>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline gap-2 flex-wrap">
                                    {perek.heTitle && (
                                      <span
                                        dir="rtl"
                                        className="font-hebrew font-bold text-base leading-tight"
                                        style={{ color: 'var(--text-primary)' }}
                                      >
                                        {perek.heTitle}
                                      </span>
                                    )}
                                    <span
                                      className="font-study-en text-xs truncate"
                                      style={{ color: 'var(--text-secondary)' }}
                                    >
                                      {perek.enTitle}
                                    </span>
                                  </div>
                                  <div
                                    className="text-[11px] font-hebrew mt-0.5"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    <bdi dir="rtl">
                                      {toHebrewDaf(perek.startDaf, perek.startSide)} –{' '}
                                      {toHebrewDaf(perek.endDaf, perek.endSide)}
                                    </bdi>
                                    <span className="font-mono text-[10px] ml-1.5 opacity-75">
                                      ({perek.startDaf}
                                      {perek.startSide}–{perek.endDaf}
                                      {perek.endSide})
                                    </span>
                                  </div>
                                </div>
                              </button>

                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openAmud(
                                      perek.startDaf,
                                      perek.startSide,
                                      perek.startSegmentIndex
                                    )
                                  }
                                  className="px-2 py-1 rounded-md text-[11px] font-semibold transition-opacity hover:opacity-85 cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--accent-soft)',
                                    color: 'var(--accent)',
                                  }}
                                  title={`Jump to start of ${perek.enTitle} (${perek.startRef})`}
                                >
                                  <bdi dir="rtl" className="font-hebrew font-bold">
                                    {toHebrewDaf(perek.startDaf, perek.startSide)}
                                  </bdi>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedPerekNum(isExpanded ? null : perek.number)
                                  }
                                  className="p-1 rounded hover:opacity-75 cursor-pointer"
                                  style={{ color: 'var(--text-muted)' }}
                                  aria-label={`Show dafim in ${perek.enTitle}`}
                                >
                                  <ChevronDown
                                    className={`w-4 h-4 transition-transform duration-200 ${
                                      isExpanded ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Daf & Amud Pill Matrix for this Perek */}
                            {isExpanded && (
                              <div
                                dir="rtl"
                                className="px-3 pb-3 pt-2 border-t grid grid-cols-5 sm:grid-cols-7 gap-1.5"
                                style={{
                                  backgroundColor: 'var(--bg-elevated)',
                                  borderColor: 'var(--border-subtle)',
                                }}
                              >
                                {perekAmudim.map((a) => {
                                  const isStart =
                                    a.daf === perek.startDaf && a.side === perek.startSide;
                                  const isActive = isCurrentAmud(a.daf, a.side);
                                  return (
                                    <button
                                      key={a.key}
                                      type="button"
                                      onClick={() =>
                                        openAmud(
                                          a.daf,
                                          a.side,
                                          isStart ? perek.startSegmentIndex : 0
                                        )
                                      }
                                      className="py-1.5 px-1 rounded-lg border text-center transition-colors cursor-pointer hover:opacity-90 flex flex-col items-center"
                                      style={{
                                        backgroundColor: isActive
                                          ? 'var(--accent)'
                                          : 'var(--bg-surface)',
                                        borderColor: isActive
                                          ? 'var(--accent)'
                                          : 'var(--border-subtle)',
                                        color: isActive ? '#ffffff' : 'var(--text-primary)',
                                      }}
                                      title={`${activeTractateInfo.en} ${a.key}`}
                                    >
                                      <span className="font-hebrew font-bold text-sm leading-tight">
                                        {a.he}
                                      </span>
                                      <span
                                        dir="ltr"
                                        className="font-mono text-[9px] leading-tight opacity-65"
                                      >
                                        {a.key}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  /* All Dafim Matrix View */
                  <div
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain study-scroll pr-1"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div
                      dir="rtl"
                      className="grid grid-cols-5 sm:grid-cols-8 gap-1.5 content-start"
                    >
                      {filteredAllAmudim.map((a) => {
                        const isActive = isCurrentAmud(a.daf, a.side);
                        return (
                          <button
                            key={a.key}
                            type="button"
                            onClick={() => openAmud(a.daf, a.side, 0)}
                            className="py-1.5 px-1 rounded-lg border text-center transition-colors cursor-pointer hover:opacity-90 flex flex-col items-center"
                            style={{
                              backgroundColor: isActive
                                ? 'var(--accent)'
                                : 'var(--bg-surface)',
                              borderColor: isActive
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                              color: isActive ? '#ffffff' : 'var(--text-primary)',
                            }}
                            title={`${activeTractateInfo.en} ${a.key}`}
                          >
                            <span className="font-hebrew font-bold text-sm leading-tight">
                              {a.he}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono text-[9px] leading-tight opacity-65"
                            >
                              {a.key}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
          </div>
        ) : (
          <div
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain study-scroll p-3 sm:p-4 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
            <div className="space-y-4">
              {/* Bookmarks */}
              <div>
                <h4
                  className="text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Bookmark className="w-3 h-3" /> Saved Bookmarks
                </h4>
                {bookmarks.length === 0 ? (
                  <p className="text-xs italic py-2" style={{ color: 'var(--text-muted)' }}>
                    No bookmarks yet. Click Save in the header while reading a segment.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {bookmarks.map((bm) => (
                      <div
                        key={`${bm.ref}-${bm.segmentIndex}`}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(bm.ref, bm.segmentIndex);
                            onClose();
                          }}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                            {bm.ref} · Segment {bm.segmentIndex + 1}
                          </div>
                          <div
                            dir="rtl"
                            className="font-hebrew text-sm truncate"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {bm.preview}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(bm.ref, bm.segmentIndex)}
                          className="p-1.5 rounded hover:opacity-70 cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                          aria-label="Delete bookmark"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent History */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4
                    className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Clock className="w-3 h-3" /> Recent Pages
                  </h4>
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearHistory}
                      className="text-[11px] font-medium hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Clear History
                    </button>
                  )}
                </div>
                {history.length === 0 ? (
                  <p className="text-xs italic py-2" style={{ color: 'var(--text-muted)' }}>
                    Your recent pages will appear here.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {history.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          onNavigate(item);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
