import pdf from 'pdf-parse';
import fs from 'fs';

export interface ParsedPage {
  pageNumber: number;
  content: string;
}

export async function parsePdf(filePath: string): Promise<{ pages: ParsedPage[]; pageCount: number }> {
  const buffer = fs.readFileSync(filePath);
  const data = await pdf(buffer);

  const rawText = data.text;
  const pageCount = data.numpages;

  // pdf-parse doesn't give per-page text reliably, so we split by form-feed
  // or distribute text evenly across pages as a fallback
  const pageTexts = rawText.split(/\f/);

  const pages: ParsedPage[] = [];
  for (let i = 0; i < Math.max(pageTexts.length, pageCount); i++) {
    const content = (pageTexts[i] || '').trim();
    if (content) {
      pages.push({ pageNumber: i + 1, content });
    }
  }

  if (pages.length === 0 && rawText.trim()) {
    pages.push({ pageNumber: 1, content: rawText.trim() });
  }

  return { pages, pageCount };
}
