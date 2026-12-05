import { useState } from 'react'
import { usePWA } from '../hooks/usePWA'
import { Modal } from './ui'

/** Botón "Instalar aplicación": aparece solo si se puede instalar (o en iPhone/iPad con instrucciones). */
export function InstallButton({ variant = 'ghost' }: { variant?: 'ghost' | 'primary' }) {
  const { canInstall, showIosHelp, install } = usePWA()
  const [help, setHelp] = useState(false)
  if (!canInstall && !showIosHelp) return null
  const cls = variant === 'primary' ? 'btn btn-sm btn-block' : 'btn btn-sm btn-ghost'
  return (
    <>
      <button className={cls} onClick={() => (canInstall ? void install() : setHelp(true))}>
        Instalar aplicación
      </button>
      {help && (
        <Modal title="Instalar en iPhone o iPad" onClose={() => setHelp(false)}>
          <p className="pre">
            {'1. Abre esta página en Safari.\n2. Toca el botón Compartir (el cuadro con la flecha hacia arriba).\n3. Elige "Agregar a pantalla de inicio".\n4. Confirma con "Agregar".'}
          </p>
          <div className="modal-actions"><button className="btn btn-primary" onClick={() => setHelp(false)}>Entendido</button></div>
        </Modal>
      )}
    </>
  )
}

/** Avisos fijos: sin conexión y nueva versión disponible. */
export function PwaBanner() {
  const { online, updateReady, applyUpdate } = usePWA()
  if (online && !updateReady) return null
  return (
    <div className="pwa-bar" role="status">
      {!online && <div className="pwa-msg pwa-off">Sin conexión a internet. Los datos no se pueden consultar ni guardar hasta que vuelva.</div>}
      {updateReady && (
        <div className="pwa-msg pwa-update">
          <span>Hay una versión nueva de la aplicación.</span>
          <button className="btn btn-sm btn-primary" onClick={applyUpdate}>Actualizar ahora</button>
        </div>
      )}
    </div>
  )
}
