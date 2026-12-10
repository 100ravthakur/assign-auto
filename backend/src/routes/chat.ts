import { Router, Response } from 'express';
import { pool } from '../db/pool';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { retrieveChunks, generateAnswer } from '../services/rag';

const router = Router();
router.use(authMiddleware);

// List conversations
router.get('/conversations', async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT id, title, created_at, updated_at FROM conversations WHERE user_id = $1 ORDER BY updated_at DESC',
      [req.userId]
    );
    res.json({ conversations: result.rows });
  } catch (err) {
    console.error('List conversations error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create conversation
router.post('/conversations', async (req: AuthRequest, res: Response) => {
  try {
    const { title } = req.body;
    const result = await pool.query(
      'INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING id, title, created_at',
      [req.userId, title || 'New Chat']
    );
    res.status(201).json({ conversation: result.rows[0] });
  } catch (err) {
    console.error('Create conversation error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete conversation
router.delete('/conversations/:id', async (req: AuthRequest, res: Response) => {
  try {
    const convId = req.params.id as string;
    const result = await pool.query(
      'DELETE FROM conversations WHERE id = $1 AND user_id = $2 RETURNING id',
      [convId, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.json({ message: 'Conversation deleted' });
  } catch (err) {
    console.error('Delete conversation error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get messages for a conversation
router.get('/conversations/:id/messages', async (req: AuthRequest, res: Response) => {
  try {
    const convId = req.params.id as string;
    const conv = await pool.query(
      'SELECT id FROM conversations WHERE id = $1 AND user_id = $2',
      [convId, req.userId]
    );
    if (conv.rows.length === 0) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const result = await pool.query(
      'SELECT id, role, content, sources, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC',
      [convId]
    );
    res.json({ messages: result.rows });
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send a message (ask a question)
router.post('/conversations/:id/messages', async (req: AuthRequest, res: Response) => {
  try {
    const convId = req.params.id as string;
    const { content } = req.body;
    if (!content?.trim()) {
      res.status(400).json({ error: 'Message content is required' });
      return;
    }

    const conv = await pool.query(
      'SELECT id FROM conversations WHERE id = $1 AND user_id = $2',
      [convId, req.userId]
    );
    if (conv.rows.length === 0) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    await pool.query(
      'INSERT INTO messages (conversation_id, role, content) VALUES ($1, $2, $3)',
      [convId, 'user', content]
    );

    const historyResult = await pool.query(
      `SELECT role, content FROM messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [convId]
    );
    const history = historyResult.rows.reverse().slice(0, -1); // exclude the message we just added

    // Retrieve relevant chunks
    const chunks = await retrieveChunks(content, req.userId!, 6);

    // Generate answer
    const answer = await generateAnswer(content, chunks, history);

    // Build sources metadata
    const sources = chunks
      .filter(c => c.similarity > 0.3)
      .map(c => ({
        document: c.documentName,
        page: c.pageNumber,
        excerpt: c.content.substring(0, 200) + (c.content.length > 200 ? '...' : ''),
        similarity: Math.round(c.similarity * 100) / 100,
      }));

    // Save assistant message
    const msgResult = await pool.query(
      'INSERT INTO messages (conversation_id, role, content, sources) VALUES ($1, $2, $3, $4) RETURNING id, role, content, sources, created_at',
      [convId, 'assistant', answer, JSON.stringify(sources)]
    );

    const msgCount = await pool.query(
      'SELECT COUNT(*) as count FROM messages WHERE conversation_id = $1',
      [convId]
    );
    if (parseInt(msgCount.rows[0].count) <= 2) {
      const shortTitle = content.length > 50 ? content.substring(0, 50) + '...' : content;
      await pool.query(
        'UPDATE conversations SET title = $1, updated_at = NOW() WHERE id = $2',
        [shortTitle, convId]
      );
    } else {
      await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = $1', [convId]);
    }

    res.status(201).json({ message: msgResult.rows[0] });
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
