import { expect, test } from 'bun:test'
import type { PrenatalControl } from '@/types/pregnancy'
import { bpDomain, bpSeries } from './bp-series'

const control = (id: number, fecha: string, sis: number | null, dia: number | null) =>
  ({ id, fecha, presion_sistolica: sis, presion_diastolica: dia }) as PrenatalControl

test('bpSeries ordena por fecha y omite los controles sin PA', () => {
  const { data, indexById } = bpSeries([
    control(3, '2026-10-01', 130, 85),
    control(1, '2026-08-01', 110, 70),
    control(2, '2026-09-01', null, null),
  ])
  expect(data).toEqual([
    { fecha: '2026-08-01', sistolica: 110, diastolica: 70 },
    { fecha: '2026-10-01', sistolica: 130, diastolica: 85 },
  ])
  expect(indexById.get(1)).toBe(0)
  expect(indexById.get(3)).toBe(1)
  expect(indexById.get(2)).toBeUndefined()
})

test('bpDomain incluye 90 y 140 aunque los valores sean normales', () => {
  expect(bpDomain([{ fecha: '2026-08-01', sistolica: 110, diastolica: 70 }])).toEqual([60, 150])
  expect(bpDomain([{ fecha: '2026-08-01', sistolica: 160, diastolica: 100 }])).toEqual([80, 170])
})
