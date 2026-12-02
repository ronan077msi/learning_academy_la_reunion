const db = require('../models/db');

// GET /api/notes - Récupérer toutes les notes de l'utilisateur
exports.getAll = async (req, res) => {
  const utilisateur_id = req.user.id;

  try {
    const [notes] = await db.query(
      `SELECT n.*, l.titre as lecon_titre, m.titre as module_titre, f.titre as formation_titre
       FROM notes n
       JOIN lecons l ON n.lecon_id = l.id
       JOIN modules m ON l.module_id = m.id
       JOIN formations f ON m.formation_id = f.id
       WHERE n.eleve_id = ?
       ORDER BY n.updated_at DESC`,
      [utilisateur_id]
    );

    res.json(notes || []);
  } catch (err) {
    console.error('Erreur récupération toutes notes:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// GET /api/notes/:lecon_id - Récupérer les notes d'une leçon
exports.get = async (req, res) => {
  const { lecon_id } = req.params;
  const utilisateur_id = req.user.id;

  try {
    const [notes] = await db.query(
      'SELECT id, contenu FROM notes WHERE eleve_id = ? AND lecon_id = ?',
      [utilisateur_id, lecon_id]
    );

    if (notes.length === 0) {
      return res.json({ contenu: '' });
    }

    res.json(notes[0]);
  } catch (err) {
    console.error('Erreur récupération notes:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// POST /api/notes - Sauvegarder les notes d'une leçon
exports.save = async (req, res) => {
  const { lecon_id, contenu } = req.body;
  const utilisateur_id = req.user.id;

  if (!lecon_id) {
    return res.status(400).json({ message: 'lecon_id requis' });
  }

  try {
    // Vérifier si note existe déjà
    const [existing] = await db.query(
      'SELECT id FROM notes WHERE eleve_id = ? AND lecon_id = ?',
      [utilisateur_id, lecon_id]
    );

    if (existing.length) {
      // Mettre à jour
      await db.query(
        'UPDATE notes SET contenu = ?, updated_at = NOW() WHERE eleve_id = ? AND lecon_id = ?',
        [contenu || '', utilisateur_id, lecon_id]
      );
    } else {
      // Créer
      await db.query(
        'INSERT INTO notes (eleve_id, lecon_id, contenu) VALUES (?, ?, ?)',
        [utilisateur_id, lecon_id, contenu || '']
      );
    }

    res.json({ message: 'Notes enregistrées' });
  } catch (err) {
    console.error('Erreur sauvegarde notes:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// DELETE /api/notes/:lecon_id - Supprimer les notes d'une leçon
exports.delete = async (req, res) => {
  const { lecon_id } = req.params;
  const utilisateur_id = req.user.id;

  try {
    await db.query(
      'DELETE FROM notes WHERE eleve_id = ? AND lecon_id = ?',
      [utilisateur_id, lecon_id]
    );

    res.json({ message: 'Notes supprimées' });
  } catch (err) {
    console.error('Erreur suppression notes:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// GET /api/notes/eleve/:eleve_id 
exports.getByEleve = async (req, res) => {
  const { eleve_id } = req.params;
  const utilisateur_id = req.user.id;
  
  // Vérifier que l'utilisateur demande ses propres notes ou est admin
  if (utilisateur_id != eleve_id && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès non autorisé' });
  }
  
  try {
    const [notes] = await db.query(
      `SELECT n.*, l.titre as lecon_titre, m.titre as module_titre, f.titre as formation_titre, f.id as formation_id
       FROM notes n
       JOIN lecons l ON n.lecon_id = l.id
       JOIN modules m ON l.module_id = m.id
       JOIN formations f ON m.formation_id = f.id
       WHERE n.eleve_id = ?
       ORDER BY n.updated_at DESC`,
      [eleve_id]
    );

    res.json(notes || []);
  } catch (err) {
    console.error('Erreur getByEleve:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};