const serverError = require('../utils/serverError');
const db = require('../models/db');

// Récupérer les formations inscrites de l'utilisateur
exports.myFormations = async (req, res) => {
  const utilisateur_id = req.user.id;

  try {
    const [inscriptions] = await db.query(`
      SELECT 
        i.id,
        i.formation_id,
        i.date_inscription,
        i.progression,
        i.statut,
        f.titre,
        f.description,
        f.categorie,
        f.image
      FROM inscriptions i
      JOIN formations f ON i.formation_id = f.id
      WHERE i.utilisateur_id = ?
      ORDER BY i.date_inscription DESC
    `, [utilisateur_id]);

    res.json(inscriptions);
  } catch (err) {
    console.error('Erreur récupération formations:', err.message);
    return serverError(res, err);
  }
};

// Vérifier si inscrit à une formation
exports.isEnrolled = async (req, res) => {
  const { formation_id } = req.params;
  const utilisateur_id = req.user.id;

  try {
    const [rows] = await db.query(
      `SELECT id FROM inscriptions WHERE utilisateur_id = ? AND formation_id = ?
       AND statut IN ('en_cours', 'terminee')`,
      [utilisateur_id, formation_id]
      );

    res.json({ enrolled: rows.length > 0 });
  } catch (err) {
    return serverError(res, err);
  }
};

// Récupérer la progression d'une formation
exports.getProgress = async (req, res) => {
  const { formation_id } = req.params;
  const utilisateur_id = req.user.id;

  try {
    // Récupérer l'inscription
    const [inscriptions] = await db.query(
      'SELECT * FROM inscriptions WHERE utilisateur_id = ? AND formation_id = ?',
      [utilisateur_id, formation_id]
      );

    if (!inscriptions.length) {
      return res.status(404).json({ message: 'Inscription non trouvée' });
    }

    // Récupérer le nombre total de leçons
    const [totalLecons] = await db.query(`
      SELECT COUNT(DISTINCT l.id) as count 
      FROM lecons l
      JOIN modules m ON l.module_id = m.id
      WHERE m.formation_id = ?
    `, [formation_id]);

    // Récupérer le nombre de leçons complétées (avec JOIN au lieu de sous-requête)
    const [completedLecons] = await db.query(`
      SELECT COUNT(DISTINCT p.lecon_id) as count 
      FROM progression p
      JOIN lecons l ON p.lecon_id = l.id
      JOIN modules m ON l.module_id = m.id
      WHERE p.eleve_id = ? 
        AND p.termine = 1
        AND m.formation_id = ?
    `, [utilisateur_id, formation_id]);

    const total = totalLecons[0].count;
    const completed = completedLecons[0].count;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    console.log(`[getProgress] Formation ${formation_id} - ${completed}/${total} = ${percentage}%`);

    res.json({
      formation_id,
      completed,
      total,
      percentage,
      statut: inscriptions[0].statut
    });
  } catch (err) {
    console.error('Erreur progression:', err.message);
    return serverError(res, err);
  }
};

