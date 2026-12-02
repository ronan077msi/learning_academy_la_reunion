const serverError = require('../utils/serverError');
const db = require('../models/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const loginLimit = require('../middleware/loginLimit');

const invalidLogin = 'Identifiant ou PIN incorrect';
const adminPinPattern = /^\d{8,12}$/;
const dummyPinHash = bcrypt.hashSync('invalid-login', 10);

// LOGIN
exports.login = async (req, res) => {
  const identifiant = typeof req.body?.identifiant === 'string' ? req.body.identifiant.trim() : '';
  const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
  if (!identifiant || identifiant.length > 254 || !pin || Buffer.byteLength(pin) > 72) {
    return res.status(400).json({ message: 'Identifiant et PIN invalides' });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM utilisateurs WHERE identifiant = ? OR email = ? LIMIT 1',
      [identifiant, identifiant]
    );

    const user = rows[0];
    if (user && !loginLimit.byAccount(user, res)) return;
    const pinValide = await bcrypt.compare(pin, user?.pin || dummyPinHash);

    if (!pinValide || !user?.actif) {
      return res.status(401).json({ message: invalidLogin });
    }
    loginLimit.clearAccount(user);

    const token = jwt.sign(
      { id: user.id, role: user.role, nom: user.nom },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', audience: 'learning-academy-api', expiresIn: user.role === 'admin' ? '1h' : '4h' }
    );

    res.set('Cache-Control', 'no-store').json({
      message: 'Connexion réussie',
      token,
      user: {
        id: user.id,
        identifiant: user.identifiant,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role
      }
    });

  } catch (err) {
    console.error('Login error:', err.message, err.code);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// CHANGER PIN
exports.changePin = async (req, res) => {
  const userId = req.user?.id;
  const { ancien_pin, nouveau_pin } = req.body || {};
  if (!userId) return res.status(401).json({ message: 'Authentification requise' });
  if (!ancien_pin || !/^\d{4,12}$/.test(String(nouveau_pin || ''))) {
    return res.status(400).json({ message: 'Ancien PIN requis et nouveau PIN de 4 à 12 chiffres requis' });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM utilisateurs WHERE id = ?',
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }

    const user = rows[0];
    if (user.role === 'admin' && !adminPinPattern.test(String(nouveau_pin))) {
      return res.status(400).json({ message: 'Le PIN administrateur doit contenir de 8 à 12 chiffres' });
    }
    const pinValide = await bcrypt.compare(ancien_pin, user.pin);

    if (!pinValide) {
      return res.status(401).json({ message: 'Ancien PIN incorrect' });
    }

    const nouveauPinHash = await bcrypt.hash(nouveau_pin, 10);

    await db.query(
      'UPDATE utilisateurs SET pin = ? WHERE id = ?',
      [nouveauPinHash, user.id]
    );

    res.json({ message: 'PIN modifié avec succès' });

  } catch (err) {
    console.error('Change PIN error:', err.message, err.code);
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Lister les admins
exports.listAdmins = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, identifiant, nom, email FROM utilisateurs WHERE role = 'admin'"
    );
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Modifier PIN admin
exports.updateAdminPin = async (req, res) => {
  const { id } = req.params;
  const { ancien_pin, nouveau_pin } = req.body;
  if (typeof ancien_pin !== 'string' || typeof nouveau_pin !== 'string' || !adminPinPattern.test(nouveau_pin)) {
    return res.status(400).json({ message: 'Ancien PIN requis et nouveau PIN administrateur de 8 à 12 chiffres requis' });
  }

  try {
    const [rows] = await db.query("SELECT * FROM utilisateurs WHERE id = ? AND role = 'admin'", [id]);
    if (!rows.length) return res.status(404).json({ message: 'Admin introuvable' });

    const pinValide = await bcrypt.compare(ancien_pin, rows[0].pin);
    if (!pinValide) return res.status(401).json({ message: 'Ancien PIN incorrect' });

    const hash = await bcrypt.hash(nouveau_pin, 10);
    await db.query('UPDATE utilisateurs SET pin = ? WHERE id = ?', [hash, id]);
    res.json({ message: 'PIN modifié avec succès' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Modifier identifiant admin
exports.updateAdminIdentifiant = async (req, res) => {
  const { id } = req.params;
  const { nouvel_identifiant, pin_confirmation } = req.body;
  if (!nouvel_identifiant || !pin_confirmation) return res.status(400).json({ message: 'Champs requis' });

  try {
    const [rows] = await db.query('SELECT * FROM utilisateurs WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Admin introuvable' });

    const pinValide = await bcrypt.compare(pin_confirmation, rows[0].pin);
    if (!pinValide) return res.status(401).json({ message: 'PIN incorrect' });

    // Vérifier que le nouvel identifiant n'existe pas
    const [existing] = await db.query(
      'SELECT id FROM utilisateurs WHERE identifiant = ? AND id != ?',
      [nouvel_identifiant, id]
    );
    if (existing.length) return res.status(400).json({ message: 'Identifiant déjà utilisé' });

    await db.query('UPDATE utilisateurs SET identifiant = ? WHERE id = ?', [nouvel_identifiant, id]);
    res.json({ message: 'Identifiant modifié avec succès' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Modifier email admin
exports.updateAdminEmail = async (req, res) => {
  const { id } = req.params;
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: 'Email requis' });

  try {
    await db.query('UPDATE utilisateurs SET email = ? WHERE id = ?', [email, id]);
    res.json({ message: 'Email modifié avec succès' });
  } catch (err) {
    console.error('UPDATE EMAIL ERROR:', err.message, err.code);
    return serverError(res, err);
  }
};
