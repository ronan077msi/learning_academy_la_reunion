const serverError = require('../utils/serverError');
const db = require('../models/db');
const quizFormation = require('../models/quizFormation');

const studentQuestionFields = 'id, quiz_id, question, type_question, option_a, option_b, option_c, option_d';

function loadQuestions(quizId, includeAnswers) {
  const fields = includeAnswers ? '*' : studentQuestionFields;
  return db.query(`SELECT ${fields} FROM questions WHERE quiz_id = ? ORDER BY id ASC`, [quizId]);
}

exports.list = async (req, res) => {
  try {
    const filters = {
      module_id: 'q.module_id',
      lecon_id: 'q.lecon_id',
      chapitre_id: 'COALESCE(q.chapitre_id, m.chapitre_id)',
      formation_id: quizFormation.formationId,
      type: 'q.type'
    };
    const conditions = [];
    const params = [];
    for (const [name, column] of Object.entries(filters)) {
      const value = req.query[name];
      if (value === undefined) continue;
      if (typeof value !== 'string' || (name !== 'type' && !/^\d+$/.test(value))) {
        return res.status(400).json({ message: 'Filtre de quiz invalide' });
      }
      conditions.push(`${column} = ?`);
      params.push(value);
    }
    if (req.user.role !== 'admin') {
      conditions.push(`EXISTS (
        SELECT 1 FROM inscriptions i
        WHERE i.formation_id = ${quizFormation.formationId} AND i.utilisateur_id = ?
          AND i.statut IN ('en_cours', 'terminee')
      )`);
      params.push(req.user.id);
    }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const query = `SELECT q.*, ${quizFormation.formationId} AS formation_rattachee
      ${quizFormation.sources} ${where}`;
    const [rows] = await db.query(query, params);
    
    const result = rows.map(row => ({
      ...row,
      formation_id: row.formation_rattachee || row.formation_id
    }));
    
    res.json(result);
  } catch (err) {
    return serverError(res, err);
  }
};

