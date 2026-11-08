import { differenceInCalendarDays, parseISO } from 'date-fns'
import { BabyIcon, PlusIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Consultation } from '@/types/clinical'
import { useOngoingPregnancy } from './api'
import { controlAlerts } from './control-schema'
import { ControlFormSheet } from './ControlFormSheet'

interface ConsultationControlCardProps {
  consulta: Consultation
  /** Médico y paciente activa: puede registrar el control olvidado. */
  canEdit: boolean
  list?: string
}

/**
 * Control prenatal de la consulta (detalle). Si no tiene y la paciente tiene un embarazo en curso
 * que ya había empezado en la fecha de la consulta, ofrece registrarlo.
 */
export function ConsultationControlCard({ consulta: c, canEdit, list }: ConsultationControlCardProps) {
  const control = c.control_prenatal
  const ongoing = useOngoingPregnancy(c.patient.id, !control && canEdit)
  const [open, setOpen] = useState(false)
  const embarazo = (
    <Button asChild variant="outline" size="sm">
      <Link to={`/patients/${c.patient.id}?tab=embarazos`} state={{ list }}>
        <BabyIcon />
        Ver embarazo
      </Link>
    </Button>
  )

  if (control) {
    const a = controlAlerts(control)
    const pa = control.presion_sistolica === null ? null : `${control.presion_sistolica}/${control.presion_diastolica} mmHg`
    const siNo = (b: boolean | null) => (b === null ? null : b ? 'Sí' : 'No')
    return (
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Control prenatal</CardTitle>
          <CardDescription>Semana {control.semanas_gestacion} de gestación</CardDescription>
          <CardAction>{embarazo}</CardAction>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 text-sm tabular-nums sm:grid-cols-4">
            <Dato label="Peso">{control.peso !== null && `${control.peso.toLocaleString('es-EC')} kg`}</Dato>
            <Dato label="PA" alerta={a.presion}>{pa}</Dato>
            <Dato label="Altura uterina">{control.altura_uterina !== null && `${control.altura_uterina.toLocaleString('es-EC')} cm`}</Dato>
            <Dato label="FCF" alerta={a.fcf}>{control.fcf !== null && `${control.fcf} lpm`}</Dato>
            <Dato label="Movimientos fetales">{siNo(control.movimientos_fetales)}</Dato>
            <Dato label="Edema" alerta={a.edema}>{siNo(control.edema)}</Dato>
            {control.observaciones && (
              <div className="col-span-2">
                <Dato label="Observaciones">{control.observaciones}</Dato>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>
    )
  }

  const p = ongoing.data
  // Fuera del embarazo (antes de la FUM o pasada la semana 45) el backend rechazaría el control.
  const semanas = p ? Math.floor(differenceInCalendarDays(parseISO(c.fecha), parseISO(p.fum)) / 7) : 0
  if (!canEdit || !p || c.fecha < p.fum || semanas > 45) return null

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Control prenatal</CardTitle>
        <CardDescription>Esta consulta no tiene control prenatal y la paciente tiene un embarazo en curso.</CardDescription>
        <CardAction>
          <Button size="sm" onClick={() => setOpen(true)}>
            <PlusIcon />
            Registrar control
          </Button>
        </CardAction>
      </CardHeader>
      <ControlFormSheet
        open={open}
        pregnancyId={p.id}
        consultation={{ id: c.id, fecha: c.fecha }}
        onClose={() => setOpen(false)}
      />
    </Card>
  )
}

function Dato({ label, alerta = false, children }: { label: string; alerta?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={alerta ? 'font-medium text-destructive' : 'font-medium'}>
        {children || <span className="font-normal text-muted-foreground">—</span>}
        {alerta && <span className="sr-only"> (revisar)</span>}
      </dd>
    </div>
  )
}
