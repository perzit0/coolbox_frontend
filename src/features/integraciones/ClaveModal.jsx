import { useFeedback } from '../../components/Feedback'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'

/** Nuestra clave para la empresa: se muestra una sola vez (solo guardamos su huella). */
export default function ClaveModal({ empresa, clave, url, onClose }) {
  const fb = useFeedback()
  const copiar = (t) => navigator.clipboard?.writeText(t).then(() => fb.ok('Copiado.')).catch(() => {})
  return (
    <Modal titulo={`Clave de ${empresa} para nuestra API`} onClose={onClose}
      subtitulo="Cópiala y entrégala a la empresa por un canal privado. No se volverá a mostrar."
      footer={<button type="button" className="btn btn-primary" onClick={onClose}>Ya la copié</button>}>
      <div className="clave-unica">
        <code>{clave}</code>
        <button type="button" className="btn btn-ghost btn-icon" title="Copiar clave" onClick={() => copiar(clave)}><Icon name="copy" size={16} /></button>
      </div>
      <p className="small" style={{ marginTop: 12 }}>Con esta clave en la cabecera <code>X-API-Key</code>, {empresa} lee nuestros clientes en:</p>
      <div className="clave-unica">
        <code>{url}</code>
        <button type="button" className="btn btn-ghost btn-icon" title="Copiar URL" onClick={() => copiar(url)}><Icon name="copy" size={16} /></button>
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>Si se pierde, genera otra desde el panel de la empresa: la anterior deja de funcionar al instante.</p>
    </Modal>
  )
}
