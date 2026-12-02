const express = require('express');
const router = express.Router();
const modulesController = require('../controllers/modulesController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');

// Routes pour modules
router.get('/', auth, modulesController.list);  // GET all modules or by formation_id query
router.get('/chapitre/:chapitre_id', auth, modulesController.listByChapter);

// Admin only
router.post('/', auth, adminCheck, modulesController.create);
router.put('/:id', auth, adminCheck, modulesController.update);
router.delete('/:id', auth, adminCheck, modulesController.delete);

module.exports = router;
