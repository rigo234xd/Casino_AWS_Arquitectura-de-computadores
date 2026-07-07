import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_EXPIRY = '7d';
const DEV_FALLBACK_SECRET = 'dev-secret-no-usar-en-produccion';

if (!JWT_SECRET) {
  console.warn(
    'ADVERTENCIA: JWT_SECRET no está configurado. Usando un secreto temporal solo apto para desarrollo local.'
  );
}

export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET || DEV_FALLBACK_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET || DEV_FALLBACK_SECRET);
}

// Middleware de Express: exige un JWT válido en el header Authorization: Bearer <token>
export function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// Middleware de Express: exige que el usuario autenticado sea administrador.
// Debe usarse siempre después de authMiddleware.
export function adminMiddleware(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Acceso restringido a administradores' });
  }
  next();
}
