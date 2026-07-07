import { useState } from 'react';
// Importación de Juegos
import { Blackjack } from './games/Blackjack/Blackjack';
import { Ruleta } from './games/Ruleta/Ruleta';
import { Slots } from './games/Slots/Slots'; // Nuevo juego agregado
import { Poker } from './games/Poker/Poker';
// Importación de Componentes
import { Cashier } from './components/Cashier';
import { HistoryPanel } from './components/HistoryPanel';
import { AuthScreen } from './components/AuthScreen';
import { AdminPanel } from './components/AdminPanel';
import { IconClock } from './components/icons/UiIcons';
import { useAuth } from './context/AuthContext';
import { useGame } from './context/GameContext';
import spadeIcon from './assets/icons/symbol-spade-outline.svg';
import sevenIcon from './assets/icons/symbol-seven.svg';
import rouletteIcon from './assets/icons/roulette-wheel.svg';
import heartIcon from './assets/icons/symbol-heart.svg';

function App() {
  const { user, logout } = useAuth();
  const { saldo } = useGame();
  const [view, setView] = useState('lobby');
  const [showCashier, setShowCashier] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  // Sin sesión iniciada: mostramos la pantalla de login/registro y nada más
  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div style={styles.appContainer}>
      {/* BARRA DE NAVEGACIÓN */}
      <nav style={styles.nav} className="nav-casino">
        <div onClick={() => setView('lobby')} style={styles.logo} className="logo-casino">
          <span style={{ color: 'gold' }}>ULAGOS</span>CASINO
        </div>

        <div style={styles.navActions}>
          <span style={styles.userBadge}>👤 {user.username}</span>

          {user.isAdmin && (
            <button
              onClick={() => setShowAdmin(true)}
              style={styles.btnAdmin}
              title="Panel de administrador"
            >
              Panel Admin
            </button>
          )}

          <button
            onClick={() => setShowHistory(true)}
            style={styles.btnHistory}
            title="Ver historial"
          >
            <IconClock size={13} style={{ marginRight: '6px', verticalAlign: '-2px' }} />
            Historial
          </button>

          <button onClick={logout} style={styles.btnLogout} title="Cerrar sesión">
            Salir
          </button>

          <div style={styles.balanceContainer}>
            <div style={styles.saldoInfo}>
              <small style={styles.labelSaldo}>BALANCE TOTAL</small>
              <span style={styles.monto} className="balance-monto">${saldo.toLocaleString()}</span>
            </div>
            <button
              onClick={() => setShowCashier(true)}
              style={styles.btnPlus}
              title="Recargar Dinero"
            > + </button>
          </div>
        </div>
      </nav>

      {/* COMPONENTE CAJERO (MODAL) */}
      {showCashier && <Cashier close={() => setShowCashier(false)} />}

      {/* PANEL DE HISTORIAL (MODAL) */}
      {showHistory && <HistoryPanel close={() => setShowHistory(false)} />}

      {/* PANEL DE ADMINISTRADOR (MODAL) */}
      {showAdmin && user.isAdmin && <AdminPanel close={() => setShowAdmin(false)} />}

      {/* CONTENIDO DINÁMICO */}
      <main style={styles.main} className="main-content">
        {view === 'lobby' && (
          <div style={styles.lobbyGrid} className="lobby-grid">
            <GameCard
              title="BLACKJACK"
              iconSrc={spadeIcon}
              desc="Mesa VIP de 21"
              onClick={() => setView('blackjack')}
            />
            <GameCard
              title="RULETA"
              iconSrc={rouletteIcon}
              desc="Royale Edition"
              onClick={() => setView('ruleta')}
            />
            <GameCard
              title="SLOTS"
              iconSrc={sevenIcon}
              desc="Golden Jackpot"
              onClick={() => setView('slots')}
            />
            <GameCard
              title="POKER"
              iconSrc={heartIcon}
              desc="Texas Hold'em con amigos"
              onClick={() => setView('poker')}
            />
          </div>
        )}

        {view === 'blackjack' && <Blackjack volver={() => setView('lobby')} />}

        {view === 'ruleta' && <Ruleta volver={() => setView('lobby')} />}

        {view === 'slots' && <Slots volver={() => setView('lobby')} />}

        {view === 'poker' && <Poker volver={() => setView('lobby')} />}
      </main>
    </div>
  );
}

