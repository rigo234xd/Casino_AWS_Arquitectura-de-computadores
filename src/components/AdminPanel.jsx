import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { IconBack } from './icons/UiIcons';

export const AdminPanel = ({ close }) => {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudieron cargar las estadísticas');
        if (!cancelled) setStats(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <button onClick={close} style={styles.btnBack}><IconBack size={15} /> VOLVER</button>
          <h2 style={styles.title}>PANEL DE ADMINISTRADOR</h2>
          <div style={{ width: '60px' }}></div>
        </div>

        {loading && <p style={styles.info}>Cargando estadísticas...</p>}
        {error && <p style={styles.errorMsg}>{error}</p>}

        {stats && (
          <>
            <div style={styles.cardsGrid}>
              <StatCard label="Usuarios registrados" value={stats.totalUsuarios} />
              <StatCard label="Saldo total en circulación" value={`$${stats.totalSaldoEnCirculacion.toLocaleString()}`} />
              <StatCard label="Total apostado" value={`$${stats.totalApostado.toLocaleString()}`} />
              <StatCard label="Total pagado en premios" value={`$${stats.totalGanado.toLocaleString()}`} />
              <StatCard label="Total depositado (cajero)" value={`$${stats.totalDepositado.toLocaleString()}`} />
              <StatCard
                label="Resultado de la casa"
                value={`${stats.gananciaCasa >= 0 ? '+' : ''}$${stats.gananciaCasa.toLocaleString()}`}
                positive={stats.gananciaCasa >= 0}
              />
            </div>

            <h3 style={styles.sectionTitle}>Por juego</h3>
            <div style={styles.list}>
              {Object.keys(stats.porJuego).length === 0 && (
                <p style={styles.info}>Todavía no hay jugadas registradas.</p>
              )}
              {Object.entries(stats.porJuego).map(([juego, data]) => (
                <div key={juego} style={styles.row}>
                  <div style={styles.juego}>{juego}</div>
                  <div style={styles.rowDetalle}>
                    {data.jugadas} jugadas · apostado ${data.apostado.toLocaleString()} · pagado ${data.ganado.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            <h3 style={styles.sectionTitle}>Usuarios</h3>
            <div style={styles.list}>
              {stats.usuarios.map((u) => (
                <div key={u.username} style={styles.row}>
                  <div style={styles.juego}>
                    {u.username} {u.isAdmin && <span style={styles.adminBadge}>ADMIN</span>}
                  </div>
                  <div style={styles.rowDetalle}>${u.saldo.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const StatCard = ({ label, value, positive }) => (
  <div style={styles.statCard}>
    <small style={styles.statLabel}>{label}</small>
    <div style={{ ...styles.statValue, color: positive === false ? '#e57373' : 'gold' }}>{value}</div>
  </div>
);

const styles = {
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.92)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' },
  modal: { background: '#111', padding: '35px', borderRadius: '32px', border: '1px solid #333', width: '560px', maxWidth: '92vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.5)' },
  header: { display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'center' },
  btnBack: { background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 'bold', padding: '5px 0' },
  title: { color: 'gold', fontSize: '0.8rem', letterSpacing: '2px', margin: 0, fontWeight: 'bold' },
  info: { color: '#888', textAlign: 'center', fontSize: '0.85rem', padding: '10px' },
  errorMsg: { color: '#e57373', textAlign: 'center', fontSize: '0.85rem', padding: '10px' },
  cardsGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '25px' },
  statCard: { background: '#1a1a1a', border: '1px solid #262626', borderRadius: '14px', padding: '14px' },
  statLabel: { fontSize: '0.6rem', color: '#777', fontWeight: 'bold', textTransform: 'uppercase' },
  statValue: { fontSize: '1.1rem', fontWeight: '900', marginTop: '4px' },
  sectionTitle: { color: '#aaa', fontSize: '0.75rem', letterSpacing: '2px', marginTop: '10px', marginBottom: '10px' },
  list: { display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '15px' },
  row: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1a1a1a', border: '1px solid #262626', borderRadius: '12px', padding: '10px 14px' },
  juego: { color: 'white', fontSize: '0.85rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' },
  rowDetalle: { color: '#999', fontSize: '0.75rem' },
  adminBadge: { background: 'gold', color: 'black', fontSize: '0.55rem', padding: '2px 6px', borderRadius: '20px', fontWeight: '900' },
};
