import { ParsedPage } from './pdf';

export interface Chunk {
  content: string;
  pageNumber: number;
  chunkIndex: number;
}

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 200;

export function chunkPages(pages: ParsedPage[]): Chunk[] {
  const chunks: Chunk[] = [];
  let globalIndex = 0;

  for (const page of pages) {
    const text = page.content;
    if (!text.trim()) continue;

    // Split into sentences first, then recombine into chunks
    const sentences = text.split(/(?<=[.!?])\s+/);
    let currentChunk = '';

    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > CHUNK_SIZE && currentChunk.length > 0) {
        chunks.push({
          content: currentChunk.trim(),
          pageNumber: page.pageNumber,
          chunkIndex: globalIndex++,
        });

        // Keep overlap from end of current chunk
        const words = currentChunk.split(/\s+/);
        const overlapWords = words.slice(-Math.ceil(CHUNK_OVERLAP / 5));
        currentChunk = overlapWords.join(' ') + ' ' + sentence;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + sentence;
      }
    }

    if (currentChunk.trim()) {
      chunks.push({
        content: currentChunk.trim(),
        pageNumber: page.pageNumber,
        chunkIndex: globalIndex++,
      });
    }
  }

  return chunks;
}
