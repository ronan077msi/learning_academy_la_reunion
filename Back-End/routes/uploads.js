const express = require('express');
const path = require('path');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const db = require('../models/db');
const quiz = require('../models/quizFormation');

const router = express.Router();
const root = path.resolve(__dirname, '../uploads');
const images = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif']);
const downloadAudience = 'learning-academy-download';

const courseFiles = `
  SELECT COALESCE(c.formation_id, m.formation_id) AS formation_id
  FROM lecons l
  JOIN modules m ON m.id = l.module_id
  LEFT JOIN chapitres c ON c.id = m.chapitre_id
  LEFT JOIN fichiers_lecon f ON f.lecon_id = l.id
  WHERE BINARY ? IN (f.chemin_fichier, l.pdf_url, l.video_url)
  UNION ALL
  SELECT formation_id FROM ressources WHERE fichier_url = BINARY ?
  UNION ALL
  SELECT ${quiz.formationId} ${quiz.sources}
  WHERE q.sujet_pdf = BINARY ?
`;

function validateFilename(req, res, next) {
  if (!req.params.filename || /^[.]|[/\\:\x00-\x1f]/.test(req.params.filename)) {
    return res.sendStatus(404);
  }
  next();
}

function sendUpload(req, res, next) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(req.params.filename, { root }, err => {
    if (!err) return;
    if (err.status === 404 && !res.headersSent) return res.sendStatus(404);
    next(err);
  });
}

router.get('/uploads/:filename', validateFilename, async (req, res, next) => {
  if (!images.has(path.extname(req.params.filename).toLowerCase())) return res.sendStatus(404);
  const url = '/uploads/' + req.params.filename;
  try {
    const [rows] = await db.query(
      `SELECT 1 FROM formations WHERE image_url = BINARY ?
       AND NOT EXISTS (${courseFiles}) LIMIT 1`,
      [url, url, url, url]
    );
    if (!rows.length) return res.sendStatus(404);
    sendUpload(req, res, next);
  } catch (err) {
    next(err);
  }
});

function privateResponse(req, res, next) {
  res.set({ 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
  next();
}

function authenticateDownload(req, res, next) {
  if (req.headers.authorization) return auth(req, res, next);
  try {
    const claims = jwt.verify(req.query.grant, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      audience: downloadAudience
    });
    if (claims.filename !== req.params.filename) return res.sendStatus(401);
    req.user = claims;
    next();
  } catch {
    return res.sendStatus(401);
  }
}

async function authorizeFile(req, res, next) {
  const url = '/uploads/' + req.params.filename;
  try {
    const [rows] = await db.query(
      `SELECT 1 FROM (${courseFiles}) AS fichier
       WHERE ? = 'admin' OR EXISTS (
         SELECT 1 FROM inscriptions i
         WHERE i.formation_id = fichier.formation_id AND i.utilisateur_id = ?
           AND i.statut IN ('en_cours', 'terminee')
       ) LIMIT 1`,
      [url, url, url, req.user.role, req.user.id]
    );
    if (!rows.length) return res.sendStatus(404);
    next();
  } catch (err) {
    next(err);
  }
}

router.post('/api/uploads/:filename/grant', validateFilename, privateResponse, auth, authorizeFile, (req, res) => {
  const { id, role } = req.user;
  const { filename } = req.params;
  const grant = jwt.sign({ id, role, filename }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    audience: downloadAudience,
    expiresIn: '30m'
  });
  res.json({ grant });
});

router.get('/secure-uploads/:filename', validateFilename, privateResponse, authenticateDownload, authorizeFile, (req, res, next) => {
  const extension = path.extname(req.params.filename).toLowerCase();
  if (!images.has(extension) && !['.pdf', '.mp4', '.webm', '.ogg', '.mov'].includes(extension)) {
    res.attachment(req.params.filename);
  }
  sendUpload(req, res, next);
});

module.exports = router;
