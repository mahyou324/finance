import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuid } from 'uuid';
import fs from 'fs';
import { getDatabase } from '../database';
import { requireAuth } from '../middleware/auth';

const router = Router();

const UPLOAD_DIR = path.join(process.cwd(), 'data', 'uploads');
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuid()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/csv', 'application/json',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Type de fichier non autorisé: ${file.mimetype}`));
    }
  },
});

// POST /api/v1/upload — upload single file
router.post('/api/v1/upload', requireAuth, (req: Request, res: Response) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, error: 'Fichier trop volumineux (max 50 MB)' });
      }
      return res.status(400).json({ success: false, error: err.message });
    }
    if (!req.file) return res.status(400).json({ success: false, error: 'Aucun fichier fourni' });

    try {
      const db = getDatabase();
      const id = uuid();
      const category = (req.body.category as string) || 'general';
      const referenceType = (req.body.reference_type as string) || '';
      const referenceId = (req.body.reference_id as string) || '';

      db.prepare(`INSERT INTO uploads (id, user_id, company_id, filename, original_name, mime_type, size, path, category, reference_type, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, req.user!.userId, req.user!.companyId, req.file.filename, req.file.originalname, req.file.mimetype, req.file.size, req.file.path, category, referenceType, referenceId);

      res.status(201).json({
        success: true,
        data: { id, filename: req.file.filename, original_name: req.file.originalname, mime_type: req.file.mimetype, size: req.file.size, category }
      });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
});

// POST /api/v1/upload/multiple — upload multiple files
router.post('/api/v1/upload/multiple', requireAuth, (req: Request, res: Response) => {
  upload.array('files', 10)(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, error: err.message });
    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
      return res.status(400).json({ success: false, error: 'Aucun fichier fourni' });
    }

    try {
      const db = getDatabase();
      const category = (req.body.category as string) || 'general';
      const referenceType = (req.body.reference_type as string) || '';
      const referenceId = (req.body.reference_id as string) || '';
      const results: any[] = [];

      for (const file of req.files) {
        const id = uuid();
        db.prepare(`INSERT INTO uploads (id, user_id, company_id, filename, original_name, mime_type, size, path, category, reference_type, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, req.user!.userId, req.user!.companyId, file.filename, file.originalname, file.mimetype, file.size, file.path, category, referenceType, referenceId);
        results.push({ id, filename: file.filename, original_name: file.originalname, mime_type: file.mimetype, size: file.size });
      }

      res.status(201).json({ success: true, data: results });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
});

// GET /api/v1/uploads — list uploads
router.get('/api/v1/uploads', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { category, reference_type, reference_id, limit, offset } = req.query;
    let sql = 'SELECT * FROM uploads WHERE company_id = ?';
    const params: any[] = [req.user!.companyId];

    if (category) { sql += ' AND category = ?'; params.push(category); }
    if (reference_type) { sql += ' AND reference_type = ?'; params.push(reference_type); }
    if (reference_id) { sql += ' AND reference_id = ?'; params.push(reference_id); }

    sql += ' ORDER BY created_at DESC';
    if (limit) { sql += ' LIMIT ?'; params.push(Number(limit)); }
    if (offset) { sql += ' OFFSET ?'; params.push(Number(offset)); }

    const rows = db.prepare(sql).all(...params);
    res.json({ success: true, data: rows, total: rows.length });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/v1/uploads/:id — download file
router.get('/api/v1/uploads/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const file = db.prepare('SELECT * FROM uploads WHERE id = ? AND company_id = ?').get(req.params.id, req.user!.companyId) as any;
    if (!file) return res.status(404).json({ success: false, error: 'Fichier introuvable' });
    if (!fs.existsSync(file.path)) return res.status(404).json({ success: false, error: 'Fichier manquant sur le disque' });
    res.download(file.path, file.original_name);
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// DELETE /api/v1/uploads/:id
router.delete('/api/v1/uploads/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const file = db.prepare('SELECT * FROM uploads WHERE id = ? AND company_id = ?').get(req.params.id, req.user!.companyId) as any;
    if (!file) return res.status(404).json({ success: false, error: 'Fichier introuvable' });
    try { if (fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch { /* ignore */ }
    db.prepare('DELETE FROM uploads WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Fichier supprimé' });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

export default router;
