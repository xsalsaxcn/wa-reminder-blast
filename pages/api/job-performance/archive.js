// NOTIVA_JP_ARCHIVE_V1: isolated historical snapshot, never a send queue.
// The payload lives in a SERVER-ONLY environment variable, never in Git/public assets.
import { createHash } from 'crypto'
import { gunzipSync } from 'zlib'
import { requireRole } from '../../../lib/auth'

const EXPECTED_ARCHIVE_SHA256 = '7dad3f8908a78f66af7485db35c71a55b1f4224c4c4ccc58f012cb79a9e65871'
const MAX_PAGE_SIZE = 10

function parseDay(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  return date.toLocaleDateString('sv-SE', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  })
}

function loadSnapshot() {
  const encoded = process.env.NOTIVA_JP_ARCHIVE_GZIP_B64 || ''
  if (!encoded) return null
  // Hard cap prevents accidental oversized env data from consuming excessive memory.
  if (encoded.length > 100000) throw new Error('Archive payload too large')
  const raw = gunzipSync(Buffer.from(encoded, 'base64'), { maxOutputLength: 250000 }).toString('utf8')
  const hash = createHash('sha256').update(raw).digest('hex')
  if (hash !== EXPECTED_ARCHIVE_SHA256) throw new Error('Archive checksum mismatch')
  const data = JSON.parse(raw)
  if (!Array.isArray(data) || data.length !== 79) throw new Error('Unexpected archive record count')
  const ids = new Set()
  for (const job of data) {
    if (!job || !/^[0-9a-f-]{36}$/i.test(job.id) || ids.has(job.id)) throw new Error('Invalid/duplicate archive ID')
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
    return res.status(200).json({
      success: true,
      archive_snapshot: true,
      is_live_data: false,
      source: 'job_performance (2).csv; historical export',
      warning: 'Status dan angka adalah snapshot ekspor lama, bukan metrik live. Sebagian nilai nol mungkin tidak lengkap.',
      summary: { archive_records: archive.length, october_22_31: archive.filter((job) => { const d = parseDay(job.created_at); return d >= '2026-10-22' && d <= '2026-10-31' }).length, with_detail_export: archive.filter((job) => job.has_detail).length },
      items: slice,
      pagination: { page: safePage, page_size: MAX_PAGE_SIZE, total_jobs: total, total_pages: totalPages, has_prev: safePage > 1, has_next: safePage < totalPages }
    })
  } catch (error) {
    if (res.headersSent) return
    console.error('Archive history request failed (sanitized):', error && error.name)
    return res.status(500).json({ success: false, message: 'Arsip tidak dapat dibaca. Minta admin memeriksa konfigurasi dan checksum.' })
  }
}
