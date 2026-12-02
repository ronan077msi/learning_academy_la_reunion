const serverError = require('../utils/serverError');
const db = require('../models/db');

// Lister les Q/A du chatbot
exports.list = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, question, reponse FROM chatbot_faq WHERE actif = 1');
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Créer une Q/A (admin only)
exports.create = async (req, res) => {
  const { question, reponse } = req.body;
  if (!question || !reponse) return res.status(400).json({ message: 'Question et réponse requises' });

  try {
    const [result] = await db.query(
      'INSERT INTO chatbot_faq (question, reponse, actif) VALUES (?, ?, ?)',
      [question, reponse, 1]
    );
    res.status(201).json({ id: result.insertId, message: 'Q/A créée' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Mettre à jour une Q/A (admin only)
exports.update = async (req, res) => {
  const { id } = req.params;
  const { question, reponse, actif } = req.body;
  try {
    await db.query(
      'UPDATE chatbot_faq SET question = ?, reponse = ?, actif = ? WHERE id = ?',
      [question, reponse, actif, id]
    );
    res.json({ message: 'Q/A mise à jour' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Supprimer une Q/A (admin only)
exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM chatbot_faq WHERE id = ?', [id]);
    res.json({ message: 'Q/A supprimée' });
  } catch (err) {
    return serverError(res, err);
  }
};
