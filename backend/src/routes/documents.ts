import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../db/pool';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { ingestDocument } from '../services/ingest';

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, _file, cb) => cb(null, `${uuidv4()}.pdf`),
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  },
});

const router = Router();
router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT id, original_name, file_size, page_count, status, uploaded_at, updated_at FROM documents WHERE user_id = $1 ORDER BY uploaded_at DESC',
      [req.userId]
    );
    res.json({ documents: result.rows });
  } catch (err) {
    console.error('List documents error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/upload', upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO documents (user_id, filename, original_name, file_size, status)
       VALUES ($1, $2, $3, $4, 'processing') RETURNING id, original_name, file_size, status, uploaded_at`,
      [req.userId, req.file.filename, req.file.originalname, req.file.size]
    );

    const doc = result.rows[0];
    const filePath = path.join(UPLOAD_DIR, req.file.filename);

    // Process in background
    ingestDocument(doc.id, req.userId!, filePath).catch(err => {
      console.error('Background ingest failed:', err);
    });

    res.status(201).json({ document: doc });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Re-upload (version replacement): deletes old chunks, re-indexes
router.put('/:id', upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const docId = req.params.id as string;
    const existing = await pool.query(
      'SELECT id, filename FROM documents WHERE id = $1 AND user_id = $2',
      [docId, req.userId]
    );
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    // Delete old file from disk
    const oldFilePath = path.join(UPLOAD_DIR, existing.rows[0].filename);
    if (fs.existsSync(oldFilePath)) fs.unlinkSync(oldFilePath);

    // Delete old chunks (cascade cleans vectors)
    await pool.query('DELETE FROM chunks WHERE document_id = $1', [docId]);

    // Update document record
    await pool.query(
      `UPDATE documents SET filename = $1, original_name = $2, file_size = $3, status = 'processing', updated_at = NOW()
       WHERE id = $4`,
      [req.file.filename, req.file.originalname, req.file.size, docId]
    );

    const filePath = path.join(UPLOAD_DIR, req.file.filename);
    ingestDocument(docId, req.userId!, filePath).catch(err => {
      console.error('Re-ingest failed:', err);
    });

    res.json({ message: 'Document updated, re-processing' });
  } catch (err) {
    console.error('Re-upload error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const docId = req.params.id as string;
    const existing = await pool.query(
      'SELECT id, filename FROM documents WHERE id = $1 AND user_id = $2',
      [docId, req.userId]
    );
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    // Delete file from disk
    const filePath = path.join(UPLOAD_DIR, existing.rows[0].filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    // Cascade deletes chunks (and their embeddings) via FK
    await pool.query('DELETE FROM documents WHERE id = $1', [docId]);

    res.json({ message: 'Document deleted' });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
