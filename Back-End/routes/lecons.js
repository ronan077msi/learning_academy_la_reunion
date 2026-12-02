const express = require('express');
const router = express.Router();
const leconsController = require('../controllers/leconsController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const formationAccess = require('../middleware/formationAccess');

const lessonAccess = formationAccess(req => ['lecon', req.params.id]);
const listAccess = formationAccess(req => {
  if (req.query.module_id !== undefined) return ['module', req.query.module_id];
  if (req.query.formation_id !== undefined) return ['formation', req.query.formation_id];
  return [null];
});

// Récupérer les leçons d'une formation
router.get('/', auth, listAccess, leconsController.getByFormation);

// Créer une leçon (Admin)
router.post('/', auth, adminCheck, leconsController.create);

// Récupérer une leçon spécifique
router.get('/:id', auth, lessonAccess, leconsController.getById);

// Mettre à jour une leçon (Admin)
router.put('/:id', auth, adminCheck, leconsController.update);

// Supprimer une leçon (Admin)
router.delete('/:id', auth, adminCheck, leconsController.delete);

// Récupérer la leçon suivante
router.get('/:id/next', auth, lessonAccess, leconsController.getNext);

// Récupérer la leçon précédente
router.get('/:id/previous', auth, lessonAccess, leconsController.getPrevious);

module.exports = router;
