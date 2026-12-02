const serverError = require('../utils/serverError');
const db = require('../models/db');

// Lister les leçons d'un module
exports.list = async (req, res) => {
  const { module_id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM lecons WHERE module_id = ? ORDER BY ordre', [module_id]);
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Récupérer une leçon (avec ses quiz associés)
exports.get = async (req, res) => {
  const { id } = req.params;
  try {
    const [lecon] = await db.query('SELECT * FROM lecons WHERE id = ?', [id]);
    if (!lecon.length) return res.status(404).json({ message: 'Leçon non trouvée' });

    const [quiz] = await db.query('SELECT * FROM quiz WHERE lecon_id = ?', [id]);
    res.json({ ...lecon[0], quiz });
  } catch (err) {
    return serverError(res, err);
  }
};

// Créer une leçon (admin only)
exports.create = async (req, res) => {
  const { module_id, titre, contenu, video_url, pdf_url, ordre } = req.body;
  if (!module_id || !titre) return res.status(400).json({ message: 'module_id et titre requis' });

  try {
    const [result] = await db.query(
      'INSERT INTO lecons (module_id, titre, contenu, video_url, pdf_url, ordre) VALUES (?, ?, ?, ?, ?, ?)',
      [module_id, titre, contenu || null, video_url || null, pdf_url || null, ordre || 0]
    );
    res.status(201).json({ id: result.insertId, message: 'Leçon créée' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Mettre à jour une leçon (admin only)
exports.update = async (req, res) => {
  const { id } = req.params;
  const { titre, contenu, video_url, pdf_url, ordre } = req.body;
  try {
    await db.query(
      'UPDATE lecons SET titre = ?, contenu = ?, video_url = ?, pdf_url = ?, ordre = ? WHERE id = ?',
      [titre, contenu, video_url, pdf_url, ordre, id]
    );
    res.json({ message: 'Leçon mise à jour' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Supprimer une leçon (admin only)
exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM lecons WHERE id = ?', [id]);
    res.json({ message: 'Leçon supprimée' });
  } catch (err) {
    return serverError(res, err);
  }
};