// Componente Interno para las Tarjetas del Menú
const GameCard = ({ title, icon, iconSrc, desc, onClick }) => (
  <div onClick={onClick} style={styles.card} className="lobby-card">
    <div style={styles.cardIcon}>
      {iconSrc ? <img src={iconSrc} alt={title} style={styles.cardIconImg} /> : icon}
    </div>
    <h3 style={styles.cardTitle}>{title}</h3>
    <p style={styles.cardDesc}>{desc}</p>
    <div style={styles.cardButton}>ENTRAR</div>
  </div>
);

// ESTILOS PROFESIONALES
const styles = {
  appContainer: {
    background: '#0a0a0a',
    minHeight: '100vh',
    color: 'white',
    fontFamily: "'Segoe UI', Roboto, sans-serif",
  },
  nav: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '15px 40px',
    background: '#111',
    borderBottom: '1px solid #222',
    position: 'sticky',
    top: 0,
    zIndex: 100
  },
  logo: {
    fontSize: '1.4rem',
    fontWeight: '800',
    letterSpacing: '2px',
    cursor: 'pointer',
    userSelect: 'none'
  },
  navActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  userBadge: {
    color: '#ccc',
    fontSize: '0.75rem',
    fontWeight: 'bold',
  },
  btnAdmin: {
    background: 'rgba(255,215,0,0.1)',
    border: '1px solid gold',
    color: 'gold',
    padding: '8px 14px',
    borderRadius: '50px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 'bold',
  },
  btnLogout: {
    background: 'none',
    border: '1px solid #333',
    color: '#e57373',
    padding: '8px 14px',
    borderRadius: '50px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 'bold',
  },
  btnHistory: {
    background: 'none',
    border: '1px solid #333',
    color: '#aaa',
    padding: '8px 14px',
    borderRadius: '50px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
  },
  balanceContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
    background: '#1a1a1a',
    padding: '6px 6px 6px 18px',
    borderRadius: '50px',
    border: '1px solid #333'
  },
  saldoInfo: { display: 'flex', flexDirection: 'column' },
  labelSaldo: { fontSize: '0.6rem', color: '#666', fontWeight: 'bold' },
  monto: { color: 'gold', fontWeight: 'bold', fontSize: '1.1rem' },
  btnPlus: {
    background: 'gold',
    border: 'none',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    fontWeight: '900',
    cursor: 'pointer',
    fontSize: '1.2rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: '0.2s'
  },
  main: {
    padding: '40px 20px',
    display: 'flex',
    justifyContent: 'center'
  },
  lobbyGrid: {
    display: 'flex',
    justifyContent: 'center',
    gap: '30px',
    flexWrap: 'wrap',
    maxWidth: '1200px'
  },
  card: {
    width: '260px',
    background: 'linear-gradient(145deg, #161616, #0d0d0d)',
    borderRadius: '28px',
    padding: '35px 20px',
    textAlign: 'center',
    border: '1px solid #222',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    boxShadow: '0 10px 20px rgba(0,0,0,0.5)'
  },
  cardIcon: { fontSize: '4rem', marginBottom: '20px', display: 'flex', justifyContent: 'center', alignItems: 'center', height: '70px' },
  cardIconImg: { width: '58px', height: '58px', objectFit: 'contain', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.5))' },
  cardTitle: { fontSize: '1.2rem', margin: '0 0 10px 0', letterSpacing: '1px', color: 'white' },
  cardDesc: { color: '#555', fontSize: '0.8rem', marginBottom: '25px', minHeight: '40px' },
  cardButton: {
    display: 'inline-block',
    padding: '8px 25px',
    borderRadius: '20px',
    border: '1px solid gold',
    color: 'gold',
    fontSize: '0.75rem',
    fontWeight: 'bold',
    letterSpacing: '1px'
  }
};

export default App;
