/**
 * Blog presentation helpers.
 *
 * The blog posts table has no tags or category column, and the old UI showed a
 * hardcoded "12 min read" and a fixed set of tags on every article. These
 * helpers derive real values from the post's own text instead.
 */

const WORDS_PER_MINUTE = 200;

export function estimateReadTime(content: string): number {
  const text = (content ?? '').replace(/<[^>]*>/g, ' ');
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

const TOPIC_KEYWORDS: Record<string, string[]> = {
  React: ['react', 'next.js', 'nextjs', 'jsx'],
  TypeScript: ['typescript', ' ts ', 'tsx'],
  JavaScript: ['javascript', ' node.js', 'nodejs'],
  Career: ['career', 'job search', 'hiring', 'resume', 'interview'],
  Interview: ['interview', 'screening', 'technical round'],
  Engineering: ['engineering', 'developer', 'frontend', 'backend', 'software'],
  Design: ['design', 'ux', 'ui ', 'figma'],
  Data: ['data', 'analytics', 'sql', 'machine learning'],
  Marketing: ['marketing', 'seo', 'content strategy'],
  Leadership: ['leadership', 'manager', 'management', 'team lead'],
  Innovation: ['innovation', 'emerging', 'future of work', 'ai '],
};

/** Returns up to `limit` topic tags that actually appear in the post text. */
export function deriveTags(text: string, limit = 3): string[] {
  const haystack = ` ${(text ?? '').toLowerCase()} `;
  const matches = Object.entries(TOPIC_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => haystack.includes(keyword)))
    .map(([topic]) => topic);
  return matches.slice(0, limit);
}