// Marquer une leçon comme complétée
exports.completeLesson = async (req, res) => {
  const { lecon_id } = req.body;
  const utilisateur_id = req.user.id;

  console.log('COMPLETE LESSON - User ID:', utilisateur_id, 'Leçon ID:', lecon_id);

  if (!lecon_id) {
    return res.status(400).json({ message: 'Leçon ID requis' });
  }

  try {
    // Vérifier que la leçon existe
    const [lecons] = await db.query('SELECT id FROM lecons WHERE id = ?', [lecon_id]);
    if (!lecons.length) {
      console.log('COMPLETE LESSON - Leçon non trouvée:', lecon_id);
      return res.status(404).json({ message: 'Leçon non trouvée' });
    }

    // Vérifier si la progression existe déjà
    const [existing] = await db.query(
      'SELECT id FROM progression WHERE eleve_id = ? AND lecon_id = ?',
      [utilisateur_id, lecon_id]
      );

    if (existing.length) {
      await db.query(
        'UPDATE progression SET termine = 1, date_completion = NOW() WHERE eleve_id = ? AND lecon_id = ?',
        [utilisateur_id, lecon_id]
        );
    } else {
      await db.query(
        'INSERT INTO progression (eleve_id, lecon_id, termine, date_completion) VALUES (?, ?, 1, NOW())',
        [utilisateur_id, lecon_id]
        );
    }

    // Récupérer la formation_id à partir de la leçon
    const [formationInfo] = await db.query(`
      SELECT f.id as formation_id, f.titre as formation_titre
      FROM lecons l
      JOIN modules m ON l.module_id = m.id
      JOIN chapitres c ON m.chapitre_id = c.id
      JOIN formations f ON c.formation_id = f.id
      WHERE l.id = ?
    `, [lecon_id]);

    if (formationInfo.length) {
      const formationId = formationInfo[0].formation_id;
      const formationTitre = formationInfo[0].formation_titre;
      
      // Compter le nombre total de leçons de la formation
      const [totalLecons] = await db.query(`
        SELECT COUNT(*) as total FROM lecons
        WHERE module_id IN (
          SELECT id FROM modules WHERE chapitre_id IN (
            SELECT id FROM chapitres WHERE formation_id = ?
          )
        )
      `, [formationId]);
      
      // Compter le nombre de leçons complétées par l'élève
      const [completedLecons] = await db.query(`
        SELECT COUNT(*) as completed FROM progression
        WHERE eleve_id = ? AND termine = 1
        AND lecon_id IN (
          SELECT id FROM lecons
          WHERE module_id IN (
            SELECT id FROM modules WHERE chapitre_id IN (
              SELECT id FROM chapitres WHERE formation_id = ?
            )
          )
        )
      `, [utilisateur_id, formationId]);
      
      const total = totalLecons[0].total;
      const completed = completedLecons[0].completed;
      
      // Mettre à jour la progression dans la table inscriptions
      const newProgress = total > 0 ? Math.round((completed / total) * 100) : 0;
      await db.query(
        'UPDATE inscriptions SET progression = ? WHERE utilisateur_id = ? AND formation_id = ?',
        [newProgress, utilisateur_id, formationId]
        );
      console.log(`[PROGRESSION] Mise à jour: ${newProgress}% pour l'élève ${utilisateur_id} formation ${formationId}`);
      
      // Vérifier si toutes les leçons sont terminées
      if (total > 0 && completed === total) {
        const [alreadyNotified] = await db.query(
          'SELECT id FROM inscriptions WHERE utilisateur_id = ? AND formation_id = ? AND fin_notifie = 1',
          [utilisateur_id, formationId]
          );
        
        if (!alreadyNotified.length) {
          const [eleve] = await db.query('SELECT email, prenom, nom FROM utilisateurs WHERE id = ?', [utilisateur_id]);
          
          if (eleve[0] && eleve[0].email) {
            const mailer = require('../utils/mailer');
            const certificatsUrl = `${req.protocol}://${req.get('host')}/Front-End/eleve/certificats.html`;
            
            const emailHtml = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
                <div style="text-align: center; background: linear-gradient(135deg, #28a745, #1a6b2c); padding: 20px; border-radius: 10px 10px 0 0; color: white;">
                  <h2 style="margin: 0;">🎉 Félicitations !</h2>
                  <p style="margin: 5px 0 0; opacity: 0.8;">Formation terminée avec succès</p>
                </div>

                <div style="padding: 20px;">
                  <h3>Bonjour ${eleve[0].prenom || eleve[0].nom},</h3>
                  <p>Vous avez terminé votre formation :</p>

                  <div style="background: #e8f7ee; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center;">
                    <h4 style="color: #28a745; margin: 0;">✅ ${formationTitre}</h4>
                  </div>

                  <p><strong>Vous allez recevoir votre certificat ou attestation par email sous 48h.</strong></p>

                  <p>Vous pouvez déjà consulter votre attestation dans votre espace :</p>

                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${certificatsUrl}" style="background: linear-gradient(135deg, #28a745, #1a6b2c); color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: 600;">Voir mes certificats</a>
                  </div>

                  <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">

                  <p style="font-size: 0.8rem; color: #6c757d; text-align: center;">
                    Cet email a été généré automatiquement. Merci de ne pas y répondre.<br>
                    © 2026 Learning Academy - Tous droits réservés.
                  </p>
                </div>
              </div>
            `;
            
            await mailer.sendMail({
              to: eleve[0].email,
              subject: `🎓 Félicitations ! Vous avez terminé ${formationTitre}`,
              html: emailHtml
            });
            
            const [existingCert] = await db.query(
              'SELECT id FROM certificats WHERE eleve_id = ? AND formation_id = ?',
              [utilisateur_id, formationId]
              );
            
            if (existingCert.length === 0) {
              const codeUnique = `CERT-${Date.now()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
              await db.query(
                'INSERT INTO certificats (eleve_id, formation_id, code_unique) VALUES (?, ?, ?)',
                [utilisateur_id, formationId, codeUnique]
                );
              console.log(`[CERTIFICAT] Généré pour l'élève ${utilisateur_id} formation ${formationId} - Code: ${codeUnique}`);
            }
            
            // Marquer que l'email a été envoyé
            await db.query(
              'UPDATE inscriptions SET fin_notifie = 1 WHERE utilisateur_id = ? AND formation_id = ?',
              [utilisateur_id, formationId]
              );
            
            console.log(`[FORMATION COMPLETE] Email envoyé à ${eleve[0].email} pour la formation ${formationTitre}`);
          }
        }
      }
    }

    res.json({ message: 'Leçon marquée comme complétée' });
  } catch (err) {
    console.error('COMPLETE LESSON - Erreur:', err.message);
    return serverError(res, err);
  }
};

// Lister les inscriptions d'un élève (admin)
exports.byEleve = async (req, res) => {
  const { eleve_id } = req.params;
  try {
    const [rows] = await db.query(`
      SELECT 
        i.id as inscription_id,
        i.formation_id,
        i.utilisateur_id,
        i.date_inscription,
        i.progression,
        i.statut,
        f.titre,
        f.description,
        f.categorie
      FROM inscriptions i
      JOIN formations f ON i.formation_id = f.id
      WHERE i.utilisateur_id = ?
      ORDER BY i.date_inscription DESC
    `, [eleve_id]);
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
};

// Inscrire un élève (admin)
exports.create = async (req, res) => {
  const { utilisateur_id, formation_id } = req.body;
  if (!utilisateur_id || !formation_id) {
    return res.status(400).json({ message: 'utilisateur_id et formation_id requis' });
  }
  try {
    const [existing] = await db.query(
      'SELECT id FROM inscriptions WHERE utilisateur_id = ? AND formation_id = ?',
      [utilisateur_id, formation_id]
      );
    if (existing.length) {
      return res.status(409).json({ message: 'Élève déjà inscrit à cette formation' });
    }
    const [result] = await db.query(
      'INSERT INTO inscriptions (utilisateur_id, formation_id, statut) VALUES (?, ?, ?)',
      [utilisateur_id, formation_id, 'en_cours']
      );
    res.status(201).json({ id: result.insertId, message: 'Inscription créée' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Supprimer une inscription (admin)
exports.deleteInscription = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM inscriptions WHERE id = ?', [id]);
    res.json({ message: 'Inscription supprimée' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Demande d'inscription (élève) - envoie un email à l'admin
exports.requestEnrollment = async (req, res) => {
  const { formation_id } = req.body;
  const utilisateur_id = req.user.id;

  try {
    // Récupérer les infos
    const [eleve] = await db.query('SELECT identifiant, nom, prenom, email FROM utilisateurs WHERE id = ?', [utilisateur_id]);
    const [formation] = await db.query('SELECT titre, prix, prix_visible FROM formations WHERE id = ?', [formation_id]);
    const [admins] = await db.query('SELECT email FROM utilisateurs WHERE role = "admin"');

    if (!eleve[0] || !formation[0]) {
      return res.status(404).json({ message: 'Données non trouvées' });
    }

    const mailer = require('../utils/mailer');
    const adminEmails = admins.map(a => a.email).filter(e => e);
    const adminPanelUrl = `${req.protocol}://${req.get('host')}/Front-End/admin/eleves.html`;

    // Email aux admins
    const adminEmailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="background: #ffc107; padding: 15px; text-align: center; border-radius: 10px 10px 0 0;">
          <h2 style="margin: 0; color: #333;">🆕 Nouvelle demande d'inscription</h2>
        </div>
        <div style="padding: 20px;">
          <p><strong>👤 Élève :</strong> ${eleve[0].prenom || ''} ${eleve[0].nom || eleve[0].identifiant}</p>
          <p><strong>📧 Email :</strong> ${eleve[0].email}</p>
          <p><strong>📚 Formation demandée :</strong> ${formation[0].titre}</p>
          <p><strong>💰 Prix :</strong> ${formation[0].prix || 'À consulter'} €</p>

          <div style="background: #f4f6fb; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0;"><strong>📌 Actions à faire :</strong></p>
            <ul style="margin: 10px 0 0 20px;">
              <li>Contacter l'élève pour confirmer le paiement</li>
              <li>Une fois le paiement reçu, aller dans l'admin → Élèves → "Gérer formations"</li>
              <li>Inscrire manuellement l'élève à la formation</li>
            </ul>
          </div>

          <div style="text-align: center;">
            <a href="${adminPanelUrl}" style="background: #1a3a6b; color: white; padding: 10px 20px; text-decoration: none; border-radius: 8px;">Gérer les inscriptions</a>
          </div>
        </div>
      </div>
    `;

    // Envoyer à tous les admins
    for (const adminEmail of adminEmails) {
      await mailer.sendMail({
        to: adminEmail,
        subject: `🆕 Demande inscription : ${eleve[0].identifiant} - ${formation[0].titre}`,
        html: adminEmailHtml
      });
    }

    // Email de confirmation à l'élève
    const studentEmailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="text-align: center; background: linear-gradient(135deg, #1a3a6b, #0d2144); padding: 20px; border-radius: 10px 10px 0 0; color: white;">
          <h2 style="margin: 0;">Learning Academy</h2>
        </div>
        <div style="padding: 20px;">
          <h3>Bonjour ${eleve[0].prenom || eleve[0].nom},</h3>
          <p>Nous avons bien reçu votre demande d'inscription pour la formation :</p>

          <div style="background: #e8eff7; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center;">
            <h4 style="color: #1a3a6b; margin: 0;">📚 ${formation[0].titre}</h4>
          </div>

          <p>📧 <strong>Prochaines étapes :</strong></p>
          <ol style="margin: 10px 0 20px 20px;">
            <li>Vous allez recevoir un email avec les informations de paiement</li>
            <li>Effectuez le paiement (frais de formation)</li>
            <li>Après validation, vous recevrez votre confirmation d'inscription</li>
          </ol>

          ${Number(formation[0].prix_visible) !== 0 ? `<p style="color: #e67e22;"> Frais de formation : ${formation[0].prix || '&#192; consulter'} &#8364;</p>` : ''}

          <hr style="margin: 20px 0;">

          <p style="font-size: 0.8rem; color: #6c757d;">Merci de votre confiance !</p>
        </div>
      </div>
    `;

    await mailer.sendMail({
      to: eleve[0].email,
      subject: `📩 Demande reçue : ${formation[0].titre}`,
      html: studentEmailHtml
    });

    res.status(200).json({ 
      message: 'Demande envoyée. Vous recevrez un email avec les informations de paiement.' 
    });

  } catch (err) {
    console.error('Erreur demande inscription:', err.message);
    return serverError(res, err);
  }
};

// Vérifier si une leçon est complétée
exports.checkCompleted = async (req, res) => {
  const { lecon_id } = req.params;
  const utilisateur_id = req.user.id;

  try {
    const [result] = await db.query(
      'SELECT id FROM progression WHERE eleve_id = ? AND lecon_id = ? AND termine = 1',
      [utilisateur_id, lecon_id]
      );
    
    res.json({ completed: result.length > 0 });
  } catch (err) {
    console.error('Erreur checkCompleted:', err.message);
    return serverError(res, err);
  }
};
