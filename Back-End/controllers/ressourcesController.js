const serverError = require('../utils/serverError');
const db = require('../models/db');
const path = require('path');

exports.getByFormation = async (req, res) => {
  try {
    const { formation_id } = req.params;
    // Récupérer les ressources
    const [ressources] = await db.query(
      `SELECT r.* FROM ressources r
       WHERE r.formation_id = ?
       ORDER BY r.id`,
      [formation_id]
    );

    res.json(ressources || []);
  } catch (err) {
    console.error('Erreur getRessources:', err);
    return serverError(res, err);
  }
};

exports.getAll = async (req, res) => {
  try {
    const utilisateur_id = req.user.id;

    // Récupérer toutes les ressources des formations de l'utilisateur
    const [ressources] = await db.query(
      `SELECT r.*, f.titre as formation_titre
       FROM ressources r
       JOIN formations f ON r.formation_id = f.id
       WHERE f.id IN (
         SELECT formation_id FROM inscriptions WHERE utilisateur_id = ?
           AND statut IN ('en_cours', 'terminee')
       )
       ORDER BY f.titre, r.id`,
      [utilisateur_id]
    );

    res.json(ressources || []);
  } catch (err) {
    console.error('Erreur getAllRessources:', err);
    return serverError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { titre, formation_id, type } = req.body;
    let url = '';

    // Si un fichier a été uploadé
    if (req.file) {
      url = `/uploads/${req.file.filename}`;
    } else if (req.body.fichier_url) {
      url = req.body.fichier_url; // URL externe
    }

    if (!titre || !formation_id) {
      return res.status(400).json({ error: 'Titre et formation requis' });
    }

    // Déterminer le type automatiquement si fichier upload
    let resourceType = type || 'pdf';
    if (req.file) {
      if (req.file.mimetype.startsWith('video')) {
        resourceType = 'video';
      } else if (req.file.mimetype === 'application/pdf') {
        resourceType = 'pdf';
      } else if (req.file.mimetype.startsWith('image')) {
        resourceType = 'image';
      }
    }

    const [result] = await db.query(
      'INSERT INTO ressources (titre, formation_id, type, fichier_url) VALUES (?, ?, ?, ?)',
      [titre, formation_id, resourceType, url]
    );

    res.json({ 
      id: result.insertId, 
      titre, 
      formation_id, 
      type: resourceType, 
      fichier_url: url,
      filename: req.file?.filename
    });
  } catch (err) {
    console.error('Erreur createRessource:', err);
    return serverError(res, err);
  }
};

exports.delete = async (req, res) => {
  try {
    const { id } = req.params;

    // Récupérer l'URL du fichier
    const [ressource] = await db.query('SELECT fichier_url FROM ressources WHERE id = ?', [id]);
    if (ressource.length > 0 && ressource[0].fichier_url.startsWith('/uploads/')) {
      // Optionnel: supprimer le fichier physique
      const fs = require('fs');
      const filePath = path.join(__dirname, '..', ressource[0].fichier_url);
      fs.unlink(filePath, (err) => {
        if (err) console.error('Erreur suppression fichier:', err);
      });
    }

    await db.query('DELETE FROM ressources WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Erreur deleteRessource:', err);
    return serverError(res, err);
  }
};

exports.getAllAdmin = async (req, res) => {
  try {
    const [ressources] = await db.query(
      `SELECT r.*, f.titre as formation_titre
       FROM ressources r
       JOIN formations f ON r.formation_id = f.id
       ORDER BY f.titre, r.id`
    );
    res.json(ressources || []);
  } catch (err) {
    console.error('Erreur getAllAdmin:', err);
    return serverError(res, err);
  }
};
