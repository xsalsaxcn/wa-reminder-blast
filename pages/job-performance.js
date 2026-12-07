import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Sidebar from '../components/Sidebar'

function cleanText(value) {
  return String(value || '').trim()
}

function toNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return number
}

function formatDate(value) {
  if (!value) return '-'

  try {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return String(value)

    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch (err) {
    return String(value)
  }
}

function formatRupiah(value) {
  return 'Rp ' + toNumber(value).toLocaleString('id-ID')
}

function getFirst(row, keys, fallback) {
  for (const key of keys) {
    if (row && row[key] !== undefined && row[key] !== null && row[key] !== '') {
      return row[key]
    }
  }

  return fallback
}

function normalizeRow(row) {
  const target = toNumber(getFirst(row, ['target', 'total', 'total_items', 'total_contacts'], 0))
  const sent = toNumber(getFirst(row, ['accepted', 'accepted_count', 'sent', 'sent_items', 'sent_count'], 0))
  const delivered = toNumber(getFirst(row, ['delivered', 'delivered_count'], 0))
  const read = toNumber(getFirst(row, ['read', 'read_count'], 0))
  const failed = toNumber(getFirst(row, ['failed', 'failed_items', 'failed_count'], 0))
  const pendingCount = toNumber(getFirst(row, ['pending_count', 'pending'], 0))
  const processingCount = toNumber(getFirst(row, ['processing_count', 'processing_items'], 0))
  const replies = toNumber(getFirst(row, ['replies', 'reply_count', 'total_replies'], 0))

  const interested = toNumber(
    getFirst(row, ['interested', 'interested_count', 'positive', 'positive_count'], 0)
  )

  const followUp = toNumber(
    getFirst(row, ['follow_up', 'followup', 'follow_up_count'], 0)
  )

  const notInterested = toNumber(
    getFirst(row, ['not_interested', 'notInterested', 'not_interested_count', 'negative', 'negative_count'], 0)
  )

  const optOut = toNumber(
    getFirst(row, ['opt_out', 'optout', 'opt_out_count'], 0)
  )

  const hotLead = toNumber(
    getFirst(row, ['hot_lead', 'hotLead', 'hot_lead_count'], 0)
  )

  const noResponse = toNumber(
    getFirst(row, ['no_response', 'no_response_count', 'noResponse'], Math.max(0, sent - replies))
  )

  const needResponse = toNumber(
    getFirst(row, ['need_response', 'need_response_count', 'needResponse'], 0)
  )

  const avgResponseSeconds = toNumber(
    getFirst(row, ['avg_response_seconds', 'avgResponseSeconds'], 0)
  )

  const avgResponseTime = getFirst(
    row,
    ['avg_response_time', 'avgResponseTime'],
    avgResponseSeconds ? `${avgResponseSeconds} detik` : '-'
  )

  const fastestResponseTime = getFirst(row, ['fastest_response_time', 'fastestResponseTime'], '-')
  const slowestResponseTime = getFirst(row, ['slowest_response_time', 'slowestResponseTime'], '-')

  const score = toNumber(getFirst(row, ['score', 'lead_score'], 0))
  const cost = toNumber(getFirst(row, ['cost', 'estimated_cost', 'est_cost'], 0))
  const replyRate = toNumber(
    getFirst(row, ['reply_rate', 'replyRate'], sent > 0 ? Math.round((replies / sent) * 100) : 0)
  )
  const interestRate = toNumber(
    getFirst(row, ['interest_rate', 'interestRate', 'rate'], sent > 0 ? Math.round((interested / sent) * 100) : 0)
  )

  return {
    raw: row,
    id: getFirst(row, ['job_id', 'id', 'jobId'], ''),
    jobName: getFirst(row, ['job_name', 'name', 'title', 'database_name', 'campaign_name'], 'Campaign'),
    databaseName: getFirst(row, ['database_name', 'databaseName'], ''),
    type: getFirst(row, ['type', 'job_type'], '-'),
    sendMode: getFirst(row, ['send_mode', 'mode'], ''),
    status: getFirst(row, ['status', 'job_status'], '-'),
    createdAt: getFirst(row, ['created_at', 'createdAt', 'started_at'], ''),
    updatedAt: getFirst(row, ['updated_at', 'updatedAt'], ''),
    backgroundEnabled: Boolean(
      getFirst(row, ['background_enabled', 'backgroundEnabled'], false)
    ),
    backgroundActive: Boolean(
      getFirst(row, ['background_active', 'backgroundActive'], false)
    ),
    backgroundStale: Boolean(
      getFirst(row, ['background_stale', 'backgroundStale'], false)
    ),
    backgroundLastError: getFirst(
      row,
      ['background_last_error', 'backgroundLastError'],
      ''
    ),
    backgroundHeartbeatAt: getFirst(
      row,
      ['background_heartbeat_at', 'backgroundHeartbeatAt'],
      ''
    ),
    backgroundHeartbeatAgeSeconds: toNumber(
      getFirst(
        row,
        ['background_heartbeat_age_seconds', 'backgroundHeartbeatAgeSeconds'],
        0
      )
    ),
    target,
    sent,
    accepted: sent,
    delivered,
    read,
    failed,
    pendingCount,
    processingCount,
    replies,
    noResponse,
    needResponse,
    interested,
    followUp,
    notInterested,
    optOut,
    hotLead,
    score,
    cost,
    replyRate,
    interestRate,
    rate: interestRate,
    avgResponseSeconds,
    avgResponseTime,
    fastestResponseTime,
    slowestResponseTime
  }
}

function statusClass(status) {
  const text = cleanText(status).toLowerCase()

  if (text.includes('done') || text.includes('complete') || text.includes('sent')) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  }

  if (text.includes('fail') || text.includes('error')) {
    return 'bg-red-50 text-red-700 ring-red-200'
  }

  if (text.includes('process') || text.includes('running')) {
    return 'bg-blue-50 text-blue-700 ring-blue-200'
  }

  return 'bg-slate-50 text-slate-700 ring-slate-200'
}

function typeClass(type) {
  const text = cleanText(type).toLowerCase()

  if (text.includes('reminder')) {
    return 'bg-violet-50 text-violet-700 ring-violet-200'
  }

  if (text.includes('blast')) {
    return 'bg-cyan-50 text-cyan-700 ring-cyan-200'
  }

  return 'bg-slate-50 text-slate-700 ring-slate-200'
}

function bucketLabel(bucket) {
  const map = {
    target: 'Target',
    sent: 'Accepted',
    accepted: 'Accepted',
    delivered: 'Delivered',
    read: 'Read',
    failed: 'Failed',
    replies: 'Replies',
    no_response: 'No Response',
    need_response: 'Need Response',
    interested: 'Interested',
    follow_up: 'Follow-up',
    not_interested: 'Not Interested',
    opt_out: 'Opt-out',
    hot_lead: 'Hot Lead',
    score: 'Score Detail',
    none: 'No Reply',
    neutral: 'Neutral'
  }

  return map[bucket] || bucket
}

function MetricCard({ label, value, hint }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
      {hint ? (
        <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
      ) : null}
    </div>
  )
}

