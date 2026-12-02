const serverError = require('../utils/serverError');
const db = require('../models/db');
const mailer = require('../utils/mailer');

// Créer un élève (admin only)
exports.create = async (req, res) => {
  const { identifiant, nom, prenom, email, pin } = req.body;
  console.log('CREATE ELEVE - Reçu:', { identifiant, nom, prenom, email, pin: pin ? '***' : 'undefined' });
  
  if (!identifiant || !pin) {
    console.log('CREATE ELEVE - Erreur: Identifiant ou PIN manquant');
    return res.status(400).json({ message: 'Identifiant et PIN requis' });
  }

  try {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash(pin, 10);
    const [result] = await db.query(
      'INSERT INTO utilisateurs (identifiant, nom, prenom, email, pin, role, actif) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [identifiant, nom || identifiant, prenom || null, email || null, hash, 'eleve', 1]
      );
    console.log('CREATE ELEVE - Succès, ID:', result.insertId);
    
    // ──────────────────────────────────────────────
    // ENVOI DE L'EMAIL SI UN EMAIL A ÉTÉ FOURNI
    // ──────────────────────────────────────────────
    if (email) {
      const loginUrl = `${req.protocol}://${req.get('host')}/Front-End/login.html`;
      
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
          <div style="text-align: center; background: linear-gradient(135deg, #1a3a6b, #0d2144); padding: 20px; border-radius: 10px 10px 0 0; color: white;">
            <h2 style="margin: 0;">Learning Academy</h2>
            <p style="margin: 5px 0 0; opacity: 0.8;">Bienvenue sur notre plateforme</p>
          </div>

          <div style="padding: 20px;">
            <h3>Bonjour ${prenom || nom || identifiant},</h3>
            <p>Votre compte a été créé avec succès sur la plateforme Learning Academy.</p>

            <div style="background: #f4f6fb; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>👤 Identifiant :</strong> ${identifiant}</p>
              <p style="margin: 5px 0;"><strong>🔑 Code secret (PIN) :</strong> ${pin}</p>
            </div>

            <p style="color: #e67e22; font-size: 0.9rem;">⚠️ Nous vous conseillons de ne pas partager votre code pin.</p>

            <div style="text-align: center; margin: 30px 0;">
              <a href="${loginUrl}" style="background: linear-gradient(135deg, #1a3a6b, #0d2144); color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: 600;">Se connecter</a>
            </div>

            <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">

            <p style="font-size: 0.8rem; color: #6c757d; text-align: center;">
              Cet email a été géneré automatiquement. Merci de ne pas y répondre.<br>
              © 2026 Learning Academy - Tous droits réservés.
            </p>
          </div>
        </div>
      `;

      const sent = await mailer.sendMail({
        to: email,
        subject: '🎓 Vos identifiants Learning Academy',
        html: emailHtml
      });

      if (sent) {
        console.log(`CREATE ELEVE - Email envoyé à ${email}`);
      } else {
        console.log(`CREATE ELEVE - Échec envoi email à ${email}`);
      }

      res.status(201).json({ 
        id: result.insertId, 
        message: email ? 'Élève créé. Un email a été envoyé avec ses identifiants.' : 'Élève créé (aucun email fourni)' 
      });

    }
  } catch (err) {
      console.error('CREATE ELEVE - Erreur:', err.message);
      return serverError(res, err);
    }
  };

// Lister les élèves (admin only)
  exports.list = async (req, res) => {
    try {
      const [rows] = await db.query("SELECT id, identifiant, nom, prenom, email, role, actif FROM utilisateurs WHERE role = 'eleve' LIMIT 200");
      res.json(rows);
    } catch (err) {
      return serverError(res, err);
    }
  };

// Compter les élèves (admin only)
  exports.count = async (req, res) => {
    try {
      const [rows] = await db.query("SELECT COUNT(*) AS count FROM utilisateurs WHERE role = 'eleve'");
      res.json({ count: rows[0].count });
    } catch (err) {
      return serverError(res, err);
    }
  };

// Supprimer un élève (admin only)
  exports.delete = async (req, res) => {
    const { id } = req.params;
    try {
      await db.query('DELETE FROM utilisateurs WHERE id = ? AND role = ?', [id, 'eleve']);
      res.json({ message: 'Élève supprimé' });
    } catch (err) {
      return serverError(res, err);
    }
  };

// Obtenir la progression d'un élève (admin or user himself)
  exports.progression = async (req, res) => {
    const { id } = req.params;
    try {
    // Récupérer les inscriptions avec les formations
      const [inscriptions] = await db.query(`
      SELECT 
        i.id as inscription_id,
        i.formation_id,
        i.utilisateur_id,
        i.date_inscription,
        i.statut,
        f.titre,
        f.description,
        f.categorie,
        f.image
      FROM inscriptions i
      JOIN formations f ON i.formation_id = f.id
      WHERE i.utilisateur_id = ? AND i.statut = 'en_cours'
      ORDER BY i.date_inscription DESC
      `, [id]);

    // Pour chaque inscription, calculer la progression réelle
      const result = await Promise.all(inscriptions.map(async (insc) => {
        const [progressData] = await db.query(`
        SELECT COUNT(*) as count FROM progression
        WHERE eleve_id = ? AND termine = 1
        AND lecon_id IN (
          SELECT id FROM lecons
          WHERE module_id IN (
            SELECT id FROM modules WHERE formation_id = ?
          )
        )
        `, [id, insc.formation_id]);

        const [totalData] = await db.query(`
        SELECT COUNT(*) as count FROM lecons
        WHERE module_id IN (
          SELECT id FROM modules WHERE formation_id = ?
        )
        `, [insc.formation_id]);

        const completed = progressData[0].count;
        const total = totalData[0].count;
        const progression = total > 0 ? Math.round((completed / total) * 100) : 0;

        return {
          ...insc,
          progression,
          id: insc.formation_id
        };
      }));

      res.json(result);
    } catch (err) {
      console.error('Erreur récupération formations:', err.message);
      return serverError(res, err);
    }
  };

// Modifier le PIN d'un élève (admin only)
  exports.updatePin = async (req, res) => {
    const { id } = req.params;
    const { pin, nouveau_pin } = req.body;
    const pinValue = pin || nouveau_pin;
    if (!pinValue) return res.status(400).json({ message: 'PIN requis' });

    try {
      const bcrypt = require('bcryptjs');
      const hash = await bcrypt.hash(pinValue, 10);
      await db.query('UPDATE utilisateurs SET pin = ? WHERE id = ? AND role = ?', [hash, id, 'eleve']);
      res.json({ message: 'PIN modifié avec succès', success: true });
    } catch (err) {
      return serverError(res, err);
    }
  };

// Récupérer toutes les leçons complétées d'un élève
  exports.getCompletedLessons = async (req, res) => {
    const { id } = req.params;
    const utilisateur_id = req.user.id;

  // Vérifier que l'utilisateur demande ses propres données
    if (utilisateur_id != id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }

    try {
      const [rows] = await db.query(
        `SELECT DISTINCT lecon_id 
       FROM progression 
        WHERE eleve_id = ? AND termine = 1`,
        [id]
        );
      res.json(rows);
    } catch (err) {
      console.error('Erreur getCompletedLessons:', err.message);
      return serverError(res, err);
    }
  };
