const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = /^Bearer (\S+)$/i.exec(authHeader || '')?.[1];
  
  if (!token) {
    return res.status(401).json({ message: 'Accès refusé — token manquant' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      audience: 'learning-academy-api'
    });
    req.user = decoded;
    next();
  } catch (err) {
    
    // Détecter l'expiration
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expirée, veuillez vous reconnecter', expired: true });
    }
    
    return res.status(401).json({ message: 'Token invalide' });
  }
};
