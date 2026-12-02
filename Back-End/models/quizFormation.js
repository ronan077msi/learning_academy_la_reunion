const formationId = 'COALESCE(q.formation_id, c.formation_id, mc.formation_id, m.formation_id)';
const sources = `
  FROM quiz q
  LEFT JOIN chapitres c ON c.id = q.chapitre_id
  LEFT JOIN lecons l ON l.id = q.lecon_id
  LEFT JOIN modules m ON m.id = COALESCE(q.module_id, l.module_id)
  LEFT JOIN chapitres mc ON mc.id = m.chapitre_id
`;

module.exports = { formationId, sources };