function MiniStat({ label, value, className, onClick }) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="rounded-2xl bg-slate-50 p-3 text-left transition hover:-translate-y-0.5 hover:bg-blue-50 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
        title={`Klik untuk lihat detail ${label}`}
      >
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <p className={'mt-1 text-lg font-black ' + (className || 'text-slate-900')}>
          {value}
        </p>
        <p className="mt-1 text-[10px] font-semibold text-blue-500">
          Klik detail
        </p>
      </button>
    )
  }

  return (
    <div className="rounded-2xl bg-slate-50 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className={'mt-1 text-lg font-black ' + (className || 'text-slate-900')}>
        {value}
      </p>
    </div>
  )
}


function explainFailedDeliveryReason(rawReason) {
  const raw = String(rawReason || '').trim()
  const value = raw.toLowerCase()

  if (!raw) {
    return {
      diagnosis: 'Alasan gagal belum tersedia',
      explanation:
        'Meta belum memberikan detail error yang cukup untuk menentukan penyebab pastinya.',
      action:
        'Jangan retry otomatis. Cek kembali status callback dan validitas nomor sebelum mencoba ulang.',
      raw: '-'
    }
  }

  if (value.includes('healthy ecosystem engagement')) {
    return {
      diagnosis: 'Dibatasi Meta karena engagement / quality',
      explanation:
        'Nomor belum tentu salah. Meta memilih tidak meneruskan pesan untuk menjaga kualitas engagement ekosistem WhatsApp.',
      action:
        'Jangan retry otomatis. Pastikan customer memang opt-in, isi pesan relevan, dan kategori template sesuai.',
      raw
    }
  }

  if (
    value.includes('not a valid whatsapp') ||
    value.includes('invalid whatsapp') ||
    value.includes('recipient is not valid') ||
    value.includes('invalid recipient') ||
    value.includes('not registered on whatsapp') ||
    value.includes('not registered with whatsapp') ||
    value.includes('phone number is invalid')
  ) {
    return {
      diagnosis: 'Nomor tidak valid / tidak terdaftar WhatsApp',
      explanation:
        'Error Meta secara eksplisit menunjukkan nomor penerima tidak valid atau tidak terdaftar sebagai akun WhatsApp.',
      action:
        'Cek kode negara, jumlah digit, salah ketik, dan pastikan nomor masih aktif di WhatsApp sebelum retry.',
      raw
    }
  }

  if (value.includes('message undeliverable')) {
    return {
      diagnosis: 'Pesan tidak dapat dikirim ke nomor ini',
      explanation:
        'Meta tidak memberi penyebab tunggal. Bisa terkait kondisi nomor, akun WhatsApp, perangkat penerima, atau kondisi delivery lain. Ini belum cukup untuk menyimpulkan nomor pasti tidak valid.',
      action:
        'Validasi nomor dan status WhatsApp customer. Jangan retry berulang tanpa verifikasi karena bisa tetap gagal atau menjadi spam.',
      raw
    }
  }

  if (
    value.includes('payment') ||
    value.includes('business eligibility') ||
    value.includes('billing')
  ) {
    return {
      diagnosis: 'Masalah billing / eligibility akun WhatsApp Business',
      explanation:
        'Pengiriman ditolak karena konfigurasi pembayaran atau kelayakan akun bisnis, bukan karena nomor customer.',
      action:
        'Cek WhatsApp Manager / Meta Business untuk payment method, billing, dan status eligibility akun.',
      raw
    }
  }

  if (
    value.includes('template') &&
    (
      value.includes('paused') ||
      value.includes('disabled') ||
      value.includes('not found') ||
      value.includes('does not exist')
    )
  ) {
    return {
      diagnosis: 'Template WhatsApp bermasalah',
      explanation:
        'Meta menolak karena template tidak tersedia, dinonaktifkan, dijeda, atau tidak cocok dengan template yang dipanggil.',
      action:
        'Cek status APPROVED template di Meta, nama template, bahasa, dan sinkronisasi template di Notiva.',
      raw
    }
  }

  if (
    value.includes('parameter') ||
    value.includes('number of parameters') ||
    value.includes('parameter format')
  ) {
    return {
      diagnosis: 'Parameter template tidak sesuai',
      explanation:
        'Jumlah atau format variable yang dikirim Notiva tidak sesuai struktur template yang disetujui Meta.',
      action:
        'Cocokkan variable body/header/button dengan template Meta sebelum mengirim ulang.',
      raw
    }
  }

  if (
    value.includes('rate limit') ||
    value.includes('too many') ||
    value.includes('throttl')
  ) {
    return {
      diagnosis: 'Terkena rate limit / pembatasan sementara Meta',
      explanation:
        'Meta sementara membatasi volume request. Nomor penerima belum tentu bermasalah.',
      action:
        'Tunggu dan retry terkontrol setelah jeda. Jangan kirim ulang massal sekaligus.',
      raw
    }
  }

  if (
    value.includes('re-engagement') ||
    value.includes('reengagement')
  ) {
    return {
      diagnosis: 'Dibatasi aturan re-engagement WhatsApp',
      explanation:
        'Meta tidak mengizinkan pesan tersebut pada kondisi engagement/customer session saat ini.',
      action:
        'Gunakan template yang sesuai kebijakan dan pastikan consent/opt-in customer tersedia.',
      raw
    }
  }

  return {
    diagnosis: 'Gagal dikirim oleh Meta',
    explanation:
      'Meta memberikan error, tetapi error tersebut belum dapat dipetakan ke kategori yang lebih spesifik oleh Notiva.',
    action:
      'Gunakan pesan raw Meta di bawah sebagai acuan. Jangan retry otomatis jika penyebab belum jelas.',
    raw
  }
}

