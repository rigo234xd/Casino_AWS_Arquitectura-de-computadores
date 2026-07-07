import { useState } from 'react';
import { checkLuhn } from '../utils/luhn';
import { useToast } from '../context/ToastContext';
import { useGame } from '../context/GameContext';
import { IconBack, IconLock } from './icons/UiIcons';

export const Cashier = ({ close }) => {
  const toast = useToast();
  const { registrarMovimiento } = useGame();
  const [montoElegido, setMontoElegido] = useState(1000);
  const [procesando, setProcesando] = useState(false);
  const [formData, setFormData] = useState({
    numero: "", nombre: "", fecha: "", cvv: "", correo: ""
  });
  const [savedCard] = useState(() => localStorage.getItem('user-card-num') || "");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const procesarDeposito = () => {
    const numValidar = savedCard || formData.numero;

    if (!formData.correo.includes('@')) return toast.error('Por favor, ingrese un correo válido.');
    if (!checkLuhn(numValidar)) return toast.error('Tarjeta inválida. Verifique los números.');

    setProcesando(true);

    setTimeout(async () => {
      try {
        await registrarMovimiento('Cajero', 'deposito', montoElegido, 'Recarga de saldo (simulada)');
      } catch (err) {
        setProcesando(false);
        return toast.error(err.message || 'No se pudo procesar el depósito');
      }

      if (formData.numero && !savedCard) {
        localStorage.setItem('user-card-num', formData.numero);
        localStorage.setItem('user-card-name', formData.nombre);
      }

      setProcesando(false);
      toast.success(`Depósito exitoso: $${montoElegido.toLocaleString()} añadidos a tu balance.`);
      close();
    }, 2000);
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        {/* CABECERA CON BOTÓN DE REGRESAR */}
        <div style={styles.header}>
          <button onClick={close} style={styles.btnBack}>
            <IconBack size={15} /> VOLVER
          </button>
          <h2 style={styles.title}>BANCA SEGURA</h2>
          <div style={{ width: '60px' }}></div> {/* Espaciador para centrar el título */}
        </div>

        {/* VISUALIZADOR DE TARJETA VIP */}
        <div style={styles.visualCard}>
          <div style={styles.chip}></div>
          <div style={styles.cardNumberDisplay}>
            {savedCard 
              ? `•••• •••• •••• ${savedCard.slice(-4)}` 
              : (formData.numero.replace(/\s?/g, '').replace(/(\d{4})/g, '$1 ').trim() || "0000 0000 0000 0000")}
          </div>
          <div style={styles.cardBottom}>
            <div>
              <small style={styles.smallLabel}>TITULAR</small>
              <div style={styles.cardText}>
                {formData.nombre.toUpperCase() || (localStorage.getItem('user-card-name') || "NOMBRE APELLIDO")}
              </div>
            </div>
            <div>
              <small style={styles.smallLabel}>VENCE</small>
              <div style={styles.cardText}>{formData.fecha || "MM/AA"}</div>
            </div>
          </div>
        </div>

        {/* SELECTOR DE MONTO */}
        <div style={styles.amountSection}>
          <label style={styles.labelMonto}>MONTO A RECARGAR</label>
          <div style={styles.amountGrid}>
            {[500, 1000, 5000, 10000].map(m => (
              <button 
                key={m} 
                onClick={() => setMontoElegido(m)}
                style={{
                  ...styles.amountBtn, 
                  borderColor: montoElegido === m ? 'gold' : '#333',
                  background: montoElegido === m ? 'rgba(255,204,0,0.1)' : '#000',
                  color: montoElegido === m ? 'gold' : '#888'
                }}
              >
                ${m.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        {/* FORMULARIO DE PAGO */}
        <div style={styles.form}>
          <input 
            name="correo" 
            type="email"
            placeholder="Correo Electrónico" 
            onChange={handleChange} 
            style={styles.input} 
          />
          
          {!savedCard && (
            <>
              <input 
                name="numero" 
                maxLength="16" 
                placeholder="Número de Tarjeta" 
                onChange={handleChange} 
                style={styles.input} 
              />
              <input 
                name="nombre" 
                placeholder="Titular de la tarjeta" 
                onChange={handleChange} 
                style={styles.input} 
              />
              <div style={styles.row}>
                <input 
                  name="fecha" 
                  placeholder="MM/AA" 
                  maxLength="5" 
                  onChange={handleChange} 
                  style={{...styles.input, width:'48%'}} 
                />
                <input 
                  name="cvv" 
                  placeholder="CVV" 
                  maxLength="3" 
                  type="password"
                  onChange={handleChange} 
                  style={{...styles.input, width:'48%'}} 
                />
              </div>
            </>
          )}

          <button 
            onClick={procesarDeposito} 
            disabled={procesando}
            style={{...styles.btnMain, opacity: procesando ? 0.6 : 1}}
          >
            {procesando ? "PROCESANDO..." : `CONFIRMAR PAGO $${montoElegido.toLocaleString()}`}
          </button>
        </div>
        
        <p style={styles.secureFooter}>
          <IconLock size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
          Encriptación AES-256 bits activa
        </p>
      </div>
    </div>
  );
};

const styles = {
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.92)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' },
  modal: { background: '#111', padding: '35px', borderRadius: '32px', border: '1px solid #333', width: '400px', boxShadow: '0 25px 50px rgba(0,0,0,0.5)' },
  header: { display: 'flex', justifyContent: 'space-between', marginBottom: '25px', alignItems: 'center' },
  btnBack: { background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 'bold', padding: '5px 0' },
  title: { color: 'gold', fontSize: '0.8rem', letterSpacing: '3px', margin: 0, fontWeight: 'bold' },
  visualCard: {
    background: 'linear-gradient(135deg, #1a1a1a 0%, #2c2c2c 100%)',
    height: '170px', borderRadius: '20px', padding: '25px', marginBottom: '30px',
    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', border: '1px solid #444',
  },
  chip: { width: '40px', height: '30px', background: 'linear-gradient(135deg, #d4af37, #f1d592)', borderRadius: '6px' },
  cardNumberDisplay: { fontSize: '1.3rem', letterSpacing: '4px', color: 'white', fontFamily: 'monospace', margin: '15px 0' },
  cardBottom: { display: 'flex', justifyContent: 'space-between' },
  smallLabel: { fontSize: '0.55rem', color: '#666', letterSpacing: '1px' },
  cardText: { fontSize: '0.85rem', fontWeight: 'bold', color: '#eee' },
  amountSection: { marginBottom: '25px' },
  labelMonto: { fontSize: '0.7rem', color: '#aaa', display: 'block', marginBottom: '12px', textAlign: 'center', fontWeight: 'bold' },
  amountGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' },
  amountBtn: { border: '1px solid #333', padding: '12px 0', borderRadius: '12px', fontSize: '0.8rem', cursor: 'pointer', transition: '0.3s', fontWeight: 'bold' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { background: '#000', border: '1px solid #222', padding: '14px', borderRadius: '12px', color: 'white', fontSize: '0.95rem', outline: 'none' },
  row: { display: 'flex', justifyContent: 'space-between' },
  btnMain: { background: 'gold', color: 'black', border: 'none', padding: '18px', borderRadius: '14px', fontWeight: '900', cursor: 'pointer', marginTop: '15px', fontSize: '1rem', letterSpacing: '1px' },
  secureFooter: { fontSize: '0.6rem', color: '#444', textAlign: 'center', marginTop: '20px', textTransform: 'uppercase' }
};