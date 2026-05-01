// type: 'error' | 'success' | 'info'
export default function Alert({ message, type = 'error', onClose }) {
  if (!message) return null;
  return (
    <div className={`alert alert-${type}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <span>{message}</span>
      {onClose && (
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', lineHeight: 1, marginLeft: '0.5rem' }}
        >
          ×
        </button>
      )}
    </div>
  );
}
