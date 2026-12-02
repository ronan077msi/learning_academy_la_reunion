const serverError = require('../utils/serverError');
const db = require('../models/db');

// Lister les modules d'un chapitre
exports.listByChapter = async (req, res) => {
  const { chapitre_id } = req.params;
  try {
    const [rows] = await db.query(
      'SELECT * FROM modules WHERE chapitre_id = ? ORDER BY ordre ASC',
      [chapitre_id]
    );
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Lister les modules (par formation_id ou tous)
exports.list = async (req, res) => {
  const { formation_id } = req.query;
  try {
    let query = 'SELECT * FROM modules';
    let params = [];
    
    if (formation_id) {
      query += ' WHERE formation_id = ?';
      params.push(formation_id);
    }
    
    query += ' ORDER BY ordre ASC';
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Créer un module (admin only)
exports.create = async (req, res) => {
  const { chapitre_id, formation_id, titre, ordre } = req.body;
  
  // Accepter chapitre_id OU formation_id pour backward compatibility
  if (!titre || (!chapitre_id && !formation_id)) {
    return res.status(400).json({ message: 'titre et (chapitre_id ou formation_id) requis' });
  }

  try {
    let finalFormationId = formation_id;
    
    // Si chapitre_id est fourni, get formation_id du chapitre
    if (chapitre_id) {
      const [chapitres] = await db.query(
        'SELECT formation_id FROM chapitres WHERE id = ?',
        [chapitre_id]
      );
      if (chapitres.length === 0) {
        return res.status(404).json({ message: 'Chapitre non trouvé' });
      }
      finalFormationId = chapitres[0].formation_id;
    }

    const [result] = await db.query(
      'INSERT INTO modules (formation_id, chapitre_id, titre, ordre) VALUES (?, ?, ?, ?)',
      [finalFormationId, chapitre_id || null, titre, ordre || 1]
    );
    res.status(201).json({ id: result.insertId, message: 'Module créé' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Mettre à jour un module (admin only)
exports.update = async (req, res) => {
  const { id } = req.params;
  const { titre, ordre, chapitre_id } = req.body;
  try {
    await db.query(
      'UPDATE modules SET titre = ?, ordre = ?, chapitre_id = ? WHERE id = ?',
      [titre, ordre || 1, chapitre_id || null, id]
    );
    res.json({ message: 'Module mis à jour' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Supprimer un module (admin only)
exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM modules WHERE id = ?', [id]);
    res.json({ message: 'Module supprimé' });
  } catch (err) {
    return serverError(res, err);
  }
};
