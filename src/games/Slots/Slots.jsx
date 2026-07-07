import { useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { useGame } from '../../context/GameContext';
import { IconBack } from '../../components/icons/UiIcons';
import { stepFor } from '../../utils/betStep';
import sevenIcon from '../../assets/icons/symbol-seven.svg';
import heartIcon from '../../assets/icons/symbol-heart.svg';
import spadeIcon from '../../assets/icons/symbol-spade.svg';
import cherryIcon from '../../assets/icons/symbol-cherry.svg';
import appleIcon from '../../assets/icons/symbol-apple.svg';

const SYMBOLS = [
  { id: 'seven', src: sevenIcon, value: 100 },
  { id: 'heart', src: heartIcon, value: 50 },
  { id: 'spade', src: spadeIcon, value: 30 },
  { id: 'cherry', src: cherryIcon, value: 15 },
  { id: 'apple', src: appleIcon, value: 5 },
];

const symbolById = (id) => SYMBOLS.find(s => s.id === id);

export const Slots = ({ volver }) => {
  const toast = useToast();
  const { saldo, registrarMovimiento } = useGame();
  const [apuesta, setApuesta] = useState(10);
  const [girando, setGirando] = useState(false);
  const [mensaje, setMensaje] = useState('PRUEBA TU SUERTE');
  const [lastWin, setLastWin] = useState(0);

  // Matriz inicial 3x3 (guarda ids de símbolos, no el ícono en sí)
  const [grid, setGrid] = useState([
    ['seven', 'heart', 'spade'],
    ['cherry', 'seven', 'apple'],
    ['spade', 'cherry', 'seven']
  ]);

  const getRandomSymbolId = () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id;

  const handleApuestaInput = (e) => {
    const val = parseInt(e.target.value, 10);
    setApuesta(Number.isNaN(val) ? 5 : Math.max(5, val));
  };

  const ejecutarGiro = async () => {
    if (saldo < apuesta) return toast.error('Saldo insuficiente');

    try {
      await registrarMovimiento('Slots', 'apuesta', -apuesta, 'Giro de slots');
    } catch (err) {
      return toast.error(err.message || 'No se pudo realizar la apuesta');
    }

    setGirando(true);
    setMensaje("GIRANDO...");
    setLastWin(0);

    let count = 0;
    const interval = setInterval(() => {
      setGrid([
        [getRandomSymbolId(), getRandomSymbolId(), getRandomSymbolId()],
        [getRandomSymbolId(), getRandomSymbolId(), getRandomSymbolId()],
        [getRandomSymbolId(), getRandomSymbolId(), getRandomSymbolId()]
      ]);
      count++;
      if (count > 15) {
        clearInterval(interval);
        validarResultado();
      }
    }, 100);
  };

  const validarResultado = async () => {
    const finalGrid = [
      [getRandomSymbolId(), getRandomSymbolId(), getRandomSymbolId()],
      [getRandomSymbolId(), getRandomSymbolId(), getRandomSymbolId()],
      [getRandomSymbolId(), getRandomSymbolId(), getRandomSymbolId()]
    ];
    setGrid(finalGrid);
    setGirando(false);

    let premioTotal = 0;
    const lineas = [
      [finalGrid[0][0], finalGrid[0][1], finalGrid[0][2]], // Arriba
      [finalGrid[1][0], finalGrid[1][1], finalGrid[1][2]], // Centro
      [finalGrid[2][0], finalGrid[2][1], finalGrid[2][2]], // Abajo
      [finalGrid[0][0], finalGrid[1][1], finalGrid[2][2]], // Diagonal \
      [finalGrid[0][2], finalGrid[1][1], finalGrid[2][0]], // Diagonal /
    ];

    lineas.forEach(linea => {
      if (linea[0] === linea[1] && linea[1] === linea[2]) {
        const sym = symbolById(linea[0]);
        premioTotal += apuesta * sym.value;
      }
    });

    if (premioTotal > 0) {
      setLastWin(premioTotal);
      setMensaje(`¡GANASTE $${premioTotal.toLocaleString()}!`);
      toast.success(`¡Ganaste $${premioTotal.toLocaleString()}!`);
      try {
        await registrarMovimiento('Slots', 'ganancia', premioTotal, 'Combinación ganadora');
      } catch (err) {
        toast.error(err.message || 'No se pudo acreditar el pago');
      }
    } else {
      setMensaje("INTÉNTALO DE NUEVO");
      toast.error(`Perdiste $${apuesta}`);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <button onClick={volver} style={styles.btnBack}><IconBack size={13} /> VOLVER</button>
        <h1 style={styles.goldTitle}>GOLDEN SLOTS 3X3</h1>
        <div style={{width: '80px'}}></div>
      </div>

      <div style={styles.machine}>
        {/* Pantalla de Premios */}
        <div style={styles.display}>
          <div style={styles.displayText}>
            <small style={{fontSize: '0.6rem', color: '#666'}}>LAST WIN</small><br/>
            <span style={{color: 'gold'}}>${lastWin.toLocaleString()}</span>
          </div>
          <div style={styles.displayText}>
            <small style={{fontSize: '0.6rem', color: '#666'}}>STATUS</small><br/>
            <span style={{fontSize: '0.9rem'}}>{mensaje}</span>
          </div>
        </div>

        {/* Rejilla de Juego */}
        <div style={styles.grid}>
          {grid.map((col, i) => (
            <div key={i} style={styles.column}>
              {col.map((symbolId, j) => (
                <div key={j} style={styles.cell}>
                  <img src={symbolById(symbolId).src} alt={symbolId} style={styles.symbolImg} />
                </div>
              ))}
            </div>
          ))}
          <div style={styles.winLines}>
            <div style={styles.lineH}></div>
            <div style={{...styles.lineH, top: '50%'}}></div>
            <div style={{...styles.lineH, top: '83%'}}></div>
          </div>
        </div>

        {/* Controles */}
        <div style={styles.controls}>
          <div style={styles.betBox}>
            <button onClick={() => setApuesta(a => Math.max(5, a - stepFor(a)))} style={styles.mathBtn}>-</button>
            <div style={styles.betValue}>
              <small style={{fontSize: '0.5rem', color: '#888'}}>BET</small><br/>
              <input
                type="number"
                min="5"
                value={apuesta}
                onChange={handleApuestaInput}
                style={styles.betInput}
              />
            </div>
            <button onClick={() => setApuesta(a => a + stepFor(a))} style={styles.mathBtn}>+</button>
          </div>
          <button 
            onClick={ejecutarGiro} 
            disabled={girando} 
            style={{...styles.spinBtn, opacity: girando ? 0.5 : 1}}
          >
            {girando ? '...' : 'SPIN'}
          </button>
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: { color: 'white', maxWidth: '500px', margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' },
  btnBack: { background: 'none', border: 'none', color: '#555', cursor: 'pointer', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '6px' },
  goldTitle: { color: 'gold', fontSize: '1.2rem', letterSpacing: '3px' },
  machine: {
    background: '#111', padding: '25px', borderRadius: '30px', 
    border: '2px solid #333', boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
  },
  display: { 
    display: 'flex', justifyContent: 'space-between', background: '#000', 
    padding: '15px', borderRadius: '15px', marginBottom: '20px', border: '1px solid #222' 
  },
  displayText: { textAlign: 'center', fontWeight: 'bold' },
  grid: { 
    display: 'flex', gap: '10px', background: '#1a1a1a', padding: '15px', 
    borderRadius: '20px', position: 'relative', border: '1px solid #333' 
  },
  column: { display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 },
  cell: {
    height: '80px', background: 'linear-gradient(145deg, #222, #111)',
    borderRadius: '12px', display: 'flex', alignItems: 'center',
    justifyContent: 'center', border: '1px solid #333'
  },
  symbolImg: { width: '48px', height: '48px', objectFit: 'contain' },
  winLines: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  lineH: { position: 'absolute', left: '5%', right: '5%', top: '16%', height: '2px', background: 'rgba(255,215,0,0.2)' },
  controls: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '25px' },
  betBox: { 
    display: 'flex', alignItems: 'center', gap: '15px', background: '#000', 
    padding: '5px 15px', borderRadius: '50px', border: '1px solid #333' 
  },
  mathBtn: { background: 'gold', border: 'none', width: '24px', height: '24px', borderRadius: '50%', cursor: 'pointer', fontWeight: 'bold' },
  betValue: { textAlign: 'center', fontWeight: 'bold', minWidth: '50px' },
  betInput: {
    background: 'transparent', border: 'none', borderBottom: '2px solid gold', color: 'gold',
    fontWeight: 'bold', fontSize: '0.95rem', width: '60px', textAlign: 'center', outline: 'none'
  },
  spinBtn: { 
    background: 'linear-gradient(to bottom, gold, #b8860b)', color: 'black', 
    border: 'none', padding: '15px 40px', borderRadius: '15px', 
    fontWeight: 'bold', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 5px 15px rgba(218,165,32,0.3)' 
  }
};