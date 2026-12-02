import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseReport } from '../src/lib/report.ts';

const modifiedAt = new Date('2026-01-01T12:00:00Z');

test('prefers frontmatter and returns the body without it', () => {
  const body = '# Body heading\n\n**Date:** 2026-01-02\n';
  const raw = `---\ntitle: '  Report title  '\ndate: 2026-02-03\nexcerpt: '  Custom summary  '\n---\n${body}`;

  assert.deepEqual(parseReport(raw, 'file-name', modifiedAt), {
    body,
    data: {
      title: 'Report title',
      date: new Date('2026-02-03T00:00:00Z'),
      excerpt: 'Custom summary',
    },
  });
});

test('falls back to the Markdown heading and inline date', () => {
  const raw = '# Report heading\n\n**Date:** 2026-02-03\n';
  const { data } = parseReport(raw, 'file-name', modifiedAt);

  assert.equal(data.title, 'Report heading');
  assert.deepEqual(data.date, new Date(2026, 1, 3));
});

test('uses the slug and file modification time when metadata is missing or invalid', () => {
  const { data } = parseReport(
    '---\ndate: invalid\n---\n',
    'example-report',
    modifiedAt,
  );

  assert.deepEqual(data, {
    title: 'Example Report',
    date: modifiedAt,
    excerpt: undefined,
  });
});

test('removes Markdown syntax and code blocks from the generated excerpt', () => {
  const raw =
    '# Heading\n\n> Read the **bold** [summary](https://example.com) with `code`.\n\n```js\nignored();\n```';

  assert.equal(
    parseReport(raw, 'file-name', modifiedAt).data.excerpt,
    'Read the bold summary with code.',
  );
});

test('truncates generated excerpts to 220 characters including the ellipsis', () => {
  const raw = 'a'.repeat(221);

  assert.equal(
    parseReport(raw, 'file-name', modifiedAt).data.excerpt,
    `${'a'.repeat(217)}...`,
  );
});
