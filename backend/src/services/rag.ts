import { GoogleGenerativeAI } from '@google/generative-ai';
import { pool } from '../db/pool';
import { generateEmbedding } from './embeddings';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

interface RetrievedChunk {
  content: string;
  documentName: string;
  pageNumber: number;
  similarity: number;
}

export async function retrieveChunks(query: string, userId: string, topK = 6): Promise<RetrievedChunk[]> {
  const queryEmbedding = await generateEmbedding(query);
  const embeddingStr = `[${queryEmbedding.join(',')}]`;

  const result = await pool.query(
    `SELECT c.content, c.page_number, d.original_name,
            1 - (c.embedding <=> $1::vector) AS similarity
     FROM chunks c
     JOIN documents d ON c.document_id = d.id
     WHERE c.user_id = $2 AND d.status = 'ready'
     ORDER BY c.embedding <=> $1::vector
     LIMIT $3`,
    [embeddingStr, userId, topK]
  );

  return result.rows.map(row => ({
    content: row.content,
    documentName: row.original_name,
    pageNumber: row.page_number,
    similarity: parseFloat(row.similarity),
  }));
}

export async function generateAnswer(
  query: string,
  chunks: RetrievedChunk[],
  conversationHistory: { role: string; content: string }[]
): Promise<string> {
  if (chunks.length === 0) {
    return "I don't have any relevant information in your documents to answer this question. Please upload documents first, or try rephrasing your question.";
  }

  const contextBlock = chunks
    .map((c, i) => `[Source ${i + 1}: "${c.documentName}", Page ${c.pageNumber}]\n${c.content}`)
    .join('\n\n');

  const systemPrompt = `You are a helpful document assistant. Answer the user's question based ONLY on the provided document excerpts. Follow these rules strictly:

1. Only use information from the provided sources. Never make up information.
2. Cite your sources inline using the format [Source N] where N is the source number.
3. If the sources don't contain enough information to fully answer the question, say so clearly.
4. If different sources contain conflicting information, point that out.
5. Be concise and direct.

Document excerpts:
${contextBlock}`;

  const models = ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-3.8-flash'];

  for (const modelName of models) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });

      const history = conversationHistory.map(m => ({
        role: m.role === 'assistant' ? 'model' as const : 'user' as const,
        parts: [{ text: m.content }],
      }));

      const chat = model.startChat({
        history,
        systemInstruction: { role: 'user', parts: [{ text: systemPrompt }] },
      });

      const result = await chat.sendMessage(query);
      return result.response.text();
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if (status === 503 || status === 429 || status === 404) continue;
      throw err;
    }
  }

  throw new Error('All Gemini models are currently unavailable. Please try again later.');
}
