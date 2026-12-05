import { DocumentsPanel } from '../components/DocumentsPanel'
import { Card, PageHeader } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

export default function Documents() {
  const { profile } = useAuth()
  const role = profile!.role
  const staff = role === 'admin' || role === 'jefe_taller'
  return (
    <>
      <PageHeader
        title="Documentos"
        subtitle={
          staff ? 'Manuales generales y documentos de todas las órdenes.'
            : role === 'recepcionista' ? 'Documentos de las órdenes. Para adjuntar uno, entra a la orden correspondiente.'
              : 'Manuales y documentos de los trabajos que tienes asignados. Para adjuntar uno, abre el trabajo en Mis trabajos.'
        }
      />
      <Card>
        <DocumentsPanel scope="all" canUpload={staff} canDelete={staff} />
      </Card>
    </>
  )
}
