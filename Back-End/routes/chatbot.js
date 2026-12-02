const serverError = require('../utils/serverError');
const express = require('express');
const router = express.Router();
const db = require('../models/db');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');

// GET
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM chatbot_faq WHERE actif = 1');
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
});

// POST 
router.post('/', auth, adminCheck, async (req, res) => {
  const { question, reponse } = req.body;
  try {
    await db.query('INSERT INTO chatbot_faq (question, reponse) VALUES (?, ?)', [question, reponse]);
    res.json({ message: 'FAQ ajoutée' });
  } catch (err) {
    return serverError(res, err);
  }
});

// PUT 
router.put('/:id', auth, adminCheck, async (req, res) => {
  const { question, reponse, actif } = req.body;
  try {
    await db.query('UPDATE chatbot_faq SET question=?, reponse=?, actif=COALESCE(?, actif) WHERE id=?',
      [question, reponse, actif ?? null, req.params.id]);
    res.json({ message: 'FAQ mise à jour' });
  } catch (err) {
    return serverError(res, err);
  }
});

// DELETE
router.delete('/:id', auth, adminCheck, async (req, res) => {
  try {
    await db.query('DELETE FROM chatbot_faq WHERE id = ?', [req.params.id]);
    res.json({ message: 'FAQ supprimée' });
  } catch (err) {
    return serverError(res, err);
  }
});

module.exports = router;
