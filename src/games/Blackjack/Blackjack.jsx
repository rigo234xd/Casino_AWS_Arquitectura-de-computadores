import { useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { useGame } from '../../context/GameContext';
import { IconBack } from '../../components/icons/UiIcons';
import { stepFor } from '../../utils/betStep';

export const Blackjack = ({ volver }) => {
  const toast = useToast();
  const { saldo, registrarMovimiento } = useGame();
  const [manoJugador, setManoJugador] = useState([]);
  const [manoCrupier, setManoCrupier] = useState([]);
  const [juegoActivo, setJuegoActivo] = useState(false);
  const [mensaje, setMensaje] = useState('Coloca tu apuesta');
  const [apuestaActual, setApuestaActual] = useState(10);
  const [revelado, setRevelado] = useState(false);

  const palos = ['♥', '♦', '♠', '♣'];
  const valores = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  const generarCarta = () => {
    const valor = valores[Math.floor(Math.random() * valores.length)];
    const palo = palos[Math.floor(Math.random() * palos.length)];
    return { valor, palo, color: (palo === '♥' || palo === '♦') ? '#ff4d4d' : '#222' };
  };

  const handleApuestaInput = (e) => {
    const val = parseInt(e.target.value, 10);
    setApuestaActual(Number.isNaN(val) ? 1 : Math.max(1, val));
  };

  const calcularPuntos = (mano) => {
    let puntos = 0;
    let ases = 0;
    mano.forEach(carta => {
      if (carta.valor === 'A') { ases += 1; puntos += 11; }
      else if (['J', 'Q', 'K'].includes(carta.valor)) { puntos += 10; }
      else { puntos += parseInt(carta.valor); }
    });
    while (puntos > 21 && ases > 0) { puntos -= 10; ases -= 1; }
    return puntos;
  };

  const iniciarJuego = async () => {
    if (saldo < apuestaActual) return toast.error('Saldo insuficiente');
    try {
      await registrarMovimiento('Blackjack', 'apuesta', -apuestaActual, 'Apuesta inicial');
    } catch (err) {
      return toast.error(err.message || 'No se pudo realizar la apuesta');
    }
    setManoJugador([generarCarta(), generarCarta()]);
    setManoCrupier([generarCarta(), generarCarta()]);
    setJuegoActivo(true);
    setRevelado(false);
    setMensaje("¿Pedir o Plantarse?");
  };

  const pedirCarta = () => {
    const nuevaMano = [...manoJugador, generarCarta()];
    setManoJugador(nuevaMano);
    if (calcularPuntos(nuevaMano) > 21) {
      setMensaje("¡Te has pasado! La casa gana.");
      setJuegoActivo(false);
      setRevelado(true);
      toast.error(`Te pasaste de 21. Perdiste $${apuestaActual}`);
    }
  };

  const plantarse = async () => {
    setJuegoActivo(false);
    setRevelado(true);
    let manoC = [...manoCrupier];
    while (calcularPuntos(manoC) < 17) {
      manoC.push(generarCarta());
    }
    setManoCrupier(manoC);

    const ptsJ = calcularPuntos(manoJugador);
    const ptsC = calcularPuntos(manoC);

    if (ptsC > 21 || ptsJ > ptsC) {
      setMensaje("¡GANASTE!");
      toast.success(`¡Ganaste $${apuestaActual}!`);
      try {
        await registrarMovimiento('Blackjack', 'ganancia', apuestaActual * 2, `Pago x2 - Jugador ${ptsJ} vs Crupier ${ptsC}`);
      } catch (err) {
        toast.error(err.message || 'No se pudo acreditar el pago');
      }
    } else if (ptsJ === ptsC) {
      setMensaje("EMPATE");
      toast.info('Empate: se devolvió tu apuesta');
      try {
        await registrarMovimiento('Blackjack', 'empate', apuestaActual, `Devolución de apuesta - Jugador ${ptsJ} vs Crupier ${ptsC}`);
      } catch (err) {
        toast.error(err.message || 'No se pudo devolver la apuesta');
      }
    } else {
      setMensaje("LA CASA GANA");
      toast.error(`Perdiste $${apuestaActual}`);
    }
  };

  return (
    <div style={styles.container}>
      <button onClick={volver} style={styles.btnBack}><IconBack size={13} /> ABANDONAR MESA</button>

      <div style={styles.mesa} className="game-mesa">
        {/* SECCIÓN DEL CRUPIER */}
        <div style={styles.section}>
          <p style={styles.label}>CRUPIER {revelado && `(${calcularPuntos(manoCrupier)})`}</p>
          <div style={styles.cardArea}>
            {manoCrupier.map((c, i) => (
              <Card key={i} carta={c} ocultar={i === 1 && !revelado} />
            ))}
          </div>
        </div>

        {/* INFO CENTRAL */}
        <div style={styles.centerInfo}>
          <h2 style={{...styles.msg, color: mensaje.includes('GANASTE') ? '#4caf50' : 'white'}}>
            {mensaje}
          </h2>
        </div>

        {/* SECCIÓN DEL JUGADOR */}
        <div style={styles.section}>
          <div style={styles.cardArea}>
            {manoJugador.map((c, i) => <Card key={i} carta={c} />)}
          </div>
          <p style={styles.label}>TUS PUNTOS: {calcularPuntos(manoJugador)}</p>
        </div>

        {/* CONTROLES */}
        <div style={styles.controls}>
          {!juegoActivo ? (
            <div style={styles.betBox}>
              <div style={styles.chipsRow}>
                {[10, 50, 100].map(m => (
                  <button key={m} onClick={() => setApuestaActual(m)}
                    style={{...styles.chip, borderColor: apuestaActual === m ? 'gold' : 'transparent'}}>
                    ${m}
                  </button>
                ))}
              </div>
              <div style={styles.amountBox}>
                <button onClick={() => setApuestaActual(prev => Math.max(1, prev - stepFor(prev)))} style={styles.mathBtn}>-</button>
                <input
                  type="number"
                  min="1"
                  value={apuestaActual}
                  onChange={handleApuestaInput}
                  style={styles.amountInput}
                />
                <button onClick={() => setApuestaActual(prev => prev + stepFor(prev))} style={styles.mathBtn}>+</button>
              </div>
              <button onClick={iniciarJuego} style={styles.btnDeal}>REPARTIR</button>
            </div>
          ) : (
            <div style={styles.actionsRow}>
              <button onClick={pedirCarta} style={styles.btnHit}>PEDIR</button>
              <button onClick={plantarse} style={styles.btnStand}>PLANTARSE</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// COMPONENTE DE CARTA ESTILIZADA
const Card = ({ carta, ocultar }) => {
  // El ángulo se calcula una sola vez por carta (al montar), no en cada render
  const [angulo] = useState(() => Math.floor(Math.random() * 4 - 2));

  return (
    <div
      className="game-card"
      style={{
        ...styles.card,
        background: ocultar ? 'linear-gradient(45deg, #1a1a1a, #444)' : 'white',
        transform: `rotate(${angulo}deg)`
      }}
    >
      {!ocultar ? (
        <>
          <div style={{...styles.cardCorner, color: carta.color}}>{carta.valor}</div>
          <div style={{...styles.cardSuit, color: carta.color}}>{carta.palo}</div>
          <div style={{...styles.cardCornerBottom, color: carta.color}}>{carta.valor}</div>
        </>
      ) : (
        <div style={styles.cardBack}>🎰</div>
      )}
    </div>
  );
};

const styles = {
  container: { textAlign: 'center', padding: '10px' },
  btnBack: { background: 'none', color: '#666', border: 'none', cursor: 'pointer', marginBottom: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' },
  mesa: {
    background: 'radial-gradient(circle, #1a5e20 0%, #003300 100%)',
    minHeight: '500px',
    borderRadius: '100px 100px 20px 20px',
    border: '12px solid #3e2723',
    boxShadow: '0 20px 50px rgba(0,0,0,0.8)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '40px'
  },
  section: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' },
  cardArea: { display: 'flex', gap: '10px', minHeight: '120px', justifyContent: 'center' },
  label: { fontSize: '0.9rem', color: 'rgba(255,255,255,0.7)', fontWeight: 'bold', letterSpacing: '2px' },
  msg: { fontSize: '1.8rem', textShadow: '0 2px 4px rgba(0,0,0,0.5)', margin: '20px 0' },
  card: {
    width: '80px', height: '120px', borderRadius: '8px', position: 'relative',
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    boxShadow: '3px 3px 10px rgba(0,0,0,0.4)', transition: '0.3s'
  },
  cardCorner: { position: 'absolute', top: '5px', left: '5px', fontWeight: 'bold', fontSize: '1.2rem' },
  cardCornerBottom: { position: 'absolute', bottom: '5px', right: '5px', fontWeight: 'bold', fontSize: '1.2rem', transform: 'rotate(180deg)' },
  cardSuit: { fontSize: '3rem' },
  cardBack: { fontSize: '2rem' },
  controls: { marginTop: '20px' },
  betBox: { display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'center' },
  chipsRow: { display: 'flex', gap: '10px' },
  chip: {
    width: '50px', height: '50px', borderRadius: '50%', border: '3px solid transparent',
    background: '#222', color: 'gold', fontWeight: 'bold', cursor: 'pointer'
  },
  amountBox: {
    display: 'flex', alignItems: 'center', gap: '15px', background: 'rgba(0,0,0,0.5)',
    padding: '8px 16px', borderRadius: '50px', border: '1px solid #444'
  },
  mathBtn: {
    background: 'white', color: 'black', border: 'none', width: '28px', height: '28px',
    borderRadius: '50%', cursor: 'pointer', fontWeight: 'bold', fontSize: '1.1rem'
  },
  amountInput: {
    fontSize: '1.2rem', fontWeight: 'bold', color: 'gold', minWidth: '80px', maxWidth: '100px',
    background: 'transparent', border: 'none', borderBottom: '2px solid gold', textAlign: 'center',
    outline: 'none'
  },
  btnDeal: { 
    padding: '12px 40px', background: 'gold', color: 'black', fontWeight: 'bold', 
    border: 'none', borderRadius: '50px', cursor: 'pointer', fontSize: '1.1rem' 
  },
  actionsRow: { display: 'flex', gap: '20px', justifyContent: 'center' },
  btnHit: { padding: '15px 30px', background: '#2196f3', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' },
  btnStand: { padding: '15px 30px', background: '#f44336', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' }
};