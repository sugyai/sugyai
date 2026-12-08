import { stripHtml } from './sefaria';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineMarkdownToHtml(line: string): string {
  let out = escapeHtml(line);
  // Bold + italic
  out = out.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // Bold
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic
  out = out.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>');
  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

export function markdownToHtml(markdown: string): string {
  if (!markdown) return '';
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      htmlParts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlParts.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      closeLists();
      const level = Math.min(4, headingMatch[1].length + 1); // ### -> <h4>, ## -> <h3>, # -> <h2>
      htmlParts.push(
        `<h${level} style="margin:12px 0 6px;font-weight:700;">${formatInlineMarkdownToHtml(
          headingMatch[2]
        )}</h${level}>`
      );
      continue;
    }

    const ulMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push('<ul style="margin:6px 0 10px;padding-left:20px;">');
        inUl = true;
      }
      htmlParts.push(`<li style="margin:3px 0;">${formatInlineMarkdownToHtml(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push('<ol style="margin:6px 0 10px;padding-left:20px;">');
        inOl = true;
      }
      htmlParts.push(`<li style="margin:3px 0;">${formatInlineMarkdownToHtml(olMatch[1])}</li>`);
      continue;
    }

    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      closeLists();
      const qText = quoteMatch[1];
      const hebCount = (qText.match(/[\u0590-\u05FF]/g) || []).length;
      const latCount = (qText.match(/[A-Za-z]/g) || []).length;
      if (hebCount > 0 && hebCount >= latCount) {
        htmlParts.push(
          `<blockquote dir="rtl" style="direction:rtl;text-align:right;font-family:'Times New Roman',serif;font-size:16px;margin:8px 0;padding-right:12px;border-right:3px solid #b45309;">${formatInlineMarkdownToHtml(
            qText
          )}</blockquote>`
        );
      } else {
        htmlParts.push(
          `<blockquote style="margin:8px 0;padding-left:12px;border-left:3px solid #b45309;font-style:italic;">${formatInlineMarkdownToHtml(
            qText
          )}</blockquote>`
        );
      }
      continue;
    }

    closeLists();
    htmlParts.push(`<p style="margin:6px 0;line-height:1.6;">${formatInlineMarkdownToHtml(trimmed)}</p>`);
  }

  closeLists();
  return htmlParts.join('');
}

export function markdownToPlainText(markdown: string): string {
  if (!markdown) return '';
  return markdown
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*]\s+/gm, '• ')
    .replace(/\*\*\*(.+?)\*\*\*/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function copyRichText(html: string, plain: string): Promise<boolean> {
  if (!plain.trim() && !html.trim()) return false;

  const wrappedHtml = `<!DOCTYPE html><html><body style="font-family:Georgia,serif;color:#111;">${html}</body></html>`;

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([wrappedHtml], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
  } catch {
    // Fall through to plain text clipboard
  }

  try {
    await navigator.clipboard.writeText(plain);
    return true;
  } catch {
    return false;
  }
}

export async function copyMarkdownRich(markdown: string): Promise<boolean> {
  return copyRichText(markdownToHtml(markdown), markdownToPlainText(markdown));
}

export async function copyHebrewRich(heHtml: string): Promise<boolean> {
  const html = `<div dir="rtl" style="direction:rtl;text-align:right;font-family:'Times New Roman',serif;font-size:16px;line-height:1.8;">${heHtml}</div>`;
  return copyRichText(html, stripHtml(heHtml));
}

export async function copySefariaEnglishRich(enHtml: string): Promise<boolean> {
  const html = `<div style="font-family:Georgia,serif;line-height:1.6;">${enHtml}</div>`;
  return copyRichText(html, stripHtml(enHtml));
}

export async function copyCommentaryBundle(params: {
  title: string;
  ref: string;
  heHtml: string;
  sefariaEnHtml?: string;
  aiTranslation?: string;
  aiExplanation?: string;
}): Promise<boolean> {
  const { title, ref, heHtml, sefariaEnHtml, aiTranslation, aiExplanation } = params;
  const htmlParts: string[] = [
    `<h2 style="margin:0 0 8px;font-weight:700;">${escapeHtml(title)} <span style="font-weight:400;font-size:0.85em;color:#555;">(${escapeHtml(ref)})</span></h2>`,
    `<div dir="rtl" style="direction:rtl;text-align:right;font-family:'Times New Roman',serif;font-size:16px;line-height:1.8;margin-bottom:12px;">${heHtml}</div>`,
  ];

  const plainParts: string[] = [`${title} (${ref})`, stripHtml(heHtml)];

  if (sefariaEnHtml || aiTranslation) {
    htmlParts.push('<h3 style="margin:14px 0 6px;font-weight:700;">Translation</h3>');
    const trPlain: string[] = [];
    if (sefariaEnHtml) {
      htmlParts.push(`<div style="margin-bottom:8px;line-height:1.6;">${sefariaEnHtml}</div>`);
      trPlain.push(stripHtml(sefariaEnHtml));
    }
    if (aiTranslation) {
      htmlParts.push(markdownToHtml(aiTranslation));
      trPlain.push(markdownToPlainText(aiTranslation));
    }
    plainParts.push(`Translation\n${trPlain.join('\n\n')}`);
  }

  if (aiExplanation) {
    htmlParts.push('<h3 style="margin:14px 0 6px;font-weight:700;">Explanation</h3>');
    htmlParts.push(markdownToHtml(aiExplanation));
    plainParts.push(`Explanation\n${markdownToPlainText(aiExplanation)}`);
  }

  return copyRichText(htmlParts.join(''), plainParts.join('\n\n'));
}
