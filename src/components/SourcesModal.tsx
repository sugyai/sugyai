'use client';

import React, { useMemo } from 'react';
import { BookOpen, ExternalLink, Scale, X } from 'lucide-react';
import {
  SefariaTextResponse,
  getCommentaryTitle,
  getLicenseUrl,
  getSefariaPageUrl,
  isDirectPageCommentary,
} from '@/lib/sefaria';

interface SourcesModalProps {
  isOpen: boolean;
  data: SefariaTextResponse | null;
  currentRef: string;
  onClose: () => void;
}

interface CommentaryLicenseEntry {
  title: string;
  heVersion?: string;
  heLicense?: string;
  enVersion?: string;
  enLicense?: string;
}

function LicenseBadge({ license }: { license?: string }) {
  if (!license) return null;
  const label = license === 'unknown' ? 'Unverified (treated as CC-BY-NC)' : license;
  const url = getLicenseUrl(license);

  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border hover:opacity-80"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--accent)',
        }}
      >
        <span>{label}</span>
        <ExternalLink className="w-2.5 h-2.5" />
      </a>
    );
  }

  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-muted)',
      }}
    >
      {label}
    </span>
  );
}

export function SourcesModal({ isOpen, data, currentRef, onClose }: SourcesModalProps) {
  const commentarySources = useMemo(() => {
    const comms = (data?.commentary || []).filter(isDirectPageCommentary);
    const map = new Map<string, CommentaryLicenseEntry>();
    for (const c of comms) {
      const title = getCommentaryTitle(c);
      if (!map.has(title)) {
        map.set(title, {
          title,
          heVersion: c.heVersionTitle,
          heLicense: c.heLicense,
          enVersion: c.text ? c.versionTitle : undefined,
          enLicense: c.text ? c.license : undefined,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
  }, [data]);

  if (!isOpen) return null;

  const pageRef = data?.ref || currentRef;
  const sefariaUrl = getSefariaPageUrl(pageRef);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-2xl max-h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-6 py-3.5 border-b flex items-center justify-between gap-3 flex-shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <Scale className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="font-study-en font-semibold text-base sm:text-lg" style={{ color: 'var(--text-primary)' }}>
                Sources &amp; Licensing
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Attribution for {pageRef}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:opacity-70 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close sources modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto study-scroll p-4 sm:p-6 space-y-5 text-xs sm:text-sm">
          {/* Powered by Sefaria */}
          <section
            className="rounded-xl border p-4 space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                  Source Texts Provided by Sefaria
                </span>
              </div>
              <a
                href={sefariaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
                style={{ color: 'var(--accent)' }}
              >
                <span>View {pageRef} on Sefaria</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Source texts and commentary link alignments are retrieved live from the{' '}
              <a
                href="https://www.sefaria.org"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
                style={{ color: 'var(--accent)' }}
              >
                Sefaria Library
              </a>{' '}
              (links dataset licensed under{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
                style={{ color: 'var(--accent)' }}
              >
                CC-BY 4.0
              </a>
              ). Maishiv is an independent, non-commercial educational study tool and is not officially affiliated with or endorsed by Sefaria.
            </p>
          </section>

          {/* Main Page Text Editions */}
          {data && (
            <section className="space-y-2.5">
              <h4
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Main Text Editions ({pageRef})
              </h4>
              <div
                className="rounded-xl border divide-y"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="p-3 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="font-semibold text-xs" style={{ color: 'var(--text-primary)' }}>
                      Hebrew / Aramaic
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {data.heVersionTitle || 'Sefaria Hebrew Edition'}
                    </div>
                  </div>
                  <LicenseBadge license={data.heLicense} />
                </div>

                <div className="p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <div className="font-semibold text-xs" style={{ color: 'var(--text-primary)' }}>
                        English Translation
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {data.versionTitle || 'Sefaria English Edition'}
                      </div>
                    </div>
                    <LicenseBadge license={data.license} />
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Display adaptation: select italicized transliterations (e.g., <em>Mishna</em>, <em>Gemara</em>) are rendered inline in original Hebrew/Aramaic script for readability.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Commentaries on Current Page */}
          {commentarySources.length > 0 && (
            <section className="space-y-2.5">
              <h4
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Commentaries Loaded on {pageRef} ({commentarySources.length})
              </h4>
              <div
                className="rounded-xl border divide-y max-h-60 overflow-y-auto study-scroll"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {commentarySources.map((item) => (
                  <div
                    key={item.title}
                    className="px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-xs" style={{ color: 'var(--text-primary)' }}>
                        {item.title}
                      </div>
                      {item.heVersion && (
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {item.heVersion}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.heLicense && (
                        <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          <span>HE:</span>
                          <LicenseBadge license={item.heLicense} />
                        </span>
                      )}
                      {item.enLicense && (
                        <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          <span>EN:</span>
                          <LicenseBadge license={item.enLicense} />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Non-Commercial & AI Disclaimer */}
          <p
            className="text-[11px] leading-relaxed pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            Maishiv is provided free for personal, non-commercial study. AI translations, flowcharts, and explanations are generated on demand as study aids and are not authoritative halakhic rulings.
          </p>
        </div>
      </div>
    </div>
  );
}
