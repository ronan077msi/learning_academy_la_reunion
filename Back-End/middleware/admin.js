module.exports = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Accès refusé — authentification requise' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès refusé — droit administrateur requis' });
  }

  next();
};
