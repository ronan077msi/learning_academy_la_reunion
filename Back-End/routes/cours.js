const express = require('express');
const router = express.Router();
const formationsController = require('../controllers/formationsController');
const modulesController = require('../controllers/modulesController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const uploadImage = require('../middleware/upload')('image', 'image');

// Public
router.get('/', formationsController.list);
router.get('/count', formationsController.count);

// Modules routes (MUST be before /:id)
router.get('/:id/modules', auth, modulesController.list);

// Formation detail
router.get('/:id', formationsController.get);

// Admin only
router.post('/', auth, adminCheck, uploadImage, formationsController.create);
router.put('/:id', auth, adminCheck, uploadImage, formationsController.update);
router.delete('/:id', auth, adminCheck, formationsController.delete);

module.exports = router;
