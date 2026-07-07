import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const AuthScreen = () => {
  const { login, register, loading } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (mode === 'login') {
        await login(username, password);
        toast.success(`¡Bienvenido, ${username}!`);
      } else {
        await register(username, password);
        toast.success('Cuenta creada. ¡Bienvenido!');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div style={styles.overlay}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <h1 style={styles.title}>
          <span style={{ color: 'gold' }}>ULAGOS</span>CASINO
        </h1>
        <p style={styles.subtitle}>
          {mode === 'login' ? 'Inicia sesión para jugar' : 'Crea tu cuenta para jugar'}
        </p>

        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Usuario"
          style={styles.input}
          autoComplete="username"
          required
        />
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          placeholder="Contraseña"
          style={styles.input}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
        />

        <button type="submit" disabled={loading} style={{ ...styles.btnMain, opacity: loading ? 0.6 : 1 }}>
          {loading ? 'Procesando...' : mode === 'login' ? 'INICIAR SESIÓN' : 'CREAR CUENTA'}
        </button>

        <button
          type="button"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          style={styles.btnSwitch}
        >
          {mode === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
        </button>
      </form>
    </div>
  );
};

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: '#0a0a0a',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 500,
  },
  card: {
    background: '#111',
    padding: '40px',
    borderRadius: '28px',
    border: '1px solid #222',
    width: '340px',
    maxWidth: '90vw',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
  },
  title: { textAlign: 'center', color: 'white', fontSize: '1.3rem', letterSpacing: '2px', margin: 0 },
  subtitle: { textAlign: 'center', color: '#888', fontSize: '0.8rem', margin: '0 0 10px 0' },
  input: {
    background: '#000',
    border: '1px solid #222',
    padding: '14px',
    borderRadius: '12px',
    color: 'white',
    fontSize: '0.95rem',
    outline: 'none',
  },
  btnMain: {
    background: 'gold',
    color: 'black',
    border: 'none',
    padding: '16px',
    borderRadius: '14px',
    fontWeight: '900',
    cursor: 'pointer',
    marginTop: '8px',
    fontSize: '0.95rem',
    letterSpacing: '1px',
  },
  btnSwitch: {
    background: 'none',
    border: 'none',
    color: '#888',
    cursor: 'pointer',
    fontSize: '0.75rem',
    marginTop: '4px',
  },
};
