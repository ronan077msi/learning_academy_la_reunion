const express = require('express');
const router = express.Router();
const inscriptionsController = require('../controllers/inscriptionsController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const formationAccess = require('../middleware/formationAccess');

// ── ADMIN ──
router.get('/eleve/:eleve_id', auth, adminCheck, inscriptionsController.byEleve);
router.post('/', auth, adminCheck, inscriptionsController.create);
router.delete('/:id', auth, adminCheck, inscriptionsController.deleteInscription);

// ── ÉLÈVE CONNECTÉ ──
router.get('/my-formations', auth, inscriptionsController.myFormations);
router.get('/is-enrolled/:formation_id', auth, inscriptionsController.isEnrolled);
router.get('/progress/:formation_id', auth, inscriptionsController.getProgress);
router.post('/complete-lesson', auth,
  formationAccess(req => ['lecon', req.body?.lecon_id]),
  inscriptionsController.completeLesson);
router.get('/check-completed/:lecon_id', auth, inscriptionsController.checkCompleted);
router.post('/request', auth, inscriptionsController.requestEnrollment);

module.exports = router;
