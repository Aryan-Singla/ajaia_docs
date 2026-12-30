import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'hr',
  'a',
  'span',
];

const TEXT_ALIGN_VALUES = [/^left$/, /^right$/, /^center$/, /^justify$/];

export function sanitizeDocumentHtml(rawHtml: string): string {
  return sanitizeHtml(rawHtml || '', {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      '*': ['style'],
      a: ['href', 'target', 'rel'],
    },
    allowedStyles: {
      '*': {
        'text-align': TEXT_ALIGN_VALUES,
      },
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {
        rel: 'noopener noreferrer',
        target: '_blank',
      }),
    },
  });
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function extractPlainText(html: string): string {
  const spaced = (html || '').replace(
    /<\/?(p|div|br|h[1-6]|li|ul|ol|blockquote|pre|hr)\b[^>]*>/gi,
    ' '
  );
  const stripped = sanitizeHtml(spaced, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return decodeBasicEntities(stripped).replace(/\s+/g, ' ').trim();
}

export function computeWordCount(html: string): number {
  const text = extractPlainText(html);
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function buildPreview(html: string, maxLength = 150): string {
  const text = extractPlainText(html);
  if (!text) return 'Empty document';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
