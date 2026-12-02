const express = require('express');
const router = express.Router();
const quizController = require('../controllers/quizController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const formationAccess = require('../middleware/formationAccess');
const uploadPdf = require('../middleware/upload')('file', 'pdf');
const readQuiz = formationAccess(req => ['quiz', req.params.id]);

// ── ROUTES FIXES (avant /:id) ──
router.get('/questions/:id', auth, readQuiz, quizController.getQuestions);
router.delete('/questions/:id', auth, adminCheck, quizController.deleteQuestion);
router.post('/cas-pratique', auth, adminCheck, uploadPdf, quizController.createCasPratique);

// ── QUIZ CRUD ──
router.get('/', auth, quizController.list);
router.post('/', auth, adminCheck, quizController.create);
router.get('/:id', auth, readQuiz, quizController.get);
router.put('/:id', auth, adminCheck, quizController.update);
router.delete('/:id', auth, adminCheck, quizController.delete);

// ── QUESTIONS PAR QUIZ ──
router.get('/:id/questions', auth, readQuiz, quizController.getQuestions);
router.post('/:id/questions', auth, adminCheck, quizController.addQuestion);

router.post('/submit', auth,
  formationAccess(req => ['quiz', req.body?.quiz_id]),
  quizController.submit);
router.get('/check/:quiz_id/:eleve_id', auth,
  formationAccess(req => ['quiz', req.params.quiz_id]),
  quizController.checkQuizCompleted);

// Récupérer les résultats d'un élève
router.get('/results/:eleve_id', auth, quizController.getResults);

module.exports = router;
