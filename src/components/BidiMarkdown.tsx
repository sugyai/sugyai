'use client';

import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';

// Matches Hebrew/Aramaic runs with niqqud/cantillation and internal Hebrew punctuation:
// - Allows internal quotes/geresh/gershayim (רש"י, ש"ס, ד"ה, תוס') without swallowing outer ASCII quotes
// - Keeps ":" between Hebrew words and ", " inside multi-word Hebrew quotes in one RTL span
// - Keeps single-word English lists (e.g. "משנה, גמרא") separate so they stay in LTR order
const HEB_CHAR = '[\\u0590-\\u05FF\\u0591-\\u05C7]';
const HEB_WORD = `[\\u0590-\\u05FF](?:${HEB_CHAR}|['"״׳־-](?=${HEB_CHAR}))*['׳]?`;
const HEB_CLAUSE = `(?:${HEB_WORD})(?:(?:\\s+|:\\s+)(?:${HEB_WORD}))*`;
const HEBREW_RUN_REGEX = new RegExp(
  `((?:${HEB_WORD})(?:\\s+(?:${HEB_WORD}))+(?:(?:,\\s+|:\\s+)(?:${HEB_CLAUSE}))*|${HEB_CLAUSE})`,
  'g'
);

const LRM = '\u200E';

function extractPlainText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node) && node.props.children) {
    return extractPlainText(node.props.children);
  }
  return '';
}

function isHebrewDominant(node: React.ReactNode): boolean {
  const text = extractPlainText(node);
  const hebrewCount = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const latinCount = (text.match(/[A-Za-z]/g) || []).length;
  return hebrewCount > 0 && hebrewCount >= latinCount;
}

function isolateHebrewInString(text: string): React.ReactNode {
  if (!/[\u0590-\u05FF]/.test(text)) return text;

  const parts = text.split(HEBREW_RUN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/[\u0590-\u05FF]/.test(part)) {
      const leading = part.match(/^\s+/)?.[0] || '';
      const trailing = part.match(/\s+$/)?.[0] || '';
      const core = part.trim();
      const wordCount = core.split(/\s+/).length;
      const noWrapClass = wordCount <= 3 ? ' whitespace-nowrap' : '';
      return (
        <React.Fragment key={idx}>
          {leading}
          {LRM}
          <bdi dir="rtl" className={`hebrew-term${noWrapClass}`}>
            {core}
          </bdi>
          {LRM}
          {trailing}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isolateChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === 'string') {
      return isolateHebrewInString(child);
    }
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && child.props.children) {
      return React.cloneElement(child, {
        ...child.props,
        children: isolateChildren(child.props.children),
      });
    }
    return child;
  });
}

const bidiComponents: Components = {
  p: ({ children, ...props }) => {
    if (isHebrewDominant(children)) {
      return (
        <p dir="rtl" className="font-hebrew text-right" {...props}>
          {children}
        </p>
      );
    }
    return (
      <p dir="ltr" {...props}>
        {isolateChildren(children)}
      </p>
    );
  },
  li: ({ children, ...props }) => (
    <li dir="ltr" {...props}>
      {isolateChildren(children)}
    </li>
  ),
  blockquote: ({ children, ...props }) => {
    if (isHebrewDominant(children)) {
      return (
        <blockquote dir="rtl" className="hebrew-blockquote" {...props}>
          {children}
        </blockquote>
      );
    }
    return (
      <blockquote dir="ltr" {...props}>
        {isolateChildren(children)}
      </blockquote>
    );
  },
  strong: ({ children, ...props }) => <strong {...props}>{isolateChildren(children)}</strong>,
  em: ({ children, ...props }) => <em {...props}>{isolateChildren(children)}</em>,
  h1: ({ children, ...props }) => (
    <h1 dir="ltr" {...props}>
      {isolateChildren(children)}
    </h1>
  ),
  h2: ({ children, ...props }) => (
    <h2 dir="ltr" {...props}>
      {isolateChildren(children)}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3 dir="ltr" {...props}>
      {isolateChildren(children)}
    </h3>
  ),
  h4: ({ children, ...props }) => (
    <h4 dir="ltr" {...props}>
      {isolateChildren(children)}
    </h4>
  ),
};

interface BidiMarkdownProps {
  children: string;
}

export function BidiMarkdown({ children }: BidiMarkdownProps) {
  return <ReactMarkdown components={bidiComponents}>{children}</ReactMarkdown>;
}

export function BidiText({ text }: { text: string }) {
  return <span dir="ltr">{isolateHebrewInString(text)}</span>;
}
