import { supabase } from '../lib/supabase'
import type { ClcRecord, EjercicioPracticoRecord, UploadProgress } from '../types'

const BATCH_SIZE = 1000 // Supabase recomienda lotes de 1000 registros máximo

type ProgressCallback = (progress: UploadProgress) => void

export async function uploadClcRecords(
  records: ClcRecord[],
  onProgress: ProgressCallback
): Promise<void> {
  const total = records.length
  let processed = 0

  onProgress({
    total,
    processed: 0,
    percentage: 0,
    status: 'processing',
    message: 'Iniciando carga de registros CLC...'
  })

  // Procesar en lotes
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE)

    const { error } = await supabase
      .from('clc_registros')
      .insert(batch)

    if (error) {
      onProgress({
        total,
        processed,
        percentage: Math.round((processed / total) * 100),
        status: 'error',
        message: `Error en lote ${Math.floor(i / BATCH_SIZE) + 1}: ${error.message}`
      })
      throw error
    }

    processed += batch.length
    onProgress({
      total,
      processed,
      percentage: Math.round((processed / total) * 100),
      status: 'processing',
      message: `Procesados ${processed.toLocaleString()} de ${total.toLocaleString()} registros...`
    })
  }

  onProgress({
    total,
    processed,
    percentage: 100,
    status: 'completed',
    message: `Carga completada: ${total.toLocaleString()} registros insertados`
  })
}

export async function uploadEjercicioPracticoRecords(
  records: EjercicioPracticoRecord[],
  onProgress: ProgressCallback
): Promise<void> {
  const total = records.length
  let processed = 0

  onProgress({
    total,
    processed: 0,
    percentage: 0,
    status: 'processing',
    message: 'Iniciando carga de registros Ejercicio Práctico...'
  })

  // Procesar en lotes
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE)

    const { error } = await supabase
      .from('ejercicio_practico')
      .insert(batch)

    if (error) {
      onProgress({
        total,
        processed,
        percentage: Math.round((processed / total) * 100),
        status: 'error',
        message: `Error en lote ${Math.floor(i / BATCH_SIZE) + 1}: ${error.message}`
      })
      throw error
    }

    processed += batch.length
    onProgress({
      total,
      processed,
      percentage: Math.round((processed / total) * 100),
      status: 'processing',
      message: `Procesados ${processed.toLocaleString()} de ${total.toLocaleString()} registros...`
    })
  }

  onProgress({
    total,
    processed,
    percentage: 100,
    status: 'completed',
    message: `Carga completada: ${total.toLocaleString()} registros insertados`
  })
}
