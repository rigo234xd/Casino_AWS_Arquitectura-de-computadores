import { useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { useGame } from '../../context/GameContext';
import { IconBack } from '../../components/icons/UiIcons';
import { stepFor } from '../../utils/betStep';
import ballIcon from '../../assets/icons/circle-ring.svg';

export const Ruleta = ({ volver }) => {
  const toast = useToast();
  const { saldo, registrarMovimiento } = useGame();
  const [apuesta, setApuesta] = useState(10);
  const [seleccion, setSeleccion] = useState('rojo');
  const [tipoApuesta, setTipoApuesta] = useState('color');
  const [girando, setGirando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [mensaje, setMensaje] = useState('¡Hagan sus apuestas!');

  const rojos = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

  const seleccionarApuesta = (tipo, valor) => {
    if (girando) return;
    setTipoApuesta(tipo);
    setSeleccion(valor);
  };

  const handleApuestaInput = (e) => {
    const val = parseInt(e.target.value, 10);
    setApuesta(Number.isNaN(val) ? 0 : Math.max(0, val));
  };

  const girarRuleta = async () => {
    if (saldo < apuesta) return toast.error('¡Saldo insuficiente!');
    if (apuesta <= 0) return toast.error('Apuesta un monto válido');

    try {
      await registrarMovimiento('Ruleta', 'apuesta', -apuesta, 'Apuesta en ruleta');
    } catch (err) {
      return toast.error(err.message || 'No se pudo realizar la apuesta');
    }

    setGirando(true);
    setMensaje("¡La bola está corriendo!");

    setTimeout(async () => {
      const numGanador = Math.floor(Math.random() * 37);
      const colorGanador = numGanador === 0 ? 'verde' : (rojos.includes(numGanador) ? 'rojo' : 'negro');
      const esPar = numGanador !== 0 && numGanador % 2 === 0;

      setResultado({ numero: numGanador, color: colorGanador });
      setGirando(false);

      let gano = false;
      let premio = 0;

      if (tipoApuesta === 'color' && seleccion === colorGanador) { gano = true; premio = apuesta * 2; }
      else if (tipoApuesta === 'paridad' && ((seleccion === 'par' && esPar) || (seleccion === 'impar' && !esPar && numGanador !== 0))) { gano = true; premio = apuesta * 2; }
      else if (tipoApuesta === 'numero' && parseInt(seleccion) === numGanador) { gano = true; premio = apuesta * 36; }

      if (gano) {
        setMensaje(`✨ ¡GANASTE $${premio}! Salió el ${numGanador} ${colorGanador} ✨`);
        toast.success(`¡Ganaste $${premio}!`);
        try {
          await registrarMovimiento('Ruleta', 'ganancia', premio, `Salió ${numGanador} ${colorGanador}`);
        } catch (err) {
          toast.error(err.message || 'No se pudo acreditar el pago');
        }
      } else {
        setMensaje(`Perdiste... Salió el ${numGanador} ${colorGanador}`);
        toast.error(`Perdiste $${apuesta}`);
      }
    }, 2500);
  };

  return (
    <div style={styles.container}>
      <button onClick={volver} style={styles.btnBack}><IconBack size={13} /> VOLVER AL LOBBY</button>

      <div style={styles.mesa} className="game-mesa">
        {/* RUEDA VISUAL */}
        <div style={{...styles.wheel, animation: girando ? 'spin 0.6s linear infinite' : 'none'}}>
          {girando ? (
            <div role="img" aria-label="Bola girando" style={styles.ballImg} />
          ) : (
            <div style={styles.ball}>{resultado ? resultado.numero : '0'}</div>
          )}
        </div>

        <h2 style={styles.statusText}>{mensaje}</h2>

        {/* TABLERO INTERACTIVO */}
        <div style={styles.tablero}>
          <div 
            onClick={() => seleccionarApuesta('color', 'rojo')}
            style={{...styles.chip, background: '#d32f2f', border: seleccion === 'rojo' ? '4px solid gold' : 'none'}}
          >ROJO (x2)</div>
          
          <div 
            onClick={() => seleccionarApuesta('color', 'negro')}
            style={{...styles.chip, background: '#212121', border: seleccion === 'negro' ? '4px solid gold' : 'none'}}
          >NEGRO (x2)</div>

          <div 
            onClick={() => seleccionarApuesta('paridad', 'par')}
            style={{...styles.chip, background: '#1976d2', border: seleccion === 'par' ? '4px solid gold' : 'none'}}
          >PAR (x2)</div>

          <div 
            onClick={() => seleccionarApuesta('paridad', 'impar')}
            style={{...styles.chip, background: '#7b1fa2', border: seleccion === 'impar' ? '4px solid gold' : 'none'}}
          >IMPAR (x2)</div>
        </div>

        {/* SELECTOR DE NÚMERO */}
        <div style={{marginTop: '20px'}}>
          <p>O elige un número exacto (x36):</p>
          <input 
            type="number" min="0" max="36" 
            onChange={(e) => seleccionarApuesta('numero', e.target.value)}
            style={styles.numberInput}
            placeholder="0-36"
          />
        </div>

        {/* CONTROLES DE APUESTA */}
        <div style={styles.betActions}>
          <div style={styles.amountBox}>
            <button onClick={() => setApuesta(prev => Math.max(0, prev - stepFor(prev)))} style={styles.mathBtn}>-</button>
            <input
              type="number"
              min="0"
              value={apuesta}
              onChange={handleApuestaInput}
              style={styles.amountInput}
            />
            <button onClick={() => setApuesta(prev => prev + stepFor(prev))} style={styles.mathBtn}>+</button>
          </div>

          <button 
            onClick={girarRuleta} 
            disabled={girando}
            style={{...styles.playBtn, filter: girando ? 'grayscale(1)' : 'none'}}
          >
            {girando ? 'BOLA EN JUEGO...' : '¡APOSTAR AHORA!'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

const styles = {
  container: { color: 'white', textAlign: 'center' },
  btnBack: { background: 'none', color: '#666', border: 'none', cursor: 'pointer', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '6px' },
  mesa: {
    background: 'radial-gradient(circle, #0e3311 0%, #051a06 100%)',
    padding: '30px',
    borderRadius: '40px',
    border: '10px solid #4e342e',
    boxShadow: '0 0 50px rgba(0,0,0,0.7)',
    marginTop: '20px'
  },
  wheel: {
    width: '140px', height: '140px', borderRadius: '50%', border: '8px dashed gold',
    margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#111'
  },
  ball: { fontSize: '2.5rem', fontWeight: 'bold', color: 'gold' },
  ballImg: {
    width: '56px', height: '56px', backgroundColor: 'gold',
    WebkitMaskImage: `url(${ballIcon})`, maskImage: `url(${ballIcon})`,
    WebkitMaskSize: 'contain', maskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center', maskPosition: 'center',
    filter: 'drop-shadow(0 0 6px rgba(255,215,0,0.6))',
  },
  statusText: { minHeight: '40px', color: '#ffeb3b', textShadow: '0 0 10px black' },
  tablero: { display: 'flex', justifyContent: 'center', gap: '15px', marginTop: '20px', flexWrap: 'wrap' },
  chip: {
    padding: '15px 20px', borderRadius: '12px', cursor: 'pointer', fontWeight: 'bold',
    transition: '0.2s', boxShadow: '0 4px 0 rgba(0,0,0,0.4)', userSelect: 'none'
  },
  numberInput: {
    background: '#222', color: 'white', border: '2px solid gold', padding: '10px',
    borderRadius: '8px', width: '60px', textAlign: 'center', fontSize: '1.2rem'
  },
  betActions: {
    marginTop: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px'
  },
  amountBox: {
    display: 'flex', alignItems: 'center', gap: '20px', background: 'rgba(0,0,0,0.5)',
    padding: '10px 20px', borderRadius: '50px', border: '1px solid #444'
  },
  mathBtn: {
    background: 'white', color: 'black', border: 'none', width: '30px', height: '30px',
    borderRadius: '50%', cursor: 'pointer', fontWeight: 'bold', fontSize: '1.2rem'
  },
  amountDisplay: { fontSize: '1.5rem', fontWeight: 'bold', color: 'gold', minWidth: '80px' },
  amountInput: {
    fontSize: '1.5rem', fontWeight: 'bold', color: 'gold', minWidth: '90px', maxWidth: '110px',
    background: 'transparent', border: 'none', borderBottom: '2px solid gold', textAlign: 'center',
    outline: 'none', MozAppearance: 'textfield'
  },
  playBtn: {
    background: 'linear-gradient(to bottom, #ffd700, #ff8c00)',
    color: 'black', border: 'none', padding: '15px 50px', borderRadius: '50px',
    fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer',
    boxShadow: '0 5px 20px rgba(255,140,0,0.4)', transition: '0.3s'
  }
};