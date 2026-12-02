const express = require('express');
const router = express.Router();
const notesController = require('../controllers/notesController');
const auth = require('../middleware/auth');

// Lister toutes les notes de l'utilisateur
router.get('/', auth, notesController.getAll);

// Récupérer les notes d'un élève
router.get('/eleve/:eleve_id', auth, notesController.getByEleve);

// Récupérer les notes d'une leçon
router.get('/:lecon_id', auth, notesController.get);

// Sauvegarder les notes d'une leçon
router.post('/', auth, notesController.save);

// Supprimer les notes d'une leçon
router.delete('/:lecon_id', auth, notesController.delete);

module.exports = router;