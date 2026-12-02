const express = require('express');
const router = express.Router();
const chapitresController = require('../controllers/chapitresController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');

// Public
router.get('/', auth, chapitresController.list);

// Admin only
router.post('/', auth, adminCheck, chapitresController.create);
router.put('/:id', auth, adminCheck, chapitresController.update);
router.delete('/:id', auth, adminCheck, chapitresController.delete);

module.exports = router;