exports.get = async (req, res) => {
  const { id } = req.params;
  try {
    const [quiz] = await db.query('SELECT * FROM quiz WHERE id = ?', [id]);
    if (!quiz.length) return res.status(404).json({ message: 'Quiz non trouvé' });
    const [questions] = await loadQuestions(id, req.user.role === 'admin');
    res.json({ ...quiz[0], questions });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.create = async (req, res) => {
  const { lecon_id, module_id, chapitre_id, formation_id, titre, type, score_minimum } = req.body;
  if (!titre) return res.status(400).json({ message: 'Titre requis' });
  try {
    const [result] = await db.query(
      'INSERT INTO quiz (lecon_id, module_id, chapitre_id, formation_id, titre, type, score_minimum) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [lecon_id || null, module_id || null, chapitre_id || null, formation_id || null, titre, type || 'module', score_minimum || 70]
    );
    res.status(201).json({ id: result.insertId, message: 'Quiz créé' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.createCasPratique = async (req, res) => {
  const { titre, chapitre_id, cas_type, email_rendu, score_minimum } = req.body;
  if (!titre) return res.status(400).json({ message: 'Titre requis' });

  try {
    const sujet_pdf = req.file ? `/uploads/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO quiz (chapitre_id, titre, type, cas_type, sujet_pdf, email_rendu, score_minimum) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [chapitre_id || null, titre, 'cas_pratique', cas_type || 'quiz', sujet_pdf, email_rendu || null, score_minimum || 70]
    );
    res.status(201).json({ id: result.insertId, message: 'Cas pratique créé' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.update = async (req, res) => {
  const { id } = req.params;
  const { titre, type, score_minimum } = req.body;
  try {
    await db.query('UPDATE quiz SET titre = ?, type = ?, score_minimum = ? WHERE id = ?', [titre, type, score_minimum, id]);
    res.json({ message: 'Quiz mis à jour' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM quiz WHERE id = ?', [id]);
    res.json({ message: 'Quiz supprimé' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.getQuestions = async (req, res) => {
  const { id } = req.params;
  try {
    const [questions] = await loadQuestions(id, req.user.role === 'admin');
    res.json(questions);
  } catch (err) {
    return serverError(res, err);
  }
};

exports.addQuestion = async (req, res) => {
  const { id } = req.params;
  const { question, type_question, option_a, option_b, option_c, option_d, bonne_reponse } = req.body;
  if (!question || !bonne_reponse) return res.status(400).json({ message: 'Question et bonne réponse requises' });
  try {
    const [result] = await db.query(
      'INSERT INTO questions (quiz_id, type_question, question, option_a, option_b, option_c, option_d, bonne_reponse) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, type_question || 'qcm', question, option_a || null, option_b || null, option_c || null, option_d || null, bonne_reponse]
    );
    res.status(201).json({ id: result.insertId, message: 'Question ajoutée' });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.deleteQuestion = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM questions WHERE id = ?', [id]);
    res.json({ message: 'Question supprimée' });
  } catch (err) {
    return serverError(res, err);
  }
};

// Soumettre un quiz (version complète)
exports.submit = async (req, res) => {
  const { quiz_id, reponses } = req.body;
  const eleve_id = req.user.id;

  if (req.user.role !== 'eleve') {
    return res.status(403).json({ message: 'Soumission réservée aux élèves' });
  }
  
  if (!Array.isArray(reponses) || reponses.some(answer => answer !== null && typeof answer !== 'string')) {
    return res.status(400).json({ message: 'Réponses invalides' });
  }
  
  try {
    const [questions] = await loadQuestions(quiz_id, true);
    
    if (questions.length === 0) {
      return res.status(404).json({ message: 'Aucune question trouvée pour ce quiz' });
    }
    if (reponses.length !== questions.length) {
      return res.status(400).json({ message: 'Nombre de réponses invalide' });
    }
    
    let score = 0;
    questions.forEach((q, i) => {
      const userAnswer = reponses[i];
      if (userAnswer === null) return;
      
      if (q.type_question === 'qcm') {
        if (userAnswer === q.bonne_reponse) score++;
      } else if (q.type_question === 'vrai_faux') {
        if (String(userAnswer).toLowerCase() === String(q.bonne_reponse).toLowerCase()) score++;
      } else {
        if (String(userAnswer).toLowerCase().trim() === String(q.bonne_reponse).toLowerCase().trim()) score++;
      }
    });
    
    const pourcentage = Math.round((score / questions.length) * 100);
    
    await db.query(
      'INSERT INTO resultats_quiz (eleve_id, quiz_id, score) VALUES (?, ?, ?)',
      [eleve_id, quiz_id, pourcentage]
    );
    
    res.json({ 
      score: pourcentage, 
      message: `Vous avez obtenu ${pourcentage}% (${score}/${questions.length} bonnes réponses)` 
    });
  } catch (err) {
    console.error('Erreur soumission quiz:', err.message);
    return serverError(res, err);
  }
};

// Vérifier si un élève a déjà fait un quiz
exports.checkQuizCompleted = async (req, res) => {
  const { quiz_id, eleve_id } = req.params;
  if (String(req.user.id) !== eleve_id && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès non autorisé' });
  }
  
  try {
    const [result] = await db.query(
      'SELECT id FROM resultats_quiz WHERE quiz_id = ? AND eleve_id = ?',
      [quiz_id, eleve_id]
    );
    
    res.json({ fait: result.length > 0 });
  } catch (err) {
    return serverError(res, err);
  }
};

// Récupérer tous les résultats de quiz d'un élève
exports.getResults = async (req, res) => {
  const { eleve_id } = req.params;
  const utilisateur_id = req.user.id;
  
  if (utilisateur_id != eleve_id && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès non autorisé' });
  }
  
  try {
    const [results] = await db.query(
      `SELECT r.*, q.titre AS quiz_titre, q.type AS quiz_type,
              ${quizFormation.formationId} AS formation_id
       ${quizFormation.sources}
       JOIN resultats_quiz r ON r.quiz_id = q.id AND r.eleve_id = ?
       ORDER BY r.date_passage DESC`,
      [eleve_id]
    );
    
    res.json(results);
  } catch (err) {
    console.error('Erreur getResults:', err.message);
    return serverError(res, err);
  }
};
