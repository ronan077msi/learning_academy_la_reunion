const express = require('express');
const router = express.Router();
const certificatsController = require('../controllers/certificatsController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const eleveAccess = require('../middleware/eleveAccess')('eleve_id');

router.get('/all', auth, adminCheck, certificatsController.list);
router.get('/eleve/:eleve_id', auth, eleveAccess, certificatsController.byEleve);
router.post('/admin/create', auth, adminCheck, certificatsController.create);
router.delete('/admin/:id', auth, adminCheck, certificatsController.delete);

module.exports = router;
