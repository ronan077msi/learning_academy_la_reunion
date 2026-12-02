module.exports = (req, res, next) => {
  console.log('ADMINCHECK - User:', req.user);
  
  if (!req.user) {
    console.log('ADMINCHECK - Erreur: Pas d\'utilisateur');
    return res.status(401).json({ message: 'Authentification requise' });
  }

  if (req.user.role !== 'admin') {
    console.log(`ADMINCHECK - Erreur: Role ${req.user.role} !== admin - ID: ${req.user.id}`);
    return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
  }

  console.log('ADMINCHECK - OK admin');
  next();
};