function DetailPanel({ detail, loading, error, onClose }) {
  if (!detail) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/40 p-3 backdrop-blur-sm md:items-center md:justify-center">
      <div className="max-h-[88vh] w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-blue-600">
              {bucketLabel(detail.bucket)}
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-900">
              {detail.jobName}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Job ID: {detail.jobId}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200"
          >
            Tutup
          </button>
        </div>

        <div className="max-h-[70vh] overflow-auto p-5">
          {loading ? (
            <div className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">
              Loading detail...
            </div>
          ) : null}

          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          {!loading && !error && !detail.rows.length ? (
            <div className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">
              Tidak ada kontak untuk kategori ini.
            </div>
          ) : null}

          {!loading && !error && detail.rows.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-3 py-3">Kontak</th>
                    <th className="px-3 py-3">Status</th>
                    {detail.bucket === 'failed' ? (
                      <th className="min-w-[320px] px-3 py-3">Alasan Gagal</th>
                    ) : null}
                    <th className="px-3 py-3">Reply / Message</th>
                    <th className="px-3 py-3">Kategori</th>
                    <th className="px-3 py-3">Response Time</th>
                    <th className="px-3 py-3">Waktu</th>
                    <th className="px-3 py-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {detail.rows.map((row) => (
                    <tr key={row.phone} className="border-b border-slate-100">
                      <td className="px-3 py-4">
                        <p className="font-bold text-slate-900">{row.name || row.phone}</p>
                        <p className="text-xs text-slate-500">{row.phone}</p>
                      </td>

                      <td className="px-3 py-4">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                          {row.delivery_status || row.status || '-'}
                        </span>
                      </td>

                      {detail.bucket === 'failed' ? (
                        <td className="min-w-[360px] px-3 py-4">
                          {(() => {
                            const failure = explainFailedDeliveryReason(
                              row.errorMessage || row.error_message || ''
                            )

                            return (
                              <div className="space-y-2 rounded-xl border border-red-100 bg-red-50 px-3 py-3 text-xs leading-relaxed">
                                <div>
                                  <div className="font-black uppercase tracking-wide text-red-500">
                                    Diagnosis
                                  </div>
                                  <div className="mt-0.5 font-black text-red-800">
                                    {failure.diagnosis}
                                  </div>
                                </div>

                                <div>
                                  <div className="font-black uppercase tracking-wide text-slate-400">
                                    Penjelasan
                                  </div>
                                  <div className="mt-0.5 font-semibold text-slate-700">
                                    {failure.explanation}
                                  </div>
                                </div>

                                <div>
                                  <div className="font-black uppercase tracking-wide text-slate-400">
                                    Tindakan
                                  </div>
                                  <div className="mt-0.5 font-semibold text-slate-700">
                                    {failure.action}
                                  </div>
                                </div>

                                <details className="rounded-lg border border-red-100 bg-white px-2 py-1.5">
                                  <summary className="cursor-pointer font-black text-red-600">
                                    Meta raw
                                  </summary>
                                  <div className="mt-1 break-words font-mono text-[11px] text-slate-600">
                                    {failure.raw}
                                  </div>
                                </details>
                              </div>
                            )
                          })()}
                        </td>
                      ) : null}

                      <td className="max-w-md px-3 py-4 text-slate-700">
                        {row.lastReply || row.lastMessage || '-'}
                      </td>

                      <td className="px-3 py-4">
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                          {bucketLabel(row.replyBucket || 'none')}
                        </span>
                      </td>

                      <td className="px-3 py-4">
                        {row.hasReply && !row.hasAgentReply ? (
                          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                            Need Response
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-slate-700">
                            {row.responseTime || '-'}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-4 text-xs text-slate-500">
                        {formatDate(row.lastReplyAt || row.processedAt)}
                      </td>

                      <td className="px-3 py-4">
                        <Link
                          href={`/inbox?phone=${encodeURIComponent(row.phone)}${row.item_id ? `&job_item_id=${encodeURIComponent(row.item_id)}` : ''}`}
                          className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold !text-white hover:bg-blue-700"
                        >
                          Open Inbox
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function JobCard({ item, onMetricClick, onManualRunDone }) {
  const [manualRunning, setManualRunning] = useState(false)
  const [manualMessage, setManualMessage] = useState('')
  const serverBackgroundEnabled = Boolean(item?.backgroundEnabled)
  const serverBackgroundActive = Boolean(item?.backgroundActive)
  const serverBackgroundStale = Boolean(item?.backgroundStale)
  const [backgroundStarted, setBackgroundStarted] = useState(
    serverBackgroundActive
  )

  useEffect(() => {
    setBackgroundStarted(serverBackgroundActive)
  }, [item?.id, serverBackgroundActive])

  const sendMode = cleanText(item?.sendMode || item?.raw?.send_mode || item?.raw?.mode).toLowerCase()
  const jobName = cleanText(item?.jobName).toLowerCase()
  const isTemplateJob = sendMode === 'template' || jobName.startsWith('template blast')
  const remaining = Math.max(0, toNumber(item?.pendingCount))
  const processingCount = Math.max(0, toNumber(item?.processingCount))
  const canManualRun = Boolean(item?.id) && isTemplateJob && remaining > 0

  async function manualRun() {
    if (!canManualRun || manualRunning || backgroundStarted || serverBackgroundEnabled) return

    setManualRunning(true)
    setManualMessage(`Menyiapkan background runner untuk ${remaining} pending...`)

    try {
      const response = await fetch('/api/jobs/start-template-background', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ job_id: item.id })
      })

      const responseText = await response.text()
      let data = {}
      try {
        data = responseText ? JSON.parse(responseText) : {}
      } catch (error) {
        data = { success: false, message: responseText || `Background runner response non-JSON (HTTP ${response.status}).` }
      }

      if (!response.ok || data.success === false) {
        throw new Error(data.message || 'Gagal memulai background runner.')
      }

      setBackgroundStarted(true)
      setManualMessage(
        data.message ||
        (
          data.already_running
            ? 'Background masih aktif di server. Runner kedua tidak dibuat.'
            : 'Background aktif. Notiva/tab browser boleh ditutup.'
        )
      )

    } catch (err) {
      setManualMessage(`Background runner gagal dimulai: ${err.message || 'Unknown error'}`)
    } finally {
      setManualRunning(false)
    }
  }

  function exportSegment(segment) {
    if (!item?.id) {
      alert('Job ID tidak ditemukan.')
      return
    }

    const params = new URLSearchParams()
    params.set('job_id', item.id)
    params.set('segment', segment || 'all')
    params.set('t', String(Date.now()))

    window.open('/api/job-performance/export-segment?' + params.toString(), '_blank')
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="max-w-full truncate text-lg font-black text-slate-900">
              {item.jobName}
            </h3>

            <span className={'rounded-full px-3 py-1 text-xs font-black ring-1 ' + typeClass(item.type)}>
              {item.type}
            </span>

            <span className={'rounded-full px-3 py-1 text-xs font-black ring-1 ' + statusClass(item.status)}>
              {item.status}
            </span>

            {canManualRun ? (
              <button
                type="button"
                onClick={manualRun}
                disabled={
                  manualRunning ||
                  backgroundStarted ||
                  (serverBackgroundEnabled && !serverBackgroundStale)
                }
                className="rounded-full bg-slate-900 px-3 py-1 text-xs font-black text-white shadow-sm hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                title={serverBackgroundEnabled
                  ? (
                      serverBackgroundStale
                        ? 'Background terdeteksi stale. Klik Restart Background untuk membangunkan worker sekarang; supervisor tetap akan mencoba otomatis.'
                        : 'Background masih aktif di server. Tombol dikunci untuk mencegah start berulang.'
                    )
                  : 'Jalankan sisa pending di background; browser boleh ditutup'}
              >
                {serverBackgroundEnabled
                  ? (
                      serverBackgroundStale
                        ? 'Restart Background'
                        : 'Background Running'
                    )
                  : (manualRunning ? 'Starting...' : 'Run Background')}
              </button>
            ) : null}
          </div>

          {manualMessage ? (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              {manualMessage}
            </p>
          ) : null}

          {!manualMessage && serverBackgroundActive ? (
            <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
              Background aktif di server
              {item.backgroundHeartbeatAgeSeconds > 0
                ? ` · heartbeat ${item.backgroundHeartbeatAgeSeconds} detik lalu`
                : ''}
              . Browser boleh ditutup.
            </p>
          ) : null}

          {!manualMessage && serverBackgroundEnabled && serverBackgroundStale ? (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              Background terdeteksi stale. Pending masih {remaining}. Supervisor akan
              mencoba otomatis, atau klik Restart Background untuk bangunkan sekarang.
            </p>
          ) : null}

          {isTemplateJob ? (
            <p className="mt-2 text-xs font-semibold text-slate-500">
              Pending: {remaining} · Processing terkunci: {processingCount}
              {processingCount > 0 ? ' · Processing tidak dikirim ulang otomatis untuk mencegah duplicate.' : ''}
            </p>
          ) : null}

          <p className="mt-2 text-xs text-slate-400">
            {formatDate(item.createdAt)}
          </p>

          {item.id ? (
            <p className="mt-1 break-all text-xs text-slate-400">
              {item.id}
            </p>
          ) : null}

          {item.databaseName ? (
            <p className="mt-1 text-xs text-slate-400">
              Database: {item.databaseName}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:w-[820px] xl:grid-cols-7">
          <MiniStat label="Target" value={item.target} onClick={() => onMetricClick(item, 'target')} />
          <MiniStat label="Accepted" value={item.sent} className="text-cyan-700" onClick={() => onMetricClick(item, 'accepted')} />
          <MiniStat label="Delivered" value={item.delivered} className="text-emerald-700" onClick={() => onMetricClick(item, 'delivered')} />
          <MiniStat label="Read" value={item.read} className="text-blue-700" onClick={() => onMetricClick(item, 'read')} />
          <MiniStat label="Failed" value={item.failed} className="text-red-700" onClick={() => onMetricClick(item, 'failed')} />
          <MiniStat
            label="Interest Rate"
            value={String(item.interestRate || item.rate) + '%'}
            className="text-blue-700"
          />
          <MiniStat
            label="Avg Response"
            value={item.avgResponseTime || '-'}
            className="text-orange-700"
          />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-9">
        <MiniStat label="Replies" value={item.replies} className="text-blue-700" onClick={() => onMetricClick(item, 'replies')} />
        <MiniStat label="Interested" value={item.interested} className="text-emerald-700" onClick={() => onMetricClick(item, 'interested')} />
        <MiniStat label="No Response" value={item.noResponse} className="text-slate-700" onClick={() => onMetricClick(item, 'no_response')} />
        <MiniStat label="Need Response" value={item.needResponse} className="text-orange-700" onClick={() => onMetricClick(item, 'need_response')} />
        <MiniStat label="Follow-up" value={item.followUp} className="text-amber-700" onClick={() => onMetricClick(item, 'follow_up')} />
        <MiniStat label="Not Int." value={item.notInterested} className="text-red-700" onClick={() => onMetricClick(item, 'not_interested')} />
        <MiniStat label="Opt-out" value={item.optOut} className="text-slate-700" onClick={() => onMetricClick(item, 'opt_out')} />
        <MiniStat label="Hot Lead" value={item.hotLead} className="text-emerald-700" onClick={() => onMetricClick(item, 'hot_lead')} />
        <MiniStat label="Score" value={`${item.score}/100`} className="text-slate-900" onClick={() => onMetricClick(item, 'score')} />
      </div>

      <div className="mt-4 rounded-2xl border border-cyan-100 bg-cyan-50 px-4 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-cyan-700">
              Export Data Job Ini
            </p>
            <p className="mt-1 text-xs text-cyan-700">
              Download CSV per card: semua data, sudah baca, belum baca, reply, dan read no reply.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportSegment('all')}
              className="rounded-xl bg-white px-3 py-2 text-xs font-black text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Export Semua
            </button>

            <button
              type="button"
              onClick={() => exportSegment('read')}
              className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-emerald-700"
            >
              Sudah Baca
            </button>

            <button
              type="button"
              onClick={() => exportSegment('unread')}
              className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-amber-600"
            >
              Belum Baca
            </button>

            <button
              type="button"
              onClick={() => exportSegment('replied')}
              className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-blue-700"
            >
              Reply
            </button>

            <button
              type="button"
              onClick={() => exportSegment('no_reply_read')}
              className="rounded-xl bg-purple-600 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-purple-700"
            >
              Read No Reply
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
        <p className="text-xs text-slate-500">
          Cost estimate
        </p>
        <p className="text-sm font-black text-slate-900">
          {formatRupiah(item.cost)}
        </p>
      </div>

      <div className="mt-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 text-xs text-slate-500">
        <b>Rate:</b> Interested / Accepted. <b>Avg Response:</b> waktu rata-rata CS membalas setelah customer reply. <b>Score:</b> kualitas lead 0–100.
      </div>
    </div>
  )
}

const JOBS_PER_PAGE = 10

// NOTIVA_JP_UNIFIED_HISTORY_V2: One chronological card list, 10 cards/page.
// Snapshot rows are never passed to JobCard or to a send/detail/export endpoint.
// Archive data stays server-side in the existing read-only archive API.
function SnapshotHistoryCard({ job }) {
  const archiveNumber = (value) => {
    if (value === undefined || value === null || String(value).trim() === '') return '—'
    const number = Number(value)
    if (!Number.isFinite(number) || number < 0) return '—'
    return number === 0 ? '0*' : number.toLocaleString('id-ID')
  }
  const observed = job.observed_metrics && job.observed_metrics.coverage === 'export_only_1000_cap_possible'
    ? job.observed_metrics : null
  const observedCount = (key) => {
    const value = observed && observed[key]
    if (value === undefined || value === null || value === '') return '—'
    const num = Number(value)
    return Number.isFinite(num) && num >= 0 ? num.toLocaleString('id-ID') + '¹' : '—'
  }
  const primary = [
    { label: 'Target', value: archiveNumber(job.target) },
    { label: 'Accepted', value: '—', className: 'text-cyan-700' },
    { label: 'Delivered', value: observedCount('delivered'), className: 'text-emerald-700' },
    { label: 'Read', value: observedCount('read'), className: 'text-blue-700' },
    { label: 'Failed', value: archiveNumber(job.failed), className: 'text-red-700' },
    { label: 'Interest Rate', value: '—', className: 'text-blue-700' },
    { label: 'Avg Response', value: '—', className: 'text-orange-700' }
  ]
  const secondary = [
    { label: 'Replies', value: observed ? observedCount('has_reply') : archiveNumber(job.replies), className: 'text-blue-700' },
    { label: 'Interested', value: archiveNumber(job.interested), className: 'text-emerald-700' },
    { label: 'No Response', value: '—', className: 'text-slate-700' },
    { label: 'Need Response', value: '—', className: 'text-orange-700' },
    { label: 'Follow-up', value: archiveNumber(job.follow_up), className: 'text-amber-700' },
    { label: 'Not Int.', value: archiveNumber(job.not_interested), className: 'text-red-700' },
    { label: 'Opt-out', value: archiveNumber(job.opt_out), className: 'text-slate-700' },
    { label: 'Hot Lead', value: archiveNumber(job.hot_lead), className: 'text-emerald-700' },
    { label: 'Score', value: '—', className: 'text-slate-900' }
  ]
  const createdAt = job.created_at ? new Date(job.created_at) : null
  const when = createdAt && Number.isFinite(createdAt.getTime())
    ? createdAt.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      }) + ' WIB'
    : 'Tanggal tidak tersedia'
  const exportButtons = [
    { label: 'Export Semua', className: 'bg-white text-slate-400 ring-1 ring-slate-200' },
    { label: 'Sudah Baca', className: 'bg-emerald-100 text-emerald-400' },
    { label: 'Belum Baca', className: 'bg-amber-100 text-amber-400' },
    { label: 'Reply', className: 'bg-blue-100 text-blue-400' },
    { label: 'Read No Reply', className: 'bg-purple-100 text-purple-400' }
  ]
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="max-w-full truncate text-lg font-black text-slate-900">{job.name || 'Campaign arsip'}</h3>
            <span className={'rounded-full px-3 py-1 text-xs font-black ring-1 ' + typeClass(job.type)}>{job.type || '-'}</span>
            <span className={'rounded-full px-3 py-1 text-xs font-black ring-1 ' + statusClass(job.status)}>{job.status || '-'}</span>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900 ring-1 ring-amber-300">SNAPSHOT · READ ONLY</span>
            <button type="button" disabled title="Job arsip tidak dapat dikirim ulang" className="cursor-not-allowed rounded-full bg-slate-200 px-3 py-1 text-xs font-black text-slate-500">Run Background</button>
          </div>
          <p className="mt-2 text-xs font-semibold text-amber-800">Status saat ekspor, bukan status live. Pengiriman ulang dikunci.</p>
          <p className="mt-2 text-xs text-slate-400">{when}</p>
          <p className="mt-1 break-all text-xs text-slate-400">{job.id}</p>
          <p className="mt-1 text-xs text-slate-400">Database: tidak tercatat pada arsip ringkasan</p>
          <p className="mt-2 text-xs font-semibold text-slate-600">Sent pada ringkasan lama: <span className="font-black">{archiveNumber(job.sent)}</span></p>
          {observed ? <p className="mt-1 text-xs font-semibold text-amber-700">Send item teramati: {observedCount('item_sent')} (bukan Meta Accepted)</p> : null}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:w-[820px] xl:grid-cols-7">
          {primary.map((stat) => <MiniStat key={stat.label} label={stat.label} value={stat.value} className={stat.className} />)}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-9">
        {secondary.map((stat) => <MiniStat key={stat.label} label={stat.label} value={stat.value} className={stat.className} />)}
      </div>
      <div className="mt-4 rounded-2xl border border-cyan-100 bg-cyan-50 px-4 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-cyan-700">Export Data Job Ini</p>
            <p className="mt-1 text-xs text-cyan-700">Ekspor kontak historis belum tersedia untuk semua job. Tombol dikunci sampai data tervalidasi.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {exportButtons.map((button) => (
              <button key={button.label} type="button" disabled title="Data kontak arsip belum tersedia untuk ekspor server" className={'cursor-not-allowed rounded-xl px-3 py-2 text-xs font-black opacity-70 ' + button.className}>
                {button.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
        <p className="text-xs text-slate-500">Cost estimate (snapshot)</p>
        <p className="text-sm font-black text-slate-900">{formatRupiah(job.estimated_cost_idr)}</p>
      </div>
      {observed ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
          <strong>Bukti CSV per kontak · {observed.observed_on || 'tanggal ekspor tidak diketahui'} · OBSERVASI, BUKAN TOTAL</strong>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <span>Baris ekspor: <b>{observedCount('export_rows')}</b></span>
            <span>Status delivery sent: <b>{observedCount('status_sent')}</b></span>
            <span>Send item sent: <b>{observedCount('item_sent')}</b></span>
            <span>Flag balasan: <b>{observedCount('has_reply')}</b></span>
          </div>
        </div>
      ) : null}
      <div className="mt-3 rounded-2xl border border-amber-100 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
        <b>Snapshot historis:</b> angka dengan * mungkin tidak lengkap; tanda — berarti data belum terverifikasi.
        Metrik Accepted, Delivered, Read, No Response, Need Response, dan Score tidak disamakan dengan hitungan live tanpa bukti per kontak.
        {observed ? ' Angka bertanda ¹ berasal dari ekspor kontak (maksimal 1.000 baris terlihat), bukan total final job. Delivered/Read adalah status ekspor, Replies adalah flag balasan, dan Send Item bukan Meta Accepted.' : ''}
        {job.has_detail ? ' Sebagian detail kontak tersimpan sebagai ekspor lokal terpisah.' : ''}
        {' '}Buka detail live, export kontak, dan pengiriman ulang tidak tersedia untuk arsip.
      </div>
    </div>
  )
}

function UnifiedJobHistory({ filters, liveRows, livePaging, liveLoading, liveError, buildLiveQuery, onMetricClick, onManualRunDone }) {
  const [combinedPage, setCombinedPage] = useState(1)
  const [combinedView, setCombinedView] = useState({ loading: true, rows: [], error: '', hasNext: false, liveTotal: 0, archiveTotal: 0 })
  const mergeCacheRef = useRef(null)

  // The parent already fetched live page 1 for the original KPI. Reuse it.
  // Fetch subsequent 10-row live pages only if user navigates deep into combined history.
  useEffect(function () {
    if (liveLoading) return
    if (liveError) {
      setCombinedView({ loading: false, rows: [], error: liveError, hasNext: false, liveTotal: 0, archiveTotal: 0 })
      return
    }
    const controller = new AbortController()
    const requested = combinedPage * JOBS_PER_PAGE
    const filterKey = [filters.start, filters.end, filters.type, filters.status, filters.search].join('|')

    if (!mergeCacheRef.current || mergeCacheRef.current.filterKey !== filterKey) {
      mergeCacheRef.current = {
        filterKey,
        seen: new Set(),
        merged: [],
        live: {
          items: liveRows.map(normalizeRow), cursor: 0, page: 2,
          ended: !livePaging.has_next, total: Number(livePaging.total_jobs || 0)
        },
        archive: { items: [], cursor: 0, page: 1, ended: false, total: 0 }
      }
    }
    const cache = mergeCacheRef.current
    setCombinedView((old) => ({ ...old, loading: true, error: '' }))

    async function fetchJson(url) {
      const response = await fetch(url, {
        method: 'GET', cache: 'no-store', credentials: 'same-origin',
        headers: { Accept: 'application/json' }, signal: controller.signal
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.success === false) throw new Error(data.message || 'Gagal memuat daftar job.')
      return data
    }

    async function needHead(source) {
      const stream = cache[source]
      while (stream.cursor >= stream.items.length && !stream.ended) {
        if (stream.page > 1000) throw new Error('Batas pagination aman tercapai.')
        const nextPage = stream.page
        let data
        if (source === 'archive') {
          const params = new URLSearchParams()
          params.set('page', String(nextPage))
          for (const field of ['start', 'end', 'type', 'status', 'search']) {
            if (filters[field]) params.set(field, filters[field])
          }
          data = await fetchJson('/api/job-performance/archive?' + params.toString())
          if (data.archive_snapshot !== true || data.is_live_data !== false) {
            throw new Error('Respons arsip tidak memiliki penanda read-only yang valid.')
          }
        } else {
          data = await fetchJson('/api/job-performance/list?' + buildLiveQuery(nextPage, true, filters))
        }
        if (!Array.isArray(data.items) || !data.pagination ||
            Number(data.pagination.page_size) !== JOBS_PER_PAGE ||
            data.items.length > JOBS_PER_PAGE || Number(data.pagination.page) !== nextPage) {
          throw new Error('Format pagination server tidak sesuai; daftar tidak digabungkan.')
        }
        if (!data.items.length && data.pagination.has_next) {
          throw new Error('Pagination server tidak konsisten; proses dihentikan.')
        }
        stream.items.push(...(source === 'live' ? data.items.map(normalizeRow) : data.items))
        stream.page = nextPage + 1
        stream.total = Number(data.pagination.total_jobs || 0)
        stream.ended = !data.pagination.has_next
      }
      return stream.cursor < stream.items.length ? stream.items[stream.cursor] : null
    }

    async function buildWindow() {
      // One extra row is used to determine whether the Next button is enabled.
      while (cache.merged.length < requested + 1) {
        const liveHead = await needHead('live')
        const archiveHead = await needHead('archive')
        if (!liveHead && !archiveHead) break
        const liveTime = liveHead ? Date.parse(liveHead.createdAt || '') : -Infinity
        const archiveTime = archiveHead ? Date.parse(archiveHead.created_at || '') : -Infinity
        const chooseLive = Boolean(liveHead) && (!archiveHead || liveTime >= archiveTime)
        const source = chooseLive ? 'live' : 'archive'
        const item = source === 'live' ? liveHead : archiveHead
        cache[source].cursor += 1
        const id = String(source === 'live' ? item.id : item.id || '')
        if (id && cache.seen.has(id)) continue
        if (id) cache.seen.add(id)
        cache.merged.push({ source, item })
      }
      if (controller.signal.aborted) return
      setCombinedView({
        loading: false,
        rows: cache.merged.slice((combinedPage - 1) * JOBS_PER_PAGE, requested),
        hasNext: cache.merged.length > requested,
        liveTotal: cache.live.total,
        archiveTotal: cache.archive.total,
        error: ''
      })
    }

    buildWindow().catch(function (err) {
      if (controller.signal.aborted) return
      setCombinedView({
        loading: false,
        rows: liveRows.map(normalizeRow).slice(0, JOBS_PER_PAGE).map(item => ({ source: 'live', item })),
        hasNext: false,
        liveTotal: Number(livePaging.total_jobs || 0),
        archiveTotal: 0,
        error: (err && err.name === 'AbortError') ? 'Permintaan dibatalkan.' : (err.message || 'Gagal menggabungkan job.')
      })
    })
    return function () { controller.abort() }
  }, [combinedPage, filters.start, filters.end, filters.type, filters.status, filters.search, liveLoading, liveError])

  const from = (combinedPage - 1) * JOBS_PER_PAGE + 1
  return (
    <section id="job-history-combined" className="mt-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-slate-900">Daftar Job Performance <span className="text-sm font-semibold text-amber-800">· Live + Recovered Snapshot</span></h2>
          <p className="mt-1 text-xs text-slate-500">
            Satu Date Range, urut dari tanggal dibuat terbaru, maksimal 10 kartu per halaman.
            Kartu snapshot tidak bisa menjalankan pengiriman, detail live, atau export kontak.
          </p>
        </div>
        {!combinedView.loading && !combinedView.error ? (
          <p className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
            {combinedView.liveTotal} live + {combinedView.archiveTotal} snapshot (sesuai filter)
          </p>
        ) : null}
      </div>
      {combinedView.error ? (
        <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Gagal menggabungkan history: {combinedView.error}. Job live yang sudah dimuat tetap ditampilkan tanpa menyatakan arsip hilang.
        </p>
      ) : null}
      {combinedView.loading ? (
        <p className="rounded-2xl bg-white p-5 text-sm text-slate-500">Memuat daftar gabungan per 10 job...</p>
      ) : null}
      {!combinedView.loading && !combinedView.rows.length ? (
        <p className="rounded-2xl bg-white p-5 text-sm text-slate-500">Tidak ada job yang sesuai filter tanggal, status, tipe, atau pencarian.</p>
      ) : null}
      {!combinedView.loading && combinedView.rows.length ? (
        <div className="space-y-4">
          {combinedView.rows.map(function ({ source, item }, index) {
            if (source === 'archive') return <SnapshotHistoryCard key={'snapshot-' + item.id} job={item} />
            return <JobCard key={'live-' + (item.id || index)} item={item} onMetricClick={onMetricClick} onManualRunDone={onManualRunDone} />
          })}
        </div>
      ) : null}
      {!combinedView.loading && combinedView.rows.length ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-600">Menampilkan {from}–{from + combinedView.rows.length - 1} · maksimal 10 job/halaman</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={combinedPage === 1 || Boolean(combinedView.error)} onClick={() => setCombinedPage((p) => Math.max(1, p - 1))}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold disabled:opacity-40">Sebelumnya</button>
            <span className="text-sm font-bold">Halaman {combinedPage}</span>
            <button type="button" disabled={!combinedView.hasNext || Boolean(combinedView.error)} onClick={() => setCombinedPage((p) => p + 1)}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Berikutnya</button>
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-xs text-slate-500">KPI di bagian atas hanya menghitung Job Performance Live yang masih ada di database. Snapshot arsip tidak dimasukkan ke KPI live.</p>
    </section>
  )
}

export default function JobPerformancePage() {
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [page, setPage] = useState(1)
  const [unifiedRefreshKey, setUnifiedRefreshKey] = useState(0)
  const [pagination, setPagination] = useState({
    page: 1,
    page_size: JOBS_PER_PAGE,
    total_jobs: 0,
    total_pages: 1,
    has_prev: false,
    has_next: false,
    from: 0,
    to: 0
  })

  const [filters, setFilters] = useState({
    start: '',
    end: '',
    date_basis: 'created',
    type: '',
    status: '',
    search: ''
  })
  // JP_HISTORY_UI_SAFE_V1: inputs are drafts; only Apply/All History call the API.
  const [draftFilters, setDraftFilters] = useState({
    start: '',
    end: '',
    date_basis: 'created',
    type: '',
    status: '',
    search: ''
  })

  const listRequestInFlightRef = useRef(false)
  const listRequestSequenceRef = useRef(0)

  function buildQuery(targetPage = page, includePaging = true, activeFilters = filters) {
    const params = new URLSearchParams()

    if (activeFilters.start) params.set('start', activeFilters.start)
    if (activeFilters.end) params.set('end', activeFilters.end)
    // NOTIVA_JP_HISTORY_PROTECT_20261207_V1: only opt in to updated_at filter.
    if (activeFilters.date_basis === 'updated') params.set('date_basis', 'updated')
    if (activeFilters.type) params.set('type', activeFilters.type)
    if (activeFilters.status) params.set('status', activeFilters.status)
    if (activeFilters.search) params.set('search', activeFilters.search)

    if (includePaging) {
      params.set(
        'page',
        String(Math.max(1, toNumber(targetPage) || 1))
      )
      params.set('page_size', String(JOBS_PER_PAGE))
    }

    params.set('t', String(Date.now()))

    return params.toString()
  }

  async function loadData(nextPage = page, options = {}) {
    const silent = Boolean(options?.silent)
    const requestFilters = options?.filterOverride || filters

    if (silent && listRequestInFlightRef.current) {
      return
    }

    const requestSequence = listRequestSequenceRef.current + 1
    listRequestSequenceRef.current = requestSequence
    listRequestInFlightRef.current = true

    if (!silent) {
      setLoading(true)
      setError('')
    }

    const controller = new AbortController()
    const timeout = window.setTimeout(function () {
      controller.abort()
    }, 30000)

    try {
      const response = await fetch('/api/job-performance/list?' + buildQuery(nextPage, true, requestFilters), {
        method: 'GET',
        headers: {
          Accept: 'application/json'
        },
        cache: 'no-store',
        signal: controller.signal
      })

      const data = await response.json().catch(function () {
        return {}
      })

      if (!response.ok || data.success === false) {
        throw new Error(data.message || 'Gagal load job performance.')
      }

      // Response lama (misalnya silent refresh page sebelumnya)
      // tidak boleh menimpa page terbaru yang dipilih user.
      if (requestSequence !== listRequestSequenceRef.current) {
        return
      }

      const items = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.rows)
          ? data.rows
          : Array.isArray(data.data)
            ? data.data
            : []

      const nextPagination = data.pagination || {}
      const resolvedPage = Math.max(
        1,
        toNumber(nextPagination.page) ||
          toNumber(nextPage) ||
          1
      )

      setRows(items)
      setSummary(data.summary || null)
      setPage(resolvedPage)
      setPagination({
        page: resolvedPage,
        page_size:
          toNumber(nextPagination.page_size) ||
          JOBS_PER_PAGE,
        total_jobs:
          toNumber(nextPagination.total_jobs),
        total_pages: Math.max(
          1,
          toNumber(nextPagination.total_pages) || 1
        ),
        has_prev: Boolean(nextPagination.has_prev),
        has_next: Boolean(nextPagination.has_next),
        from: toNumber(nextPagination.from),
        to: toNumber(nextPagination.to)
      })
    } catch (err) {
      const message = err?.name === 'AbortError'
        ? 'Job Performance terlalu lama memuat (>30 detik). Silakan Refresh; backend sedang diproses.'
        : (err.message || 'Gagal load job performance.')

      if (!silent) {
        setRows([])
        setSummary(null)
        setError(message)
      } else {
        console.warn(
          'Job Performance silent refresh gagal:',
          message || 'Unknown error'
        )
      }
    } finally {
      window.clearTimeout(timeout)
      listRequestInFlightRef.current = false

      if (!silent) {
        setLoading(false)
      }
    }
  }

  // JP_HISTORY_UI_SAFE_V1: no request until staff explicitly applies filters.
  function applyHistoryFilters(nextFilters = draftFilters) {
    const selected = {
      start: nextFilters.start || '',
      end: nextFilters.end || '',
      date_basis: nextFilters.date_basis === 'updated' ? 'updated' : 'created',
      type: nextFilters.type || '',
      status: nextFilters.status || '',
      search: (nextFilters.search || '').trim()
    }

    if (selected.start && selected.end && selected.start > selected.end) {
      setError('Tanggal Start tidak boleh lebih besar dari End.')
      return
    }

    setUnifiedRefreshKey((value) => value + 1)
    setFilters(selected)
    void loadData(1, { filterOverride: selected })
  }

  function showAllHistory() {
    const allDates = {
      start: '',
      end: '',
      date_basis: 'created',
      type: '',
      status: '',
      search: ''
    }

    setDraftFilters(allDates)
    applyHistoryFilters(allDates)
  }

  async function openMetricDetail(item, bucket) {
    if (!item.id) {
      setDetail({
        jobId: '',
        jobName: item.jobName,
        bucket,
        rows: []
      })
      setDetailError('Job ID tidak tersedia untuk item ini.')
      return
    }

    setDetail({
      jobId: item.id,
      jobName: item.jobName,
      bucket,
      rows: []
    })
    setDetailLoading(true)
    setDetailError('')

    try {
      const params = new URLSearchParams()
      params.set('job_id', item.id)
      params.set('bucket', bucket)
      params.set('t', String(Date.now()))

      const response = await fetch('/api/job-performance/detail?' + params.toString(), {
        cache: 'no-store'
      })

      const data = await response.json().catch(function () {
        return {}
      })

      if (!response.ok || data.success === false) {
        throw new Error(data.message || 'Gagal memuat detail.')
      }

      setDetail({
        jobId: item.id,
        jobName: item.jobName,
        bucket,
        rows: data.rows || []
      })
    } catch (err) {
      setDetailError(err.message || 'Gagal memuat detail.')
    } finally {
      setDetailLoading(false)
    }
  }

  function exportCsv() {
    window.open('/api/job-performance/export?' + buildQuery(page, false), '_blank')
  }

  useEffect(function () {
    loadData(1)
  }, [])

  useEffect(function () {
    const timer = window.setInterval(function () {
      if (typeof document !== 'undefined' && document.hidden) return
      loadData(page, { silent: true })
    }, 60000)

    return function () {
      window.clearInterval(timer)
    }
  }, [
    page,
    filters.start,
    filters.end,
    filters.type,
    filters.status,
    filters.search
  ])

  const items = useMemo(function () {
    return rows.map(normalizeRow)
  }, [rows])

  const safeSummary = useMemo(function () {
    if (summary) {
      return {
        jobs: summary.jobs || summary.total_jobs || items.length || 0,
        target: summary.target || summary.total || 0,
        sent: summary.accepted || summary.sent || 0,
        delivered: summary.delivered || 0,
        read: summary.read || 0,
        failed: summary.failed || 0,
        replies: summary.replies || 0,
        noResponse: summary.no_response || summary.noResponse || 0,
        needResponse: summary.need_response || summary.needResponse || 0,
        hotLead: summary.hot_lead || summary.hotLead || 0,
        avgResponseTime: summary.avg_response_time || summary.avgResponseTime || '-',
        cost: summary.cost || 0
      }
    }

    return items.reduce(
      function (acc, item) {
        acc.jobs += 1
        acc.target += item.target
        acc.sent += item.sent
        acc.delivered += item.delivered
        acc.read += item.read
        acc.failed += item.failed
        acc.replies += item.replies
        acc.noResponse += item.noResponse
        acc.needResponse += item.needResponse
        acc.hotLead += item.hotLead
        acc.cost += item.cost
        return acc
      },
      {
        jobs: 0,
        target: 0,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        replies: 0,
        noResponse: 0,
        needResponse: 0,
        hotLead: 0,
        avgResponseTime: '-',
        cost: 0
      }
    )
  }, [items, summary])

  return (
    <div className="min-h-screen bg-slate-100 lg:flex">
      <Sidebar />

      <main className="flex-1 p-4 lg:p-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-2xl font-black text-slate-900 lg:text-3xl">
                Job Performance
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Klik metric di setiap job untuk melihat daftar kontak dan buka Inbox langsung.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Avg Response = waktu rata-rata CS membalas setelah customer reply.
              </p>
              <p className="mt-1 text-xs font-semibold text-cyan-700">
                Maksimal 10 kartu per halaman. KPI di bawah tetap mengikuti data live dari API asli.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {/* ARCHIVED HISTORY V1 — separate snapshot, never blended into live metrics */}
              <Link href="/job-performance-archive" className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-bold text-amber-900 hover:bg-amber-100">
                Arsip History (Snapshot)
              </Link>
              <button
                type="button"
                onClick={exportCsv}
                className="rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
              >
                Export CSV
              </button>

              <button
                type="button"
                onClick={() => { setUnifiedRefreshKey((value) => value + 1); loadData(1) }}
                disabled={loading}
                className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-700 disabled:bg-slate-300"
              >
                {loading ? 'Loading...' : 'Refresh'}
              </button>
            </div>
          </div>

          <section className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Berdasarkan tanggal
              </label>
              <select
                value={draftFilters.date_basis}
                onChange={function (e) {
                  setDraftFilters({
                    ...draftFilters,
                    date_basis: e.target.value
                  })
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              >
                <option value="created">Tanggal dibuat (default)</option>
                <option value="updated">Terakhir diperbarui</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Start
              </label>
              <input
                type="date"
                value={draftFilters.start}
                onChange={function (e) {
                  setDraftFilters({
                    ...draftFilters,
                    start: e.target.value
                  })
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                End
              </label>
              <input
                type="date"
                value={draftFilters.end}
                onChange={function (e) {
                  setDraftFilters({
                    ...draftFilters,
                    end: e.target.value
                  })
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Type
              </label>
              <select
                value={draftFilters.type}
                onChange={function (e) {
                  setDraftFilters({
                    ...draftFilters,
                    type: e.target.value
                  })
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              >
                <option value="">Semua</option>
                <option value="blast">Blast</option>
                <option value="reminder">Reminder</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Status
              </label>
              <select
                value={draftFilters.status}
                onChange={function (e) {
                  setDraftFilters({
                    ...draftFilters,
                    status: e.target.value
                  })
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              >
                <option value="">Semua</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="done">Done</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Search
              </label>
              <input
                type="text"
                value={draftFilters.search}
                onChange={function (e) {
                  setDraftFilters({
                    ...draftFilters,
                    search: e.target.value
                  })
                }}
                onKeyDown={function (e) {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    applyHistoryFilters()
                  }
                }}
                placeholder="Cari job..."
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              />
            </div>
          </section>

          <div className="mb-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyHistoryFilters()}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
            >
              Terapkan Filter
            </button>
            <button
              type="button"
              onClick={showAllHistory}
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-100"
            >
              Tampilkan Semua History
            </button>
            <p className="text-xs text-slate-500">
              {filters.date_basis === 'updated' ? 'Terakhir diperbarui' : 'Tanggal dibuat'}
              {' · '}
              {filters.start || filters.end
                ? `Periode aktif: ${filters.start || 'Awal'} sampai ${filters.end || 'Sekarang'}`
                : 'Periode aktif: Semua tanggal'}
              {' · '}{pagination.total_jobs} job LIVE · snapshot tampil pada daftar di bawah
            </p>
          </div>

          <p className="mb-2 text-xs font-bold text-slate-600">KPI LIVE · tidak mencakup snapshot hasil recovery. Ringkasan live tetap mengikuti API Job Performance asli.</p>
          <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-11">
            <MetricCard label="Jobs" value={safeSummary.jobs} />
            <MetricCard label="Target" value={safeSummary.target} />
            <MetricCard label="Accepted" value={safeSummary.sent} />
            <MetricCard label="Delivered" value={safeSummary.delivered} />
            <MetricCard label="Read" value={safeSummary.read} />
            <MetricCard label="Failed" value={safeSummary.failed} />
            <MetricCard label="Replies" value={safeSummary.replies} />
            <MetricCard label="No Response" value={safeSummary.noResponse} />
            <MetricCard label="Need Response" value={safeSummary.needResponse} />
            <MetricCard label="Avg Response" value={safeSummary.avgResponseTime} />
            <MetricCard label="Est. Cost" value={formatRupiah(safeSummary.cost)} />
          </section>

          {/* NOTIVA_JP_UNIFIED_HISTORY_V2: one card timeline, original live metrics remain unchanged. */}
          {filters.date_basis !== 'updated' ? (
            <UnifiedJobHistory
              key={[filters.start, filters.end, filters.type, filters.status, filters.search, unifiedRefreshKey].join('|')}
              filters={filters}
              liveRows={rows}
              livePaging={pagination}
              liveLoading={loading}
              liveError={error}
              buildLiveQuery={buildQuery}
              onMetricClick={openMetricDetail}
              onManualRunDone={() => { setUnifiedRefreshKey((value) => value + 1); loadData(1) }}
            />
          ) : (
            <>
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Filter Terakhir diperbarui hanya berlaku untuk job live, karena snapshot ekspor tidak mempunyai updated_at.
                Gunakan Tanggal dibuat untuk melihat kartu live dan snapshot di satu daftar.
              </div>
              <div className="mb-3 text-sm font-bold text-slate-700">Job Performance Live · berdasarkan updated_at</div>
          {error ? (
            <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Loading job performance...
            </div>
          ) : null}

          {!loading && !items.length ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {filters.start || filters.end || filters.type || filters.status || filters.search
                ? 'Tidak ada job yang cocok dengan filter aktif. Klik Tampilkan Semua History untuk melihat seluruh tanggal.'
                : 'Tidak ada job di sumber Job Performance untuk semua tanggal.'}
            </div>
          ) : null}

          {!loading && items.length ? (
            <section className="space-y-4">
              {items.map(function (item, index) {
                return (
                  <JobCard
                    key={item.id || index}
                    item={item}
                    onMetricClick={openMetricDetail}
                    onManualRunDone={() => loadData(page)}
                  />
                )
              })}
            </section>
          ) : null}

          {!loading && pagination.total_jobs > 0 ? (
            <div className="mt-5 flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Menampilkan{' '}
                <b className="text-slate-800">
                  {pagination.from}-{pagination.to}
                </b>{' '}
                dari{' '}
                <b className="text-slate-800">
                  {pagination.total_jobs}
                </b>{' '}
                job · maksimal 10 job/halaman
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadData(page - 1)}
                  disabled={loading || !pagination.has_prev}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Sebelumnya
                </button>

                <span className="min-w-[120px] text-center text-sm font-bold text-slate-700">
                  Halaman {pagination.page} / {pagination.total_pages}
                </span>

                <button
                  type="button"
                  onClick={() => loadData(page + 1)}
                  disabled={loading || !pagination.has_next}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Berikutnya →
                </button>
              </div>
            </div>
          ) : null}
            </>
          )}
        </div>
      </main>

      <DetailPanel
        detail={detail}
        loading={detailLoading}
        error={detailError}
        onClose={() => {
          setDetail(null)
          setDetailError('')
        }}
      />
    </div>
  )
}