import { pool } from '../db/pool';
import { parsePdf } from './pdf';
import { chunkPages } from './chunker';
import { generateEmbeddings } from './embeddings';

export async function ingestDocument(documentId: string, userId: string, filePath: string) {
  const client = await pool.connect();
  try {
    await client.query('UPDATE documents SET status = $1 WHERE id = $2', ['processing', documentId]);

    const { pages, pageCount } = await parsePdf(filePath);
    const chunks = chunkPages(pages);

    if (chunks.length === 0) {
      await client.query('UPDATE documents SET status = $1, page_count = $2 WHERE id = $3', ['empty', pageCount, documentId]);
      return;
    }

    const texts = chunks.map(c => c.content);
    const embeddings = await generateEmbeddings(texts);

    await client.query('BEGIN');

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const embedding = embeddings[i];
      const embeddingStr = `[${embedding.join(',')}]`;

      await client.query(
        `INSERT INTO chunks (document_id, user_id, content, page_number, chunk_index, embedding)
         VALUES ($1, $2, $3, $4, $5, $6::vector)`,
        [documentId, userId, chunk.content, chunk.pageNumber, chunk.chunkIndex, embeddingStr]
      );
    }

    await client.query(
      'UPDATE documents SET status = $1, page_count = $2, updated_at = NOW() WHERE id = $3',
      ['ready', pageCount, documentId]
    );

    await client.query('COMMIT');
    console.log(`Ingested ${chunks.length} chunks for document ${documentId}`);
  } catch (err) {
    await client.query('ROLLBACK');
    await client.query('UPDATE documents SET status = $1 WHERE id = $2', ['error', documentId]);
    console.error('Ingest error:', err);
    throw err;
  } finally {
    client.release();
  }
}
