import sanitizeHtml from 'sanitize-html';

function escapeHtml(value: string): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

// Only the tags the blog editor produces, plus a little formatting headroom.
const ALLOWED_TAGS = [
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li',
  'strong', 'em', 'b', 'i', 'u', 's',
  'a', 'br', 'hr', 'blockquote', 'code', 'pre',
  'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'span', 'div',
];

const ALLOWED_ATTRIBUTES = {
  a: ['href', 'name', 'target', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  '*': ['class'],
};

/**
 * Sanitize post HTML for server rendering.
 *
 * Uses `sanitize-html`, a pure-JS sanitizer, instead of `isomorphic-dompurify`.
 * DOMPurify on the server pulls in jsdom, which crashes inside a Vercel
 * serverless bundle (works in `next dev` / local `next start`, but 500s in
 * production). The try/catch escapes markup rather than ever failing the page.
 */
export function sanitizePostHtml(html: string): string {
  try {
    return sanitizeHtml(html ?? '', {
      allowedTags: ALLOWED_TAGS,
      allowedAttributes: ALLOWED_ATTRIBUTES,
      allowedSchemes: ['http', 'https', 'mailto', 'tel'],
      transformTags: {
        a: (tagName, attribs) => ({
          tagName,
          attribs: { ...attribs, rel: 'noopener noreferrer' },
        }),
      },
    });
  } catch (error) {
    console.error('[sanitize] sanitize-html failed; escaping HTML instead:', error);
    return escapeHtml(html);
  }
}
