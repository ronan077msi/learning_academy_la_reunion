const db = require('../models/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// LOGIN
exports.login = async (req, res) => {
  const { identifiant, pin } = req.body;

  try {
    const [rows] = await db.query(
      'SELECT * FROM utilisateurs WHERE identifiant = ? OR email = ?',
      [identifiant, identifiant]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Identifiant introuvable' });
    }

    const user = rows[0];
    const pinValide = await bcrypt.compare(pin, user.pin);

    if (!pinValide) {
      return res.status(401).json({ message: 'PIN incorrect' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, nom: user.nom },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      message: 'Connexion réussie',
      token,
      user: {
        id: user.id,
        nom: user.nom,
        email: user.email,
        role: user.role
      }
    });

  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};

// CHANGER PIN
exports.changePin = async (req, res) => {
  const { identifiant, ancien_pin, nouveau_pin } = req.body;

  try {
    const [rows] = await db.query(
      'SELECT * FROM utilisateurs WHERE identifiant = ?',
      [identifiant]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }

    const user = rows[0];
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
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
};