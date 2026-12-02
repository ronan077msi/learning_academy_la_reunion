const windowMs = 15 * 60_000;
const maxKeys = 10_000;
const attempts = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.until <= now) attempts.delete(key);
  }
}, 60_000).unref();

function consume(key, limit, res) {
  const now = Date.now();
  let entry = attempts.get(key);
  if (!entry || entry.until <= now) {
    if (!entry && attempts.size >= maxKeys) {
      res.set('Retry-After', '60').status(429).json({ message: 'Trop de tentatives. Réessayez plus tard.' });
      return false;
    }
    entry = { count: 0, until: now + windowMs };
    attempts.set(key, entry);
  }
  if (entry.count >= limit) {
    res.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)))
      .status(429).json({ message: 'Trop de tentatives. Réessayez plus tard.' });
    return false;
  }
  entry.count++;
  return true;
}

function byIp(req, res, next) {
  if (consume('ip:' + req.ip, 30, res)) next();
}

function byAccount(user, res) {
  return consume('account:' + user.id, 8, res);
}

function clearAccount(user) {
  attempts.delete('account:' + user.id);
}

module.exports = { byIp, byAccount, clearAccount };
