import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { IconBack } from '../../components/icons/UiIcons';
import { stepFor } from '../../utils/betStep';
import { usePokerSocket } from './usePokerSocket';
import { rankLabel, suitSymbol, isRedSuit } from './pokerCards';

const STATUS_LABELS = {
  active: 'En juego',
  folded: 'Se retiró',
  allin: 'ALL-IN',
  sitout: 'Fuera de la mano',
};

export const Poker = ({ volver }) => {
  const { user } = useAuth();
  const toast = useToast();
  const { connected, tableState, connectionError, createTable, joinTable, startHand, act, leaveTable } = usePokerSocket();

  const [buyIn, setBuyIn] = useState(200);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [, forceTick] = useState(0);

  useEffect(() => {
    if (connectionError) toast.error(connectionError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionError]);

  // Mientras haya un turno con límite de tiempo, refrescamos cada segundo
  // para que la cuenta regresiva se vea actualizada (el servidor es quien
  // manda: esto es solo la vista, no controla nada).
  useEffect(() => {
    if (!tableState?.turnDeadline) return;
    const interval = setInterval(() => forceTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [tableState?.turnDeadline]);

  const secondsLeft = tableState?.turnDeadline
    ? Math.max(0, Math.ceil((tableState.turnDeadline - Date.now()) / 1000))
    : null;

  const handleCreate = async () => {
    setLoading(true);
    try {
      await createTable(Number(buyIn));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    setLoading(true);
    try {
      await joinTable(joinCode.trim().toUpperCase(), Number(buyIn));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async () => {
    try {
      await startHand(tableState.code);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAction = async (action, amount) => {
    try {
      await act(tableState.code, action, amount);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleLeave = async () => {
    try {
      await leaveTable(tableState.code);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!tableState) {
    return (
      <div style={styles.container}>
        <button onClick={volver} style={styles.btnBack}><IconBack size={13} /> VOLVER</button>
        <div style={styles.lobby}>
          <h2 style={styles.lobbyTitle}>MESA DE PÓKER</h2>
          <p style={styles.lobbySubtitle}>Texas Hold'em simplificado. Crea una mesa y comparte el código con tus amigos.</p>

          {!connected && <p style={styles.info}>Conectando...</p>}

          <div style={styles.buyInRow}>
            <label style={styles.label}>Buy-in (se descuenta de tu saldo)</label>
            <input
              type="number"
              min="20"
              value={buyIn}
              onChange={(e) => setBuyIn(Math.max(20, parseInt(e.target.value, 10) || 20))}
              style={styles.input}
            />
          </div>

          <button onClick={handleCreate} disabled={loading || !connected} style={styles.btnPrimary}>
            CREAR MESA NUEVA
          </button>

          <div style={styles.divider}>o únete con un código</div>

          <div style={styles.joinRow}>
            <input
              placeholder="CÓDIGO"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={5}
              style={styles.codeInput}
            />
            <button onClick={handleJoin} disabled={loading || !connected || joinCode.length < 5} style={styles.btnSecondary}>
              UNIRSE
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isHost = tableState.hostUserId === user.id;

  return (
    <div style={styles.container}>
      <div style={styles.topBar}>
        <button onClick={handleLeave} style={styles.btnBack}><IconBack size={13} /> SALIR DE LA MESA</button>
        <div style={styles.codeDisplay}>CÓDIGO: <b>{tableState.code}</b></div>
      </div>

      <div style={styles.tableFelt}>
        <div style={styles.communityRow}>
          {Array.from({ length: 5 }).map((_, i) => (
            <MiniCard key={i} card={tableState.communityCards[i]} size="lg" />
          ))}
        </div>
        <div style={styles.potDisplay}>POZO: ${tableState.pot.toLocaleString()}</div>

        {tableState.lastResult && <ResultBanner result={tableState.lastResult} />}

        <div style={styles.seatsGrid}>
          {tableState.seats.map((seat, i) =>
            seat ? (
              <SeatView
                key={i}
                seat={seat}
                isTurn={tableState.turnSeat === i}
                isDealer={tableState.dealerSeat === i}
                secondsLeft={tableState.turnSeat === i ? secondsLeft : null}
              />
            ) : (
              <div key={i} style={styles.emptySeat}>Asiento libre</div>
            )
          )}
        </div>
      </div>

      <div style={styles.controls}>
        {tableState.phase === 'waiting' && tableState.canStart && isHost && (
          <button onClick={handleStart} style={styles.btnPrimary}>INICIAR MANO</button>
        )}
        {tableState.phase === 'waiting' && tableState.canStart && !isHost && (
          <p style={styles.info}>Esperando a que el anfitrión inicie la mano...</p>
        )}
        {tableState.phase === 'waiting' && !tableState.canStart && (
          <p style={styles.info}>Se necesitan al menos 2 jugadores con fichas para empezar.</p>
        )}
        {tableState.legalActions && secondsLeft !== null && (
          <p style={{ ...styles.info, color: secondsLeft <= 10 ? '#e57373' : '#888' }}>
            Tenés {secondsLeft}s para actuar antes de que se pase tu turno automáticamente
          </p>
        )}
        {tableState.legalActions && (
          <ActionBar legal={tableState.legalActions} onAction={handleAction} />
        )}
      </div>
    </div>
  );
};

const ActionBar = ({ legal, onAction }) => {
  const [raiseTo, setRaiseTo] = useState(legal.minRaiseTo);
  const [lastMinRaiseTo, setLastMinRaiseTo] = useState(legal.minRaiseTo);

  // Cuando cambia el turno/ronda (y por lo tanto el mínimo permitido),
  // reiniciamos el valor propuesto. Se ajusta durante el render, no en un
  // efecto, siguiendo el patrón ya usado en el resto de la app.
  if (legal.minRaiseTo !== lastMinRaiseTo) {
    setLastMinRaiseTo(legal.minRaiseTo);
    setRaiseTo(legal.minRaiseTo);
  }

  const clamp = (v) => Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, v));

  return (
    <div style={styles.actionBar}>
      <button onClick={() => onAction('fold')} style={styles.btnFold}>FOLDEAR</button>
      {legal.canCheck && (
        <button onClick={() => onAction('check')} style={styles.btnCheck}>PASAR</button>
      )}
      {legal.canCall && (
        <button onClick={() => onAction('call')} style={styles.btnCall}>IGUALAR ${legal.toCall.toLocaleString()}</button>
      )}
      {legal.canRaise && (
        <div style={styles.raiseBox}>
          <button onClick={() => setRaiseTo((v) => clamp(v - stepFor(v)))} style={styles.mathBtn}>-</button>
          <input
            type="number"
            value={raiseTo}
            onChange={(e) => setRaiseTo(clamp(parseInt(e.target.value, 10) || legal.minRaiseTo))}
            style={styles.raiseInput}
          />
          <button onClick={() => setRaiseTo((v) => clamp(v + stepFor(v)))} style={styles.mathBtn}>+</button>
          <button onClick={() => onAction('raise', raiseTo)} style={styles.btnRaise}>SUBIR</button>
        </div>
      )}
      {legal.canAllIn && (
        <button onClick={() => onAction('allin')} style={styles.btnAllIn}>ALL-IN</button>
      )}
    </div>
  );
};

const SeatView = ({ seat, isTurn, isDealer, secondsLeft }) => (
  <div style={{ ...styles.seat, ...(isTurn ? styles.seatActive : {}), opacity: seat.status === 'folded' ? 0.45 : 1 }}>
    {isDealer && <div style={styles.dealerChip}>D</div>}
    {isTurn && secondsLeft !== null && (
      <div style={{ ...styles.turnTimer, ...(secondsLeft <= 10 ? styles.turnTimerUrgent : {}) }}>{secondsLeft}s</div>
    )}
    <div style={styles.seatName}>
      {seat.username}{seat.isYou ? ' (tú)' : ''}
      {!seat.connected && <span style={styles.disconnectedTag}> · desconectado</span>}
    </div>
    <div style={styles.holeCards}>
      {seat.holeCards.map((c, i) => <MiniCard key={i} card={c} />)}
    </div>
    <div style={styles.seatStack}>${seat.stack.toLocaleString()}</div>
    {seat.committed > 0 && <div style={styles.betChip}>Apostó ${seat.committed.toLocaleString()}</div>}
    <div style={styles.seatStatus}>{STATUS_LABELS[seat.status] || seat.status}</div>
  </div>
);

const MiniCard = ({ card, size }) => {
  const big = size === 'lg';
  const style = big ? styles.communityCard : styles.miniCard;
  if (card === undefined) {
    return <div style={{ ...style, ...styles.cardEmpty }}></div>;
  }
  if (card === null) {
    return <div style={{ ...style, ...styles.cardBack }}></div>;
  }
  return (
    <div style={{ ...style, color: isRedSuit(card.suit) ? '#d32f2f' : '#111' }}>
      {rankLabel(card.rank)}{suitSymbol(card.suit)}
    </div>
  );
};

const ResultBanner = ({ result }) => (
  <div style={styles.resultBanner}>
    {result.type === 'fold' ? (
      <p style={styles.resultLine}>
        <b>{result.winners[0].username}</b> ganó ${result.winners[0].amountWon.toLocaleString()} (los demás se retiraron)
      </p>
    ) : (
      result.winners.map((w) => (
        <p key={w.userId} style={styles.resultLine}>
          <b>{w.username}</b> ganó ${w.amountWon.toLocaleString()} con {w.category}
        </p>
      ))
    )}
  </div>
);

const styles = {
  container: { maxWidth: '900px', margin: '0 auto', color: 'white' },
  btnBack: { background: 'none', color: '#666', border: 'none', cursor: 'pointer', marginBottom: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' },
  lobby: {
    background: '#111', border: '1px solid #333', borderRadius: '28px', padding: '35px',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', textAlign: 'center',
  },
  lobbyTitle: { color: 'gold', fontSize: '1.3rem', letterSpacing: '2px', margin: 0 },
  lobbySubtitle: { color: '#888', fontSize: '0.85rem', maxWidth: '420px' },
  info: { color: '#888', fontSize: '0.85rem' },
  buyInRow: { display: 'flex', flexDirection: 'column', gap: '6px', width: '220px' },
  label: { fontSize: '0.7rem', color: '#aaa', fontWeight: 'bold' },
  input: {
    background: '#000', border: '1px solid #333', color: 'gold', fontWeight: 'bold',
    borderRadius: '10px', padding: '10px', textAlign: 'center', fontSize: '1rem', outline: 'none',
  },
  btnPrimary: {
    background: 'gold', color: 'black', border: 'none', padding: '14px 30px', borderRadius: '50px',
    fontWeight: '900', cursor: 'pointer', fontSize: '0.95rem', letterSpacing: '1px',
  },
  btnSecondary: {
    background: 'none', border: '1px solid gold', color: 'gold', padding: '12px 20px', borderRadius: '50px',
    fontWeight: 'bold', cursor: 'pointer', fontSize: '0.85rem',
  },
  divider: { color: '#555', fontSize: '0.75rem', margin: '4px 0' },
  joinRow: { display: 'flex', gap: '10px' },
  codeInput: {
    background: '#000', border: '1px solid #333', color: 'white', borderRadius: '10px',
    padding: '10px', textAlign: 'center', fontSize: '1rem', letterSpacing: '3px', width: '140px', outline: 'none',
  },
  topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' },
  codeDisplay: { color: '#aaa', fontSize: '0.8rem', letterSpacing: '1px' },
  tableFelt: {
    background: 'radial-gradient(circle, #0e3311 0%, #051a06 100%)', borderRadius: '30px',
    border: '10px solid #4e342e', padding: '25px', boxShadow: '0 0 50px rgba(0,0,0,0.6)',
  },
  communityRow: { display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '10px' },
  potDisplay: { textAlign: 'center', color: '#ffeb3b', fontWeight: 'bold', marginBottom: '15px', textShadow: '0 0 10px black' },
  resultBanner: {
    background: 'rgba(0,0,0,0.6)', border: '1px solid gold', borderRadius: '14px',
    padding: '10px 16px', marginBottom: '15px', textAlign: 'center',
  },
  resultLine: { margin: '2px 0', fontSize: '0.85rem', color: 'gold' },
  seatsGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' },
  seat: {
    background: 'rgba(0,0,0,0.45)', border: '1px solid #333', borderRadius: '16px',
    padding: '10px', textAlign: 'center', position: 'relative', minHeight: '110px',
  },
  seatActive: { border: '2px solid gold', boxShadow: '0 0 12px rgba(255,215,0,0.5)' },
  emptySeat: {
    background: 'rgba(0,0,0,0.2)', border: '1px dashed #333', borderRadius: '16px',
    padding: '10px', textAlign: 'center', color: '#555', fontSize: '0.75rem', minHeight: '110px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  dealerChip: {
    position: 'absolute', top: '6px', right: '6px', background: 'white', color: 'black',
    borderRadius: '50%', width: '20px', height: '20px', fontSize: '0.65rem', fontWeight: '900',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  turnTimer: {
    position: 'absolute', top: '6px', left: '6px', background: 'gold', color: 'black',
    borderRadius: '50%', width: '26px', height: '26px', fontSize: '0.65rem', fontWeight: '900',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  turnTimerUrgent: { background: '#e57373', color: 'white' },
  disconnectedTag: { color: '#e57373', fontSize: '0.65rem', fontWeight: 'normal' },
  seatName: { color: 'white', fontSize: '0.8rem', fontWeight: 'bold', marginBottom: '6px' },
  holeCards: { display: 'flex', justifyContent: 'center', gap: '4px', marginBottom: '6px' },
  seatStack: { color: 'gold', fontWeight: 'bold', fontSize: '0.85rem' },
  betChip: { color: '#ffeb3b', fontSize: '0.7rem', marginTop: '4px' },
  seatStatus: { color: '#888', fontSize: '0.65rem', marginTop: '4px' },
  miniCard: {
    width: '28px', height: '40px', borderRadius: '4px', background: 'white',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 'bold',
  },
  communityCard: {
    width: '44px', height: '62px', borderRadius: '6px', background: 'white',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', fontWeight: 'bold',
  },
  cardBack: { background: 'linear-gradient(45deg, #1a1a1a, #444)' },
  cardEmpty: { background: 'rgba(255,255,255,0.08)', border: '1px dashed rgba(255,255,255,0.2)' },
  controls: { marginTop: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' },
  actionBar: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' },
  btnFold: { background: '#f44336', color: 'white', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' },
  btnCheck: { background: '#2196f3', color: 'white', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' },
  btnCall: { background: '#2196f3', color: 'white', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' },
  btnAllIn: { background: '#9c27b0', color: 'white', border: 'none', padding: '12px 20px', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' },
  raiseBox: { display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(0,0,0,0.5)', padding: '6px 12px', borderRadius: '50px', border: '1px solid #444' },
  mathBtn: { background: 'white', color: 'black', border: 'none', width: '26px', height: '26px', borderRadius: '50%', cursor: 'pointer', fontWeight: 'bold' },
  raiseInput: { width: '70px', background: 'transparent', border: 'none', borderBottom: '2px solid gold', color: 'gold', fontWeight: 'bold', textAlign: 'center', outline: 'none' },
  btnRaise: { background: 'gold', color: 'black', border: 'none', padding: '8px 16px', borderRadius: '20px', fontWeight: '900', cursor: 'pointer' },
};
