const express = require('express');
const router = express.Router();
const elevesController = require('../controllers/elevesController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const eleveAccess = require('../middleware/eleveAccess')('id');

// Admin only
router.get('/', auth, adminCheck, elevesController.list);
router.get('/count', auth, adminCheck, elevesController.count);
router.post('/', auth, adminCheck, elevesController.create);
router.delete('/:id', auth, adminCheck, elevesController.delete);

// Progression (authenticated user or admin)
router.get('/:id/progression', auth, eleveAccess, elevesController.progression);

// Modifier PIN (admin only)
router.put('/:id/pin', auth, adminCheck, elevesController.updatePin);

// Dans routes/eleves.js, ajoute cette ligne
router.get('/:id/completed-lessons', auth, eleveAccess, elevesController.getCompletedLessons);

module.exports = router;
