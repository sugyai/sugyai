'use client';

import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';

// Matches Hebrew/Aramaic runs including niqqud, cantillation, and internal Hebrew quotes (רש"י, ש"ס, ד״ה)
const HEBREW_RUN_REGEX =
  /([\u0590-\u05FF][\u0590-\u05FF\u0591-\u05C7'"״׳־\-\s]*[\u0590-\u05FF]|[\u0590-\u05FF])/g;

function isolateHebrewInString(text: string): React.ReactNode {
  if (!/[\u0590-\u05FF]/.test(text)) return text;

  const parts = text.split(HEBREW_RUN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/[\u0590-\u05FF]/.test(part)) {
      // Preserve leading/trailing whitespace outside the <bdi> so spacing stays natural in LTR
      const leading = part.match(/^\s+/)?.[0] || '';
      const trailing = part.match(/\s+$/)?.[0] || '';
      const core = part.trim();
      return (
        <React.Fragment key={idx}>
          {leading}
          <bdi dir="rtl" className="hebrew-term">
            {core}
          </bdi>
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
  p: ({ children, ...props }) => <p {...props}>{isolateChildren(children)}</p>,
  li: ({ children, ...props }) => <li {...props}>{isolateChildren(children)}</li>,
  blockquote: ({ children, ...props }) => (
    <blockquote {...props}>{isolateChildren(children)}</blockquote>
  ),
  strong: ({ children, ...props }) => <strong {...props}>{isolateChildren(children)}</strong>,
  em: ({ children, ...props }) => <em {...props}>{isolateChildren(children)}</em>,
  h1: ({ children, ...props }) => <h1 {...props}>{isolateChildren(children)}</h1>,
  h2: ({ children, ...props }) => <h2 {...props}>{isolateChildren(children)}</h2>,
  h3: ({ children, ...props }) => <h3 {...props}>{isolateChildren(children)}</h3>,
  h4: ({ children, ...props }) => <h4 {...props}>{isolateChildren(children)}</h4>,
};

interface BidiMarkdownProps {
  children: string;
}

export function BidiMarkdown({ children }: BidiMarkdownProps) {
  return <ReactMarkdown components={bidiComponents}>{children}</ReactMarkdown>;
}

export function BidiText({ text }: { text: string }) {
  return <>{isolateHebrewInString(text)}</>;
}
