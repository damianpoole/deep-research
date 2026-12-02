import matter from 'gray-matter';

function titleFromSlug(slug: string) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function inferTitle(body: string, slug: string) {
  const headingMatch = body.match(/^#\s+(.+)$/m);
  if (headingMatch?.[1]) {
    return headingMatch[1].trim();
  }

  return titleFromSlug(slug);
}

function inferDate(raw: string, fallback: Date) {
  const dateMatch = raw.match(/\*\*Date:\*\*\s*(\d{4}-\d{2}-\d{2})/i);
  if (dateMatch?.[1]) {
    const parsed = new Date(`${dateMatch[1]}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return fallback;
}

function inferExcerpt(content: string) {
  const plainText = content
    .replace(/^#.*$/gm, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!plainText) return undefined;
  if (plainText.length <= 220) return plainText;
  return `${plainText.slice(0, 217).trimEnd()}...`;
}

export function parseReport(raw: string, slug: string, modifiedAt: Date) {
  const { data, content } = matter(raw);

  const title =
    typeof data.title === 'string' && data.title.trim()
      ? data.title.trim()
      : inferTitle(content, slug);

  const date =
    data.date instanceof Date
      ? data.date
      : typeof data.date === 'string'
        ? new Date(data.date)
        : inferDate(raw, modifiedAt);

  const excerpt =
    typeof data.excerpt === 'string' && data.excerpt.trim()
      ? data.excerpt.trim()
      : inferExcerpt(content);

  return {
    body: content,
    data: {
      title,
      date: Number.isNaN(date.getTime()) ? modifiedAt : date,
      excerpt,
    },
  };
}
