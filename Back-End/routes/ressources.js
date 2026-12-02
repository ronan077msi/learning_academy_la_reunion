const express = require('express');
const router = express.Router();
const modulesController = require('../controllers/modulesController');
const lectionsController = require('../controllers/lectionsController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');

// Modules
router.get('/:formation_id/modules', modulesController.list);
router.post('/modules', auth, adminCheck, modulesController.create);
router.put('/modules/:id', auth, adminCheck, modulesController.update);
router.delete('/modules/:id', auth, adminCheck, modulesController.delete);

// Leçons
router.get('/lecons/:module_id', lectionsController.list);
router.get('/lecons/:id/details', lectionsController.get);
router.post('/lecons', auth, adminCheck, lectionsController.create);
router.put('/lecons/:id', auth, adminCheck, lectionsController.update);
router.delete('/lecons/:id', auth, adminCheck, lectionsController.delete);

module.exports = router;