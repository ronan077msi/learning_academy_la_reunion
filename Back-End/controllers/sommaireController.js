const serverError = require('../utils/serverError');
const db = require('../models/db');

// Récupérer le sommaire complet d'une formation
// Retourne: Formation + Chapitres + Modules + Leçons + Quiz
exports.getFormationSommaire = async (req, res) => {
  const { formation_id } = req.params;

  if (!formation_id) {
    return res.status(400).json({ message: 'formation_id requis' });
  }

  try {
    // Formation
    const [formation] = await db.query('SELECT * FROM formations WHERE id = ?', [formation_id]);
    if (!formation.length) {
      return res.status(404).json({ message: 'Formation non trouvée' });
    }

    // Chapitres
    const [chapitres] = await db.query(
      'SELECT * FROM chapitres WHERE formation_id = ? ORDER BY ordre ASC',
      [formation_id]
    );

    // Pour chaque chapitre, récupérer modules, leçons et quiz
    const sommaire = {
      formation: formation[0],
      chapitres: []
    };

    for (const chapitre of chapitres) {
      // Modules du chapitre
      const [modules] = await db.query(
        'SELECT * FROM modules WHERE chapitre_id = ? ORDER BY ordre ASC',
        [chapitre.id]
      );

      const chapitreData = {
        ...chapitre,
        modules: []
      };

      // Pour chaque module, récupérer les leçons et quiz
      for (const module of modules) {
        // Leçons
        const [lecons] = await db.query(
          'SELECT * FROM lecons WHERE module_id = ? ORDER BY ordre ASC',
          [module.id]
        );

        // Quiz du module
        const [quiz] = await db.query(
          'SELECT id, titre, type FROM quiz WHERE module_id = ? ORDER BY id ASC',
          [module.id]
        );

        // Leçons avec leurs quiz
        const leconsData = [];
        for (const lecon of lecons) {
          const [leconQuiz] = await db.query(
            'SELECT id, titre, type FROM quiz WHERE lecon_id = ? ORDER BY id ASC',
            [lecon.id]
          );

          leconsData.push({
            id: lecon.id,
            titre: lecon.titre,
            ordre: lecon.ordre,
            quiz: leconQuiz
          });
        }

        chapitreData.modules.push({
          id: module.id,
          titre: module.titre,
          ordre: module.ordre,
          lecons: leconsData,
          quiz: quiz // Quiz au niveau du module
        });
      }

      // Quiz au niveau chapitre (cas pratique)
      const [chapitreQuiz] = await db.query(
        'SELECT id, titre, type FROM quiz WHERE chapitre_id = ? ORDER BY id ASC',
        [chapitre.id]
      );

      chapitreData.quiz = chapitreQuiz;
      sommaire.chapitres.push(chapitreData);
    }

    // Quiz au niveau formation
const [formationQuiz] = await db.query(
  'SELECT id, titre, type, cas_type, sujet_pdf, email_rendu FROM quiz WHERE formation_id = ? AND type IN ("debut", "fin", "evaluation") ORDER BY FIELD(type, "debut", "fin", "evaluation"), id ASC',
  [formation_id]
);

    sommaire.evaluations = formationQuiz;

    res.json(sommaire);
  } catch (err) {
    return serverError(res, err);
  }
};
