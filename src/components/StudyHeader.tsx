'use client';

import React, { useState } from 'react';
import {
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  Moon,
  RotateCcw,
  Search,
  ScrollText,
  Sun,
  Coffee,
  Trash2,
  X,
} from 'lucide-react';
import { TextZoom, ThemeMode } from './types';

interface StudyHeaderProps {
  currentRef: string;
  heRef?: string;
  hasPrev: boolean;
  hasNext: boolean;
  isBookmarked: boolean;
  loadingDafYomi: boolean;
  hasHbPdf: boolean;
  theme: ThemeMode;
  textZoom: TextZoom;
  onOpenPicker: () => void;
  onPrevAmud: () => void;
  onNextAmud: () => void;
  onLoadDafYomi: () => void;
  onToggleBookmark: () => void;
  onOpenVilna: () => void;
  onCycleTheme: () => void;
  onCycleZoom: () => void;
  onResetHome: () => void;
  onClearSession: () => void;
}

export function StudyHeader({
  currentRef,
  heRef,
  hasPrev,
  hasNext,
  isBookmarked,
  loadingDafYomi,
  hasHbPdf,
  theme,
  textZoom,
  onOpenPicker,
  onPrevAmud,
  onNextAmud,
  onLoadDafYomi,
  onToggleBookmark,
  onOpenVilna,
  onCycleTheme,
  onCycleZoom,
  onResetHome,
  onClearSession,
}: StudyHeaderProps) {
  const [showHelp, setShowHelp] = useState(false);

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : ScrollText;
  const themeLabel =
    theme === 'parchment' ? 'Parchment' : theme === 'light' ? 'Light' : 'Night';

  return (
    <header
      className="relative z-40 flex-shrink-0 border-b px-2.5 sm:px-4 lg:px-6 py-2 flex items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Brand + Reference Trigger + Amud Nav */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onResetHome}
          className="hidden sm:flex items-center gap-1.5 pr-2 border-r cursor-pointer hover:opacity-80 transition-opacity"
          style={{ borderColor: 'var(--border-subtle)' }}
          title="Return to Berakhot 2a"
        >
          <span className="font-black tracking-tight text-base lg:text-lg" style={{ color: 'var(--text-primary)' }}>
            M<span style={{ color: 'var(--accent)' }}>ai</span>shiv
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenPicker}
          className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border transition-colors min-w-0 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
          title="Jump to Tractate / Daf (⌘K)"
        >
          <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'var(--accent)' }} />
          <span
            className="font-study-en font-semibold text-sm sm:text-base truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {currentRef}
          </span>
          {heRef && (
            <span
              dir="rtl"
              className="hidden md:inline font-hebrew text-sm truncate"
              style={{ color: 'var(--text-muted)' }}
            >
              {heRef}
            </span>
          )}
          <kbd
            className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            ⌘K
          </kbd>
        </button>

        {/* Prev / Next Amud */}
        <div
          className="flex items-center rounded-lg border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onPrevAmud}
            disabled={!hasPrev}
            className="p-1.5 sm:px-2 sm:py-1.5 transition-opacity disabled:opacity-30 cursor-pointer disabled:cursor-default"
            style={{ color: 'var(--text-secondary)' }}
            title="Previous Amud (←)"
            aria-label="Previous Amud"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="w-px h-4" style={{ backgroundColor: 'var(--border-subtle)' }} />
          <button
            type="button"
            onClick={onNextAmud}
            disabled={!hasNext}
            className="p-1.5 sm:px-2 sm:py-1.5 transition-opacity disabled:opacity-30 cursor-pointer disabled:cursor-default"
            style={{ color: 'var(--text-secondary)' }}
            title="Next Amud (→)"
            aria-label="Next Amud"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onLoadDafYomi}
          disabled={loadingDafYomi}
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          title="Jump to Today's Daf Yomi"
        >
          <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>{loadingDafYomi ? 'Loading...' : 'Daf Yomi'}</span>
        </button>
      </div>

      {/* Right: Study Controls */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={onToggleBookmark}
          className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          style={{
            backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'var(--bg-elevated)',
            borderColor: isBookmarked ? 'var(--accent)' : 'var(--border-subtle)',
            color: isBookmarked ? 'var(--accent)' : 'var(--text-secondary)',
          }}
          title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Segment'}
          aria-label="Toggle Bookmark"
        >
          <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
          <span className="hidden xl:inline">{isBookmarked ? 'Saved' : 'Save'}</span>
        </button>

        {hasHbPdf && (
          <button
            type="button"
            onClick={onOpenVilna}
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title="Open Full Tzuras HaDaf (Vilna Layout)"
          >
            <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">Tzuras HaDaf</span>
          </button>
        )}

        <button
          type="button"
          onClick={onCycleZoom}
          className="px-2 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          title={`Font size: ${textZoom.toUpperCase()} (click to cycle)`}
          aria-label="Cycle Font Size"
        >
          <span className="text-[10px]">A</span>
          <span className="text-sm leading-none">A</span>
          <span className="hidden md:inline text-[10px] font-mono ml-1 opacity-75">
            {textZoom.toUpperCase()}
          </span>
        </button>

        <button
          type="button"
          onClick={onCycleTheme}
          className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          title={`Theme: ${themeLabel} (click to switch)`}
          aria-label="Switch Theme"
        >
          <ThemeIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span className="hidden lg:inline">{themeLabel}</span>
        </button>

        <a
          href="https://www.paypal.com/donate/?hosted_button_id=ELNJNFRAVUPQY"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent-emerald-soft)',
            color: 'var(--accent-emerald)',
          }}
          title="Help support API token costs"
        >
          <Coffee className="w-3.5 h-3.5" />
          <span>Support</span>
        </a>

        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          className="p-1.5 rounded-lg border transition-colors cursor-pointer"
          style={{
            backgroundColor: showHelp ? 'var(--accent-soft)' : 'var(--bg-elevated)',
            borderColor: showHelp ? 'var(--accent)' : 'var(--border-subtle)',
            color: showHelp ? 'var(--accent)' : 'var(--text-muted)',
          }}
          title="Study Guide & Shortcuts"
          aria-label="Study Guide and Shortcuts"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Help & Shortcuts Popover */}
      {showHelp && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowHelp(false)}
          />
          <div
            className="absolute right-3 top-14 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border p-4 z-50 shadow-xl text-xs space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-secondary)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-[11px]" style={{ color: 'var(--text-primary)' }}>
                Study Tips & Shortcuts
              </span>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="p-1 rounded hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <ul className="space-y-1.5">
              <li className="flex justify-between">
                <span>Quick jump (e.g. &ldquo;bm 21a&rdquo;)</span>
                <kbd className="font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>⌘K / Ctrl+K</kbd>
              </li>
              <li className="flex justify-between">
                <span>Next / Prev segment</span>
                <kbd className="font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>↓ / ↑ or J / K</kbd>
              </li>
              <li className="flex justify-between">
                <span>Next / Prev amud</span>
                <kbd className="font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>← / →</kbd>
              </li>
              <li className="flex justify-between">
                <span>Deep Explain active segment</span>
                <kbd className="font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>E</kbd>
              </li>
            </ul>
            <div className="pt-2.5 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="font-bold uppercase tracking-wider text-[10px] block" style={{ color: 'var(--text-muted)' }}>
                Session &amp; Reset
              </span>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetHome();
                    setShowHelp(false);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>Reset to Berakhot 2a</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearSession();
                    setShowHelp(false);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Saved Page, History &amp; AI Cache</span>
                </button>
              </div>
            </div>
            <p className="pt-2 border-t text-[11px] leading-relaxed" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              Note: AI explanations and translations are study aids and may contain inaccuracies. Always verify important conclusions against primary sources or with a teacher.
            </p>
          </div>
        </>
      )}
    </header>
  );
}
