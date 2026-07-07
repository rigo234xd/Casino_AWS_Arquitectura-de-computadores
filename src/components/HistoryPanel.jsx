import { useGame } from '../context/GameContext';
import { IconBack } from './icons/UiIcons';

export const HistoryPanel = ({ close }) => {
  const { history: entries } = useGame();

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <button onClick={close} style={styles.btnBack}>
            <IconBack size={15} /> VOLVER
          </button>
          <h2 style={styles.title}>HISTORIAL</h2>
          <div style={{ width: '60px' }}></div>
        </div>

        {entries.length === 0 ? (
          <p style={styles.empty}>Todavía no hay movimientos. ¡Juega o recarga saldo!</p>
        ) : (
          <div style={styles.list}>
            {entries.map((e) => (
              <div key={e.id} style={styles.row}>
                <div>
                  <div style={styles.juego}>{e.juego}</div>
                  <div style={styles.detalle}>{e.detalle}</div>
                  <div style={styles.fecha}>
                    {new Date(e.fecha).toLocaleString('es-CL', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <div style={{ ...styles.monto, color: colorFor(e.tipo) }}>
                  {e.monto >= 0 ? '+' : ''}
                  {e.monto.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

function colorFor(tipo) {
  if (tipo === 'ganancia' || tipo === 'deposito') return '#4caf50';
  if (tipo === 'perdida') return '#f44336';
  return '#aaa';
}

const styles = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.92)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    backdropFilter: 'blur(8px)',
  },
  modal: {
    background: '#111',
    padding: '35px',
    borderRadius: '32px',
    border: '1px solid #333',
    width: '420px',
    maxWidth: '92vw',
    maxHeight: '80vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '20px',
    alignItems: 'center',
  },
  btnBack: {
    background: 'none',
    border: 'none',
    color: '#888',
    cursor: 'pointer',
    fontSize: '0.75rem',
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontWeight: 'bold',
    padding: '5px 0',
  },
  title: { color: 'gold', fontSize: '0.8rem', letterSpacing: '3px', margin: 0, fontWeight: 'bold' },
  empty: { color: '#666', textAlign: 'center', fontSize: '0.85rem', padding: '30px 10px' },
  list: { overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: '#1a1a1a',
    border: '1px solid #262626',
    borderRadius: '14px',
    padding: '12px 16px',
  },
  juego: { color: 'white', fontSize: '0.85rem', fontWeight: 'bold' },
  detalle: { color: '#888', fontSize: '0.75rem', marginTop: '2px' },
  fecha: { color: '#555', fontSize: '0.65rem', marginTop: '4px' },
  monto: { fontWeight: '900', fontSize: '0.95rem' },
  btnClear: {
    marginTop: '20px',
    background: 'none',
    border: '1px solid #333',
    color: '#888',
    padding: '10px',
    borderRadius: '12px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 'bold',
  },
};
