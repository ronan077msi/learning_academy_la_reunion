module.exports = function serverError(res, err) {
  console.error('Erreur serveur:', err.code || err.name, err.message);
  return res.status(500).json({ message: 'Erreur serveur' });
};
