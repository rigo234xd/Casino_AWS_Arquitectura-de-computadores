import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import {
  getUserByUsername,
  createUser,
  adjustUserBalance,
  addHistoryEntry,
  getHistoryForUser,
  listAllUsers,
  getAllHistory,
} from './db.js';
import { hashPassword, verifyPassword, signToken, authMiddleware, adminMiddleware } from './auth.js';
import { attachPokerSocket } from './socket.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = http.createServer(app);
attachPokerSocket(httpServer);

// En local (yarn dev + node server/index.js) usamos 8080 para no requerir permisos de root.
// En el contenedor Docker, PORT=80 se fija por ENV en el Dockerfile.
const PORT = process.env.PORT || 8080;

app.use(express.json());

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;
const SALDO_INICIAL = 100;

// El usuario con este nombre queda marcado como administrador al registrarse.
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'blackcrip').toLowerCase();

app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' });
    }
    if (!USERNAME_RE.test(username)) {
      return res
        .status(400)
        .json({ error: 'El usuario debe tener 3-20 caracteres: letras, números o guion bajo' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    const existing = await getUserByUsername(username);
    if (existing) {
      return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso' });
    }

    const isAdmin = username.toLowerCase() === ADMIN_USERNAME;

    const user = {
      username,
      id: randomUUID(),
      passwordHash: await hashPassword(password),
      saldo: SALDO_INICIAL,
      isAdmin,
      createdAt: new Date().toISOString(),
    };

    await createUser(user);

    const token = signToken({ id: user.id, username: user.username, isAdmin });
    res.status(201).json({
      token,
      user: { id: user.id, username: user.username, isAdmin },
    });
  } catch (err) {
    console.error('Error en /api/register:', err);
    res.status(500).json({ error: 'Error interno al registrar el usuario' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' });
    }

    const user = await getUserByUsername(username);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    const isAdmin = Boolean(user.isAdmin);
    const token = signToken({ id: user.id, username: user.username, isAdmin });
    res.json({ token, user: { id: user.id, username: user.username, isAdmin } });
  } catch (err) {
    console.error('Error en /api/login:', err);
    res.status(500).json({ error: 'Error interno al iniciar sesión' });
  }
});

app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ user: { id: req.user.id, username: req.user.username, isAdmin: Boolean(req.user.isAdmin) } });
});

// Saldo actual (autoritativo, leído de la base) + historial reciente del usuario logueado
app.get('/api/state', authMiddleware, async (req, res) => {
  try {
    const user = await getUserByUsername(req.user.username);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    const history = await getHistoryForUser(req.user.id, 30);
    res.json({ saldo: user.saldo ?? SALDO_INICIAL, history });
  } catch (err) {
    console.error('Error en /api/state:', err);
    res.status(500).json({ error: 'Error interno al obtener el estado del jugador' });
  }
});

// Registra un movimiento de saldo real (apuesta, ganancia, empate o depósito) y lo persiste.
app.post('/api/transaction', authMiddleware, async (req, res) => {
  try {
    const { juego, tipo, monto, detalle } = req.body || {};

    if (!juego || !tipo || typeof monto !== 'number' || !Number.isFinite(monto) || monto === 0) {
      return res.status(400).json({ error: 'Movimiento inválido' });
    }

    let nuevoSaldo;
    try {
      nuevoSaldo = await adjustUserBalance(req.user.username, monto);
    } catch (err) {
      if (err.name === 'ConditionalCheckFailedException') {
        return res.status(400).json({ error: 'Saldo insuficiente' });
      }
      throw err;
    }

    const entry = await addHistoryEntry(req.user.id, {
      juego,
      tipo,
      monto,
      detalle: detalle || '',
    });

    res.json({ saldo: nuevoSaldo, entry });
  } catch (err) {
    console.error('Error en /api/transaction:', err);
    res.status(500).json({ error: 'Error interno al registrar el movimiento' });
  }
});

// Estadísticas agregadas de toda la plataforma (solo administradores)
app.get('/api/admin/stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [usuarios, historial] = await Promise.all([listAllUsers(), getAllHistory()]);

    const porJuego = {};
    let totalApostado = 0;
    let totalGanado = 0;
    let totalDepositado = 0;

    for (const mov of historial) {
      if (!porJuego[mov.juego]) {
        porJuego[mov.juego] = { jugadas: 0, apostado: 0, ganado: 0 };
      }
      if (mov.tipo === 'apuesta') {
        porJuego[mov.juego].jugadas += 1;
        porJuego[mov.juego].apostado += Math.abs(mov.monto);
        totalApostado += Math.abs(mov.monto);
      } else if (mov.tipo === 'ganancia') {
        porJuego[mov.juego].ganado += mov.monto;
        totalGanado += mov.monto;
      } else if (mov.tipo === 'deposito') {
        totalDepositado += mov.monto;
      }
    }

    const totalSaldoEnCirculacion = usuarios.reduce((acc, u) => acc + (u.saldo || 0), 0);

    res.json({
      totalUsuarios: usuarios.length,
      totalSaldoEnCirculacion,
      totalApostado,
      totalGanado,
      totalDepositado,
      gananciaCasa: totalApostado - totalGanado,
      porJuego,
      usuarios: usuarios
        .map((u) => ({
          username: u.username,
          saldo: u.saldo || 0,
          isAdmin: Boolean(u.isAdmin),
          createdAt: u.createdAt,
        }))
        .sort((a, b) => b.saldo - a.saldo),
    });
  } catch (err) {
    console.error('Error en /api/admin/stats:', err);
    res.status(500).json({ error: 'Error interno al calcular estadísticas' });
  }
});

// Sirve el build de Vite (carpeta dist/)
app.use(express.static(path.join(__dirname, '../dist')));

// Cualquier otra ruta cae al index.html (soporte de SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

httpServer.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});
