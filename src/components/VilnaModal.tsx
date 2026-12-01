'use client';

import React from 'react';
import { ExternalLink, FileText, X } from 'lucide-react';

interface VilnaModalProps {
  isOpen: boolean;
  refLabel: string;
  hbUrl: string | null;
  onClose: () => void;
}

export function VilnaModal({ isOpen, refLabel, hbUrl, onClose }: VilnaModalProps) {
  if (!isOpen || !hbUrl) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        className="relative z-10 w-full h-full max-w-5xl max-h-[90vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-4 py-3 border-b flex justify-between items-center"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Vilna Layout: {refLabel}
              </h3>
              <p className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Source: HebrewBooks.org
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={hbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Open in Tab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:opacity-70 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 bg-zinc-100">
          <iframe
            src={hbUrl}
            className="w-full h-full border-none"
            title={`Original Vilna Layout for ${refLabel}`}
          />
        </div>
      </div>
    </div>
  );
}
