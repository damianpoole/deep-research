import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import type { Dirent } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseReport } from './lib/report.ts';

try {
  loadEnvFile();
} catch (error) {
  if (!(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'ENOENT'
  )) {
    throw error;
  }
}

const reportSchema = z.object({
  title: z.string(),
  date: z.date(),
  excerpt: z.string().optional(),
});

function resolveResearchDir() {
  const configured = process.env.RESEARCH_DIR?.trim();
  if (!configured) {
    throw new Error(
      'RESEARCH_DIR is not set. Copy .env.example to .env and set RESEARCH_DIR to your reports directory.',
    );
  }

  return path.resolve(configured);
}

const reports = defineCollection({
  loader: {
    name: 'deep-research-loader',
    async load({
      config,
      logger,
      store,
      parseData,
      renderMarkdown,
      generateDigest,
    }) {
      const researchDir = resolveResearchDir();
      const rootDir = fileURLToPath(config.root);

      store.clear();

      let dirEntries: Dirent[];
      try {
        dirEntries = await fs.readdir(researchDir, { withFileTypes: true });
      } catch {
        logger.warn(
          `Research directory not available at ${researchDir}. Set RESEARCH_DIR to override.`,
        );
        return;
      }

      const markdownFiles = dirEntries
        .filter((entry: Dirent) => entry.isFile() && entry.name.endsWith('.md'))
        .map((entry: Dirent) => entry.name)
        .sort((a: string, b: string) => a.localeCompare(b));

      for (const filename of markdownFiles) {
        const absolutePath = path.join(researchDir, filename);
        const raw = await fs.readFile(absolutePath, 'utf8');
        const stats = await fs.stat(absolutePath);
        const slug = filename.replace(/\.md$/i, '');
        const report = parseReport(raw, slug, stats.mtime);
        const filePath = path.relative(rootDir, absolutePath);

        const data = await parseData({ id: slug, data: report.data, filePath });
        const rendered = await renderMarkdown(report.body, {
          fileURL: pathToFileURL(absolutePath),
        });

        store.set({
          id: slug,
          data,
          body: report.body,
          filePath,
          digest: generateDigest(raw),
          rendered,
          assetImports: rendered.metadata?.imagePaths,
        });
      }

      logger.info(
        `Loaded ${markdownFiles.length} research report(s) from ${researchDir}`,
      );
    },
  },
  schema: reportSchema,
});

export const collections = { reports };
