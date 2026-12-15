const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const formationAccess = require('../middleware/formationAccess');
const fichiersController = require('../controllers/fichiersController');

/**
 * POST /api/fichiers/lecon/:lecon_id/pdf
 * Upload PDF pour une leçon (admin only)
 */
router.post('/lecon/:lecon_id/pdf', auth, adminCheck, upload('file', 'pdf'), fichiersController.uploadLessonFile);

/**
 * POST /api/fichiers/lecon/:lecon_id/video
 * Upload vidéo pour une leçon (admin only)
 */
router.post('/lecon/:lecon_id/video', auth, adminCheck, upload('file', 'video'), fichiersController.uploadLessonVideo);
router.put('/lecon/:lecon_id/youtube', auth, adminCheck, fichiersController.setLessonYouTube);

/**
 * GET /api/fichiers/lecon/:lecon_id
 * Récupérer les fichiers d'une leçon (authentifié)
 */
router.get('/lecon/:lecon_id', auth,
  formationAccess(req => ['lecon', req.params.lecon_id]),
  fichiersController.getLessonFiles);

/**
 * DELETE /api/fichiers/:file_id
 * Supprimer un fichier (admin only)
 */
router.delete('/:file_id', auth, adminCheck, fichiersController.deleteFile);

/**
 * GET /api/fichiers/stats
 * Statistiques d'upload (admin only)
 */
router.get('/stats', auth, adminCheck, fichiersController.getUploadStats);

module.exports = router;
