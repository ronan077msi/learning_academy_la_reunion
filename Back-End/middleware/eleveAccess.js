module.exports = function eleveAccess(parameter) {
  return (req, res, next) => {
    if (req.user.role === 'admin' || String(req.user.id) === req.params[parameter]) {
      return next();
    }
    return res.status(403).json({ message: 'Accès non autorisé' });
  };
};
