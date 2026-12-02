const serverError = require('../utils/serverError');
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const eleveAccess = require('../middleware/eleveAccess')('eleve_id');

router.get('/eleve/:eleve_id', auth, eleveAccess, async (req, res) => {
  const { eleve_id } = req.params;
  const db = require('../models/db');
  
  try {
    const [rows] = await db.query(
      'SELECT lecon_id FROM progression WHERE eleve_id = ? AND termine = 1',
      [eleve_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Erreur progression:', err.message);
    return serverError(res, err);
  }
});

module.exports = router;
