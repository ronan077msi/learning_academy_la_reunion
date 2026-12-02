const express = require('express');
const router = express.Router();
const ressourcesController = require('../controllers/ressourcesController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const uploadResource = require('../middleware/upload')('file', 'resource');
const formationAccess = require('../middleware/formationAccess');

router.get('/all', auth, adminCheck, ressourcesController.getAllAdmin);
router.get('/formation/:formation_id', auth,
  formationAccess(req => ['formation', req.params.formation_id]),
  ressourcesController.getByFormation);
router.get('/', auth, ressourcesController.getAll);
router.post('/', auth, adminCheck, uploadResource, ressourcesController.create);
router.delete('/:id', auth, adminCheck, ressourcesController.delete);

module.exports = router;
