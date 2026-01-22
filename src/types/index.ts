// Tipo para el archivo TXT (clc 82.txt)
export interface ClcRecord {
  cve_rechazo: string
  clave_rastreo: string
  ramo: string
  unidad: string
  folio_clc: string
  fecha_presenta: string
  fecha_pago: string
  arch_entrada: string
  rfc_curp: string
  nombre: string
  cta_bancaria: string
  importe: number
  numero_oprbanc: string
  desc_rechazo: string
}

// Tipo para el archivo Excel (ejercicio practico.xlsx)
export interface EjercicioPracticoRecord {
  numero_cuenta_receptor: string
  rfc_curp_receptor: string
  id: number
  territorio: string
}

export type FileType = 'clc' | 'ejercicio_practico'

export interface UploadProgress {
  total: number
  processed: number
  percentage: number
  status: 'idle' | 'processing' | 'completed' | 'error'
  message: string
}
