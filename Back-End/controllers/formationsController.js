const serverError = require('../utils/serverError');
const db = require('../models/db');

exports.list = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, titre, description, image, image_url, categorie, statut, niveau, duree, prix, prix_visible, certificat_actif, certificat_mode, certificat_email FROM formations ORDER BY created_at DESC LIMIT 200'
    );
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

exports.count = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT COUNT(*) AS count FROM formations');
    res.json({ count: rows[0].count });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.get = async (req, res) => {
  const { id } = req.params;
  try {
    const [formation] = await db.query('SELECT * FROM formations WHERE id = ?', [id]);
    if (!formation.length) return res.status(404).json({ message: 'Formation non trouvée' });
    const [modules] = await db.query(
      'SELECT id, titre, ordre FROM modules WHERE formation_id = ? ORDER BY ordre', [id]
    );
    res.json({ ...formation[0], modules });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.create = async (req, res) => {
  const { titre, description, categorie, image_url, statut, niveau, duree, prix, prix_visible, certificat_actif, certificat_mode, certificat_email } = req.body;
  if (!titre) return res.status(400).json({ message: 'Titre requis' });
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : (image_url || null);
  const prixVisible = prix_visible === undefined ? 1 : Number(prix_visible) === 0 ? 0 : 1;
  try {
    const [result] = await db.query(
      `INSERT INTO formations (titre, description, categorie, image_url, statut, niveau, duree, prix, prix_visible, certificat_actif, certificat_mode, certificat_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [titre, description || null, categorie || null, imageUrl, statut || 'publie', niveau || 'debutant', duree || null, prix || 0, prixVisible, certificat_actif !== undefined ? certificat_actif : 1, certificat_mode || 'auto', certificat_email || null]
    );
    res.status(201).json({ id: result.insertId, message: 'Formation créée' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.update = async (req, res) => {
  const { id } = req.params;
  const { titre, description, categorie, image_url, statut, niveau, duree, prix, prix_visible, certificat_actif, certificat_mode, certificat_email } = req.body;
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : (image_url || null);
  const prixVisible = prix_visible === undefined ? null : Number(prix_visible) === 0 ? 0 : 1;
  try {
    await db.query(
      `UPDATE formations SET titre=?, description=?, categorie=?, image_url=?, statut=?, niveau=?, duree=?, prix=?, prix_visible=COALESCE(?, prix_visible), certificat_actif=?, certificat_mode=?, certificat_email=? WHERE id=?`,
      [titre, description || null, categorie || null, imageUrl, statut || 'publie', niveau || 'debutant', duree || null, prix || 0, prixVisible, certificat_actif !== undefined ? certificat_actif : 1, certificat_mode || 'auto', certificat_email || null, id]
    );
    res.json({ message: 'Formation mise à jour' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM formations WHERE id = ?', [id]);
    res.json({ message: 'Formation supprimée' });
  } catch (err) {
    return serverError(res, err);
  }
};
