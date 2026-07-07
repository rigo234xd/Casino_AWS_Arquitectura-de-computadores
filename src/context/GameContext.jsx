import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

const GameContext = createContext(null);
const SALDO_INICIAL = 100;

async function apiCall(path, method, token, body) {
  const res = await fetch(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Error de red, intenta nuevamente');
  }
  return data;
}

export const GameProvider = ({ children }) => {
  const { user, token } = useAuth();
  const userId = user ? user.id : null;

  const [saldo, setSaldo] = useState(SALDO_INICIAL);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(userId));

  // Si el usuario cambia (login/logout/cambio de cuenta) y estamos deslogueados,
  // reseteamos a valores por defecto. Ajuste hecho durante el render (patrón
  // recomendado por React) para no encadenar un setState dentro de un efecto.
  const [gameUserId, setGameUserId] = useState(userId);
  if (userId !== gameUserId) {
    setGameUserId(userId);
    if (!userId) {
      setSaldo(SALDO_INICIAL);
      setHistory([]);
    }
  }

  // Al iniciar sesión (o cambiar de cuenta), trae el saldo real y el historial
  // real del servidor. Esta es la sincronización con el sistema externo (API),
  // por lo que corresponde a un efecto.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    apiCall('/api/state', 'GET', token)
      .then((data) => {
        if (cancelled) return;
        setSaldo(data.saldo);
        setHistory(data.history || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, token]);

  // Registra un movimiento real (apuesta, ganancia, empate o depósito).
  // monto: positivo suma al saldo, negativo resta. Lanza un error (con mensaje
  // legible) si el servidor rechaza el movimiento, p. ej. saldo insuficiente.
  const registrarMovimiento = useCallback(
    async (juego, tipo, monto, detalle) => {
      const data = await apiCall('/api/transaction', 'POST', token, { juego, tipo, monto, detalle });
      setSaldo(data.saldo);
      setHistory((prev) => [data.entry, ...prev].slice(0, 30));
      return data;
    },
    [token]
  );

  return (
    <GameContext.Provider value={{ saldo, history, loading, registrarMovimiento }}>
      {children}
    </GameContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useGame = () => {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame debe usarse dentro de <GameProvider>');
  return ctx;
};
