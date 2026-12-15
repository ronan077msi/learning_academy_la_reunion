const serverError = require('../utils/serverError');
const db = require('../models/db');
const path = require('path');
const fs = require('fs').promises;

// 📤 Upload PDF pour une leçon
exports.uploadLessonFile = async (req, res) => {
  const { lecon_id } = req.params;
  
  if (!req.file) {
    return res.status(400).json({ message: 'Aucun fichier sélectionné' });
  }

  try {
    const file_type = 'pdf';
    const file_url = `/uploads/${req.file.filename}`;
    const file_size = req.file.size;

    // Enregistrer dans la base de données
    const [result] = await db.query(
      'INSERT INTO fichiers_lecon (lecon_id, nom_fichier, chemin_fichier, type_fichier, taille) VALUES (?, ?, ?, ?, ?)',
      [lecon_id, req.file.originalname, file_url, file_type, file_size]
    );

    res.status(201).json({
      id: result.insertId,
      nom: req.file.originalname,
      url: file_url,
      type: file_type,
      taille: file_size
    });
  } catch (err) {
    return serverError(res, err);
  }
};

//  Upload vidéo pour une leçon
exports.uploadLessonVideo = async (req, res) => {
  const { lecon_id } = req.params;
  if (!req.file) return res.status(400).json({ message: 'Aucune vidéo sélectionnée' });

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const video_url = `/uploads/${req.file.filename}`;
    const video_size = req.file.size;

    // Mettre à jour la leçon
    await connection.query(
      'UPDATE lecons SET video_url = ? WHERE id = ?',
      [video_url, lecon_id]
    );

    // Enregistrer aussi dans fichiers_lecon pour affichage
    const [result] = await connection.query(
      'INSERT INTO fichiers_lecon (lecon_id, nom_fichier, chemin_fichier, type_fichier, taille) VALUES (?, ?, ?, ?, ?)',
      [lecon_id, req.file.originalname, video_url, 'video', video_size]
    );
    await connection.commit();

    res.status(200).json({
      id: result.insertId,
      video_url,
      taille: video_size,
      message: 'Vidéo uploadée avec succès'
    });
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        connection.destroy();
        connection = undefined;
        console.error('Annulation du téléversement vidéo:', rollbackError.code);
      }
    }
    return serverError(res, err);
  } finally {
    connection?.release();
  }
};

// Le lecteur élève utilise video_url pour les vidéos locales et YouTube.
exports.setLessonYouTube = async (req, res) => {
  let id;
  try {
    const url = new URL(req.body?.url);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.port) {
      if (url.hostname === 'youtu.be') {
        id = url.pathname.slice(1);
      } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
        id = url.pathname === '/watch' ? url.searchParams.get('v')
          : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1];
      }
    }
  } catch {
    // Une URL incomplète reçoit le même message que les autres formats invalides.
  }
  if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    return res.status(400).json({ message: 'Saisissez le lien d’une vidéo YouTube.' });
  }
  const video_url = 'https://www.youtube.com/watch?v=' + id;
  try {
    const [result] = await db.query('UPDATE lecons SET video_url = ? WHERE id = ?', [video_url, req.params.lecon_id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Leçon introuvable.' });
    res.json({ video_url });
  } catch (err) {
    return serverError(res, err);
  }
};

// 📎 Récupérer les fichiers d'une leçon
exports.getLessonFiles = async (req, res) => {
  const { lecon_id } = req.params;
  
  try {
    const [files] = await db.query(
      'SELECT id, nom_fichier, chemin_fichier, type_fichier, taille, created_at FROM fichiers_lecon WHERE lecon_id = ? ORDER BY created_at DESC',
      [lecon_id]
    );

    res.json(files);
  } catch (err) {
    return serverError(res, err);
  }
};

// Supprimer un fichier
exports.deleteFile = async (req, res) => {
  const { file_id } = req.params;
  
  try {
    // Récupérer le chemin du fichier
    const [files] = await db.query('SELECT chemin_fichier FROM fichiers_lecon WHERE id = ?', [file_id]);
    
    if (files.length === 0) {
      return res.status(404).json({ message: 'Fichier non trouvé' });
    }

    const filePath = path.join(__dirname, '../..', files[0].chemin_fichier);
    
    // Supprimer le fichier physique
    try {
      await fs.unlink(filePath);
    } catch (e) {
      console.warn('Fichier physique non trouvé:', filePath);
    }

    // Supprimer de la base de données
    await db.query('DELETE FROM fichiers_lecon WHERE id = ?', [file_id]);

    res.json({ message: 'Fichier supprimé' });
  } catch (err) {
    return serverError(res, err);
  }
};

// 📊 Récupérer statistiques upload
exports.getUploadStats = async (req, res) => {
  try {
    const [stats] = await db.query(`
      SELECT 
        COUNT(*) as total_files,
        SUM(taille) as total_size,
        COUNT(DISTINCT lecon_id) as lessons_with_files
      FROM fichiers_lecon
    `);

    res.json({
      total_fichiers: stats[0].total_files,
      taille_totale_mo: Math.round((stats[0].total_size || 0) / 1024 / 1024),
      lecons_avec_fichiers: stats[0].lessons_with_files
    });
  } catch (err) {
    return serverError(res, err);
  }
};
