const db = require('../models/db');
const quiz = require('../models/quizFormation');

const formations = {
  quiz: `SELECT ${quiz.formationId} AS formation_id ${quiz.sources} WHERE q.id = ?`,
  formation: 'SELECT id AS formation_id FROM formations WHERE id = ?',
  module: `
    SELECT COALESCE(c.formation_id, m.formation_id) AS formation_id
    FROM modules m LEFT JOIN chapitres c ON c.id = m.chapitre_id
    WHERE m.id = ?
  `,
  lecon: `
    SELECT COALESCE(c.formation_id, m.formation_id) AS formation_id
    FROM lecons l JOIN modules m ON m.id = l.module_id
    LEFT JOIN chapitres c ON c.id = m.chapitre_id
    WHERE l.id = ?
  `
};

module.exports = function formationAccess(selectObject) {
  return async (req, res, next) => {
    const [type, id] = selectObject(req);
    if (type === null) {
      if (req.user.role === 'admin') return next();
      return res.sendStatus(403);
    }
    if (!['number', 'string'].includes(typeof id) || !/^\d+$/.test(String(id)) ||
        !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }
    if (req.user.role === 'admin') return next();

    try {
      const [rows] = await db.query(
        `SELECT EXISTS (
           SELECT 1 FROM inscriptions i
           WHERE i.formation_id = objet.formation_id AND i.utilisateur_id = ?
             AND i.statut IN ('en_cours', 'terminee')
         ) AS autorise FROM (${formations[type]}) AS objet`,
        [req.user.id, Number(id)]
      );
      if (!rows.length) return res.sendStatus(404);
      if (!rows[0].autorise) return res.sendStatus(403);
      next();
    } catch (err) {
      next(err);
    }
  };
};
