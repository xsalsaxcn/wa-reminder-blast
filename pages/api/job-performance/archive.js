// NOTIVA_JP_ARCHIVE_V1: isolated historical snapshot, never a send queue.
// The payload lives in a SERVER-ONLY environment variable, never in Git/public assets.
import { createHash } from 'crypto'
import { gunzipSync } from 'zlib'
import { requireRole } from '../../../lib/auth'

const EXPECTED_ARCHIVE_SHA256 = '7dad3f8908a78f66af7485db35c71a55b1f4224c4c4ccc58f012cb79a9e65871'
const MAX_PAGE_SIZE = 10

// NOTIVA_JP_METRICS_EVIDENCE_V1: optional, server-side historical CSV observations only.
// These are counts of rows observed in two exports; NOT full-job or Meta accepted totals.
const OBSERVATIONS_SHA256 = '5b910e6a19bf243466fc18d3fc408ac9d7fdbfeb748c1be393508470207a7693'
function loadObservedMetrics(archive) {
  const value = process.env.NOTIVA_JP_ARCHIVE_METRICS_B64_V1
  if (!value) return new Map()
  try {
    let encoded = value.trim()
    if ((encoded.startsWith('"') && encoded.endsWith('"')) ||
        (encoded.startsWith("'") && encoded.endsWith("'"))) encoded = encoded.slice(1, -1)
    encoded = encoded.replace(/\r\n|\r|\n/g, '').replace(/\s+/g, '')
    if (!encoded || encoded.length > 12000 || encoded.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('invalid-encoding')
    const rawBytes = Buffer.from(encoded, 'base64')
    if (rawBytes.toString('base64') !== encoded) throw new Error('invalid-base64')
    const raw = rawBytes.toString('utf8')
    if (createHash('sha256').update(raw).digest('hex') !== OBSERVATIONS_SHA256) {
      throw new Error('invalid-checksum')
    }
    const data = JSON.parse(raw)
    if (data.version !== 1 || !Array.isArray(data.records) || data.records.length !== 2) {
      throw new Error('invalid-record-count')
    }
    const archiveIds = new Set(archive.map((job) => job.id))
    const map = new Map()
    for (const record of data.records) {
      if (!record || !archiveIds.has(record.id) || map.has(record.id) ||
          record.coverage !== 'export_only_1000_cap_possible' ||
          !/^2026-10-(27|29)$/.test(record.observed_on)) throw new Error('invalid-job-link')
      for (const key of ['export_rows', 'item_sent', 'status_sent', 'delivered', 'read', 'has_reply']) {
        if (!Number.isSafeInteger(record[key]) || record[key] < 0 || record[key] > 1000) {
          throw new Error('invalid-metric')
        }
      }
      if (record.export_rows !== 1000 || record.item_sent !== 1000 ||
          record.status_sent + record.delivered + record.read !== record.export_rows ||
          record.has_reply > record.export_rows) throw new Error('invalid-coverage')
      map.set(record.id, record)
    }
    return map
  } catch (_) {
    // Fail closed for evidence only: keep the 79-job archive readable as before.
    console.error('Archived metrics evidence skipped: checksum/format validation failed')
    return new Map()
  }
}

function parseDay(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  return date.toLocaleDateString('sv-SE', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  })
}

// Reason-coded diagnostics contain no payload, token, contact or message data.
class ArchiveLoadError extends Error {
  constructor(code) {
    super(code)
    this.code = code
    this.name = 'ArchiveLoadError'
  }
}

function archivePayload() {
  const value = process.env.NOTIVA_JP_ARCHIVE_GZIP_B64
  if (!value) return null
  if (typeof value !== 'string') throw new ArchiveLoadError('ARCHIVE_VALUE_INVALID')

  // Vercel CLI input can retain surrounding whitespace/newlines or one quoted layer.
  // Normalize transport formatting only; the SHA256 still validates the exact JSON bytes.
  let encoded = value.trim()
  if ((encoded.startsWith('"') && encoded.endsWith('"')) ||
      (encoded.startsWith("'") && encoded.endsWith("'"))) {
    encoded = encoded.slice(1, -1)
  }
  encoded = encoded.replace(/\\r\\n|\\r|\\n/g, '').replace(/\s+/g, '')
  if (!encoded || encoded.length > 100000) throw new ArchiveLoadError('ARCHIVE_PAYLOAD_SIZE')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
    throw new ArchiveLoadError('ARCHIVE_BASE64_INVALID')
  }
  const compressed = Buffer.from(encoded, 'base64')
  if (!compressed.length || compressed.toString('base64') !== encoded) {
    throw new ArchiveLoadError('ARCHIVE_BASE64_INVALID')
  }
  return compressed
}

