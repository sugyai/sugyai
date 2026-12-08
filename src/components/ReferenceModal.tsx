'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Bookmark,
  Calendar,
  Clock,
  Search,
  Trash2,
  X,
  ArrowRight,
} from 'lucide-react';
import {
  TRACTATES,
  SEDER_ORDER,
  SederName,
  parseReferenceInput,
  findTractate,
  toHebrewDaf,
} from '@/lib/tractates';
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
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'browse' | 'saved'>('browse');
  const [selectedSeder, setSelectedSeder] = useState<SederName | 'All'>('All');
  const [pickerTractate, setPickerTractate] = useState(() => {
    const parsed = parseReferenceInput(currentRef);
    return parsed?.tractate.en || 'Berakhot';
  });
  const [pickerDaf, setPickerDaf] = useState(() => {
    const parsed = parseReferenceInput(currentRef);
    return String(parsed?.daf || 2);
  });
  const [pickerSide, setPickerSide] = useState<'a' | 'b'>(() => {
    const parsed = parseReferenceInput(currentRef);
    return parsed?.side || 'a';
  });
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [isOpen]);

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

  const activeTractateInfo = useMemo(
    () => findTractate(pickerTractate) || TRACTATES[0],
    [pickerTractate]
  );

  const amudOptions = useMemo(() => {
    const opts: Array<{ value: string; daf: number; side: 'a' | 'b'; label: string }> = [];
    for (let d = 2; d <= activeTractateInfo.maxDaf; d++) {
      for (const side of ['a', 'b'] as const) {
        const he = toHebrewDaf(d, side);
        opts.push({
          value: `${d}${side}`,
          daf: d,
          side,
          label: `${he}  (${d}${side})`,
        });
      }
    }
    return opts;
  }, [activeTractateInfo.maxDaf]);

  if (!isOpen) return null;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (parsedQuery) {
      onNavigate(parsedQuery.ref);
      onClose();
      return;
    }

    const dafNum = parseInt(pickerDaf, 10);
    if (Number.isNaN(dafNum) || dafNum < 2 || dafNum > activeTractateInfo.maxDaf) {
      setValidationError(
        `${activeTractateInfo.en} runs from daf 2a to ${activeTractateInfo.maxDaf}b.`
      );
      return;
    }

    onNavigate(`${activeTractateInfo.en} ${dafNum}${pickerSide}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full sm:max-w-xl max-h-[88vh] rounded-t-2xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Top Search Input */}
        <form
          onSubmit={handleQuickSubmit}
          className="p-3 sm:p-4 border-b flex items-center gap-2.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setValidationError(null);
            }}
            placeholder='Type reference (e.g. "bm 21a", "Shabbat 31a", "ברכות")...'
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
            className="mx-3 mt-3 px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
            }}
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: 'var(--accent)' }}>
                Direct Jump
              </span>
              <span className="font-study-en font-semibold text-base" style={{ color: 'var(--text-primary)' }}>
                {parsedQuery.ref}
              </span>
              <span className="font-hebrew text-sm ml-2" style={{ color: 'var(--text-secondary)' }}>
                ({parsedQuery.tractate.he})
              </span>
            </div>
            <ArrowRight className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </button>
        )}

        {/* Mode Tabs */}
        <div
          className="px-3 sm:px-4 pt-3 flex items-center justify-between gap-2 border-b"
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
              Saved & Recent ({bookmarks.length + history.length})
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto study-scroll p-3 sm:p-4 space-y-4">
          {tab === 'browse' ? (
            <>
              {/* Seder Filter Chips */}
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide pb-1">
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
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-52 overflow-y-auto study-scroll pr-1">
                {filteredTractates.map((t) => {
                  const active = activeTractateInfo.en === t.en;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setPickerTractate(t.en);
                        const currentDafNum = parseInt(pickerDaf, 10);
                        if (Number.isNaN(currentDafNum) || currentDafNum < 2 || currentDafNum > t.maxDaf) {
                          setPickerDaf('2');
                          setPickerSide('a');
                        }
                        setValidationError(null);
                      }}
                      className="px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-1"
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
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          2a–{t.maxDaf}b
                        </div>
                      </div>
                      <span className="font-hebrew text-sm flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
                        {t.he}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Traditional Hebrew Daf & Amud Selector */}
              <div
                className="p-3 rounded-xl border space-y-3"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {activeTractateInfo.en}{' '}
                    <span className="font-hebrew font-medium" style={{ color: 'var(--text-secondary)' }}>
                      ({activeTractateInfo.he})
                    </span>
                  </span>
                  <span className="font-hebrew text-xs" style={{ color: 'var(--text-muted)' }}>
                    <bdi dir="rtl">
                      {toHebrewDaf(2, 'a')} – {toHebrewDaf(activeTractateInfo.maxDaf, 'b')}
                    </bdi>
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="daf-amud-select"
                    className="text-[10px] font-bold uppercase tracking-wider block mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Daf &amp; Amud (דף ועמוד)
                  </label>
                  <select
                    id="daf-amud-select"
                    value={`${pickerDaf || '2'}${pickerSide}`}
                    onChange={(e) => {
                      const match = e.target.value.match(/^(\d+)([ab])$/);
                      if (match) {
                        setPickerDaf(match[1]);
                        setPickerSide(match[2] as 'a' | 'b');
                        setValidationError(null);
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border text-base font-hebrew font-semibold outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {amudOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {validationError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {validationError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleQuickSubmit}
                  className="w-full py-2.5 rounded-lg text-sm font-bold text-white transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Open {activeTractateInfo.en}{' '}
                  <bdi dir="rtl" className="font-hebrew font-bold mx-0.5">
                    {toHebrewDaf(parseInt(pickerDaf, 10) || 2, pickerSide)}
                  </bdi>{' '}
                  ({pickerDaf || '2'}
                  {pickerSide})
                </button>
              </div>
            </>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}
