const db = require('../models/db');

// GET /api/chapitres?formation_id=X
// Récupère les chapitres d'une formation
exports.list = async (req, res) => {
  const { formation_id } = req.query;

  if (!formation_id) {
    return res.status(400).json({ message: 'formation_id requis' });
  }

  try {
    const [chapitres] = await db.query(
      'SELECT * FROM chapitres WHERE formation_id = ? ORDER BY ordre ASC',
      [formation_id]
    );
    res.json(chapitres);
  } catch (err) {
    console.error('Erreur list:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// POST /api/chapitres
// Créer un chapitre
exports.create = async (req, res) => {
  const { formation_id, titre, description, ordre } = req.body;

  if (!formation_id || !titre) {
    return res.status(400).json({ message: 'formation_id et titre requis' });
  }

  try {
    // Vérifier la formation
    const [formations] = await db.query(
      'SELECT id FROM formations WHERE id = ?',
      [formation_id]
    );

    if (formations.length === 0) {
      return res.status(404).json({ message: 'Formation non trouvée' });
    }

    // Créer le chapitre
    const [result] = await db.query(
      `INSERT INTO chapitres (formation_id, titre, description, ordre)
       VALUES (?, ?, ?, ?)`,
      [formation_id, titre, description || null, ordre || 1]
    );

    res.status(201).json({
      id: result.insertId,
      formation_id,
      titre,
      description: description || null,
      ordre: ordre || 1,
      message: 'Chapitre créé'
    });
  } catch (err) {
    console.error('Erreur create:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// PUT /api/chapitres/:id
// Mettre à jour un chapitre
exports.update = async (req, res) => {
  const { id } = req.params;
  const { titre, description, ordre } = req.body;

  if (!titre) {
    return res.status(400).json({ message: 'titre requis' });
  }

  try {
    // Vérifier le chapitre
    const [chapitre_check] = await db.query(
      'SELECT id FROM chapitres WHERE id = ?',
      [id]
    );

    if (chapitre_check.length === 0) {
      return res.status(404).json({ message: 'Chapitre non trouvé' });
    }

    // Mettre à jour
    await db.query(
      `UPDATE chapitres SET titre = ?, description = ?, ordre = ? WHERE id = ?`,
      [titre, description || null, ordre || 1, id]
    );

    res.json({ id: parseInt(id), titre, description, ordre, message: 'Chapitre mis à jour' });
  } catch (err) {
    console.error('Erreur update:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// DELETE /api/chapitres/:id
// Supprimer un chapitre
exports.delete = async (req, res) => {
  const { id } = req.params;

  try {
    // Vérifier le chapitre
    const [chapitre_check] = await db.query(
      'SELECT id FROM chapitres WHERE id = ?',
      [id]
    );

    if (chapitre_check.length === 0) {
      return res.status(404).json({ message: 'Chapitre non trouvé' });
    }

    // Supprimer le chapitre (supprime aussi les modules et leçons associées cascade)
    await db.query('DELETE FROM chapitres WHERE id = ?', [id]);

    res.json({ message: 'Chapitre supprimé' });
  } catch (err) {
    console.error('Erreur delete:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};
