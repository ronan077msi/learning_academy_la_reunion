const serverError = require('../utils/serverError');
const db = require('../models/db');

// Lister tous les certificats (admin only)
exports.list = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT c.id, c.eleve_id, c.formation_id, c.code_unique, c.date_obtention,
             u.identifiant, u.nom, f.titre as formation_titre
      FROM certificats c
      JOIN utilisateurs u ON c.eleve_id = u.id
      JOIN formations f ON c.formation_id = f.id
      ORDER BY c.date_obtention DESC
      LIMIT 200
    `);
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Récupérer certificats d'un élève spécifique
exports.byEleve = async (req, res) => {
  const { eleve_id } = req.params;
  try {
    const [rows] = await db.query(`
      SELECT c.id, c.code_unique, c.date_obtention, f.titre as formation_titre
      FROM certificats c
      JOIN formations f ON c.formation_id = f.id
      WHERE c.eleve_id = ?
    `, [eleve_id]);
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Créer un certificat (admin only)
exports.create = async (req, res) => {
  const { eleve_id, formation_id } = req.body;
  if (!eleve_id || !formation_id) return res.status(400).json({ message: 'eleve_id et formation_id requis' });

  try {
    const code = 'CERT-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9).toUpperCase();
    const [result] = await db.query(
      'INSERT INTO certificats (eleve_id, formation_id, code_unique) VALUES (?, ?, ?)',
      [eleve_id, formation_id, code]
    );
    res.status(201).json({ id: result.insertId, code_unique: code, message: 'Certificat créé' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Supprimer un certificat (admin only)
exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM certificats WHERE id = ?', [id]);
    res.json({ message: 'Certificat supprimé' });
  } catch (err) {
    return serverError(res, err);
  }
};


