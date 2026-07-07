import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../../context/AuthContext';

// Maneja la conexión de Socket.io para la mesa de póker: se conecta al
// montar, se desconecta al desmontar (por ejemplo al volver al lobby),
// y expone las acciones disponibles con sus respectivas promesas.
export function usePokerSocket() {
  const { token } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [tableState, setTableState] = useState(null);
  const [connectionError, setConnectionError] = useState('');

  useEffect(() => {
    const socket = io({
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (err) => setConnectionError(err.message || 'No se pudo conectar'));
    socket.on('poker:state', (state) => setTableState(state));

    return () => {
      socket.disconnect();
    };
  }, [token]);

  const emitWithAck = useCallback((event, payload) => {
    return new Promise((resolve, reject) => {
      const socket = socketRef.current;
      if (!socket) {
        reject(new Error('Sin conexión con el servidor'));
        return;
      }
      socket.emit(event, payload, (res) => {
        if (res && res.ok) resolve(res);
        else reject(new Error((res && res.error) || 'Ocurrió un error'));
      });
    });
  }, []);

  const createTable = useCallback((buyIn) => emitWithAck('poker:create', { buyIn }), [emitWithAck]);
  const joinTable = useCallback((code, buyIn) => emitWithAck('poker:join', { code, buyIn }), [emitWithAck]);
  const startHand = useCallback((code) => emitWithAck('poker:start', { code }), [emitWithAck]);
  const act = useCallback((code, action, amount) => emitWithAck('poker:action', { code, action, amount }), [emitWithAck]);
  const leaveTable = useCallback(
    (code) => emitWithAck('poker:leave', { code }).then((res) => {
      setTableState(null);
      return res;
    }),
    [emitWithAck]
  );

  return { connected, tableState, connectionError, createTable, joinTable, startHand, act, leaveTable };
}
