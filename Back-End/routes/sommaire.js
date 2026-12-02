const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const formationAccess = require('../middleware/formationAccess');
const sommaireController = require('../controllers/sommaireController');

/**
 * GET /api/sommaire/:formation_id
 * Récupère la structure complète d'une formation (chapitre → modules → leçons → quiz)
 * Accessible aux administrateurs et aux élèves inscrits
 */
router.get('/:formation_id', auth,
  formationAccess(req => ['formation', req.params.formation_id]),
  sommaireController.getFormationSommaire);

module.exports = router;
