const db = require('../models/db');

// GET /api/lecons?formation_id=X ou ?module_id=X (optionnel)
// Récupère les leçons d'une formation/module, ou toutes les leçons si pas de paramètres
exports.getByFormation = async (req, res) => {
  try {
    const { formation_id, module_id } = req.query;

    let lecons;

    if (module_id) {
      // Vérifier le module
      const [modules] = await db.query(
        'SELECT id FROM modules WHERE id = ?',
        [module_id]
      );

      if (modules.length === 0) {
        return res.status(404).json({ message: 'Module non trouvé' });
      }

      // Récupérer les leçons du module
      const [result] = await db.query(
        `SELECT l.* FROM lecons l WHERE l.module_id = ? ORDER BY l.ordre ASC`,
        [module_id]
      );
      lecons = result;
    } else if (formation_id) {
      // Vérifier que la formation existe
      const [formations] = await db.query(
        'SELECT id FROM formations WHERE id = ?',
        [formation_id]
      );

      if (formations.length === 0) {
        return res.status(404).json({ message: 'Formation non trouvée' });
      }

      // Récupérer les leçons via les modules de la formation
      const [result] = await db.query(
        `SELECT l.* 
         FROM lecons l
         JOIN modules m ON l.module_id = m.id
         LEFT JOIN chapitres c ON c.id = m.chapitre_id
         WHERE COALESCE(c.formation_id, m.formation_id) = ?
         ORDER BY l.ordre ASC`,
        [formation_id]
      );
      lecons = result;
    } else {
      // Récupérer toutes les leçons (pour admin)
      const [result] = await db.query(
        `SELECT l.* FROM lecons l ORDER BY l.ordre ASC`
      );
      lecons = result;
    }

    res.json(lecons);
  } catch (err) {
    console.error('Erreur getByFormation:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// GET /api/lecons/:id
// Récupère une leçon spécifique
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const [lecons] = await db.query(
      `SELECT l.* 
       FROM lecons l
       WHERE l.id = ?`,
      [id]
    );

    if (lecons.length === 0) {
      return res.status(404).json({ message: 'Leçon non trouvée' });
    }

    res.json(lecons[0]);
  } catch (err) {
    console.error('Erreur getById:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// GET /api/lecons/:id/next
// Récupère la leçon suivante dans la formation
exports.getNext = async (req, res) => {
  try {
    const { id } = req.params;

    // D'abord récupérer la leçon actuelle avec son module
    const [lecon] = await db.query(
      'SELECT l.id, l.module_id, l.ordre FROM lecons l WHERE l.id = ?',
      [id]
    );

    if (lecon.length === 0) {
      return res.status(404).json({ message: 'Leçon non trouvée' });
    }

    const { module_id, ordre } = lecon[0];

    // Récupérer la leçon suivante du même module
    const [prochaines] = await db.query(
      `SELECT l.* 
       FROM lecons l
       WHERE l.module_id = ? AND l.ordre > ?
       ORDER BY l.ordre ASC
       LIMIT 1`,
      [module_id, ordre]
    );

    if (prochaines.length === 0) {
      return res.status(404).json({ message: 'Dernière leçon atteinte' });
    }

    res.json(prochaines[0]);
  } catch (err) {
    console.error('Erreur getNext:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// GET /api/lecons/:id/previous
// Récupère la leçon précédente dans la formation
exports.getPrevious = async (req, res) => {
  try {
    const { id } = req.params;

    // D'abord récupérer la leçon actuelle avec son module
    const [lecon] = await db.query(
      'SELECT l.id, l.module_id, l.ordre FROM lecons l WHERE l.id = ?',
      [id]
    );

    if (lecon.length === 0) {
      return res.status(404).json({ message: 'Leçon non trouvée' });
    }

    const { module_id, ordre } = lecon[0];

    // Récupérer la leçon précédente du même module
    const [precedentes] = await db.query(
      `SELECT l.* 
       FROM lecons l
       WHERE l.module_id = ? AND l.ordre < ?
       ORDER BY l.ordre DESC
       LIMIT 1`,
      [module_id, ordre]
    );

    if (precedentes.length === 0) {
      return res.status(404).json({ message: 'Première leçon atteinte' });
    }

    res.json(precedentes[0]);
  } catch (err) {
    console.error('Erreur getPrevious:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// POST /api/lecons (Admin)
// Créer une nouvelle leçon
exports.create = async (req, res) => {
  try {
    const { module_id, titre, contenu, video_url, pdf_url, ordre } = req.body;

    if (!module_id || !titre) {
      return res.status(400).json({ message: 'module_id et titre requis' });
    }

    // Vérifier le module
    const [modules] = await db.query(
      'SELECT id FROM modules WHERE id = ?',
      [module_id]
    );

    if (modules.length === 0) {
      return res.status(404).json({ message: 'Module non trouvé' });
    }

    // Créer la leçon
    const [result] = await db.query(
      `INSERT INTO lecons (module_id, titre, contenu, video_url, pdf_url, ordre)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [module_id, titre, contenu || null, video_url || null, pdf_url || null, ordre || 1]
    );

    res.status(201).json({
      id: result.insertId,
      module_id,
      titre,
      contenu: contenu || null,
      video_url: video_url || null,
      pdf_url: pdf_url || null,
      ordre: ordre || 1,
      message: 'Leçon créée avec succès'
    });
  } catch (err) {
    console.error('Erreur create:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// PUT /api/lecons/:id (Admin)
// Mettre à jour une leçon
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { module_id, titre, contenu, video_url, pdf_url, ordre } = req.body;

    if (!module_id || !titre) {
      return res.status(400).json({ message: 'module_id et titre requis' });
    }

    // Vérifier la leçon
    const [lecon_check] = await db.query(
      'SELECT id FROM lecons WHERE id = ?',
      [id]
    );

    if (lecon_check.length === 0) {
      return res.status(404).json({ message: 'Leçon non trouvée' });
    }

    // Vérifier le module
    const [modules] = await db.query(
      'SELECT id FROM modules WHERE id = ?',
      [module_id]
    );

    if (modules.length === 0) {
      return res.status(404).json({ message: 'Module non trouvé' });
    }

    // Mettre à jour
    await db.query(
      `UPDATE lecons SET module_id=?, titre=?, contenu=?, video_url=?, pdf_url=?, ordre=?
       WHERE id = ?`,
      [module_id, titre, contenu || null, video_url || null, pdf_url || null, ordre || 1, id]
    );

    res.json({
      id: parseInt(id),
      module_id,
      titre,
      contenu: contenu || null,
      video_url: video_url || null,
      pdf_url: pdf_url || null,
      ordre: ordre || 1,
      message: 'Leçon mise à jour'
    });
  } catch (err) {
    console.error('Erreur update:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// DELETE /api/lecons/:id (Admin)
// Supprimer une leçon
exports.delete = async (req, res) => {
  try {
    const { id } = req.params;

    // Vérifier la leçon
    const [lecon_check] = await db.query(
      'SELECT id FROM lecons WHERE id = ?',
      [id]
    );

    if (lecon_check.length === 0) {
      return res.status(404).json({ message: 'Leçon non trouvée' });
    }

    // Supprimer la leçon
    await db.query('DELETE FROM lecons WHERE id = ?', [id]);

    res.json({ message: 'Leçon supprimée' });
  } catch (err) {
    console.error('Erreur delete:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};