function loadSnapshot() {
  const compressed = archivePayload()
  if (!compressed) return null
  let raw
  try {
    raw = gunzipSync(compressed, { maxOutputLength: 250000 }).toString('utf8')
  } catch (_) {
    throw new ArchiveLoadError('ARCHIVE_GZIP_INVALID')
  }
  const hash = createHash('sha256').update(raw).digest('hex')
  if (hash !== EXPECTED_ARCHIVE_SHA256) throw new ArchiveLoadError('ARCHIVE_SHA_MISMATCH')
  let data
  try { data = JSON.parse(raw) } catch (_) { throw new ArchiveLoadError('ARCHIVE_JSON_INVALID') }
  if (!Array.isArray(data) || data.length !== 79) throw new ArchiveLoadError('ARCHIVE_COUNT_INVALID')
  const ids = new Set()
  for (const job of data) {
    if (!job || !/^[0-9a-f-]{36}$/i.test(job.id) || ids.has(job.id)) {
      throw new ArchiveLoadError('ARCHIVE_JOB_ID_INVALID')
    }
    ids.add(job.id)
  }
  return data
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  try {
    const user = await requireRole(req, res, ['master', 'admin', 'user', 'agent'])
    if (!user) return
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return res.status(405).json({ success: false, message: 'Method not allowed' })
    }
    const archive = loadSnapshot()
    if (!archive) {
      return res.status(503).json({ success: false, code: 'ARCHIVE_NOT_CONFIGURED', message: 'Arsip historis belum dikonfigurasi oleh admin Notiva.' })
    }
    const q = req.query || {}
    const start = /^\d{4}-\d{2}-\d{2}$/.test(String(q.start || '')) ? String(q.start) : ''
    const end = /^\d{4}-\d{2}-\d{2}$/.test(String(q.end || '')) ? String(q.end) : ''
    if (start && end && start > end) return res.status(400).json({ success: false, message: 'Tanggal Start lebih besar dari End.' })
    const status = String(q.status || '').toLowerCase()
    const type = String(q.type || '').toLowerCase()
    const search = String(q.search || '').trim().toLowerCase().slice(0, 100)
    const requestedPage = Number.parseInt(String(q.page || '1'), 10)
    const page = Number.isFinite(requestedPage) ? Math.min(10000, Math.max(1, requestedPage)) : 1
    const results = archive.filter((job) => {
      const day = parseDay(job.created_at)
      if (start && day < start) return false
      if (end && day > end) return false
      if (status && String(job.status).toLowerCase() !== status) return false
      if (type && String(job.type).toLowerCase() !== type) return false
      if (search && !`${job.name} ${job.id}`.toLowerCase().includes(search)) return false
      return true
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    const total = results.length
    const totalPages = Math.max(1, Math.ceil(total / MAX_PAGE_SIZE))
    const safePage = Math.min(page, totalPages)
    const slice = results.slice((safePage - 1) * MAX_PAGE_SIZE, safePage * MAX_PAGE_SIZE)
    const metrics = loadObservedMetrics(archive)
    return res.status(200).json({
      success: true,
      archive_snapshot: true,
      is_live_data: false,
      source: 'job_performance (2).csv; historical export',
      warning: 'Status dan angka adalah snapshot ekspor lama, bukan metrik live. Sebagian nilai nol mungkin tidak lengkap.',
      summary: { archive_records: archive.length, october_22_31: archive.filter((job) => { const d = parseDay(job.created_at); return d >= '2026-10-22' && d <= '2026-10-31' }).length, with_detail_export: archive.filter((job) => job.has_detail).length },
      items: slice.map((job) => ({ ...job, observed_metrics: metrics.get(job.id) || null })),
      pagination: { page: safePage, page_size: MAX_PAGE_SIZE, total_jobs: total, total_pages: totalPages, has_prev: safePage > 1, has_next: safePage < totalPages }
    })
  } catch (error) {
    if (res.headersSent) return
    const code = error instanceof ArchiveLoadError ? error.code : 'ARCHIVE_RUNTIME_ERROR'
    console.error('Archive history request failed (sanitized):', code)
    return res.status(500).json({
      success: false,
      code,
      message: 'Arsip tidak dapat dibaca (' + code + '). Minta admin memeriksa konfigurasi arsip.'
    })
  }
}
