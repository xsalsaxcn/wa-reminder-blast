import { useEffect, useState } from 'react'
import Link from 'next/link'
import Sidebar from '../components/Sidebar'

const PAGE_SIZE = 10

function displayDate(value) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return String(value || '-')
  return date.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB'
}
function number(value) { return Number(value || 0).toLocaleString('id-ID') }
function rupiah(value) { return 'Rp ' + number(value) }

export default function JobPerformanceArchivePage() {
  const [draft, setDraft] = useState({ start: '2026-10-22', end: '2026-10-31', status: '', type: '', search: '' })
  const [filters, setFilters] = useState({ start: '2026-10-22', end: '2026-10-31', status: '', type: '', search: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams()
    params.set('page', String(page))
    for (const key of ['start', 'end', 'status', 'type', 'search']) {
      if (filters[key]) params.set(key, filters[key])
    }
    setLoading(true)
    setError('')
    fetch('/api/job-performance/archive?' + params.toString(), { method: 'GET', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}))
        if (!response.ok || !result.success) throw new Error(result.message || 'Gagal mengambil arsip')
        return result
      })
      .then((result) => { if (!controller.signal.aborted) setData(result) })
      .catch((err) => { if (!controller.signal.aborted) { setData(null); setError(err.message || 'Gagal membaca arsip') } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [page, filters.start, filters.end, filters.status, filters.type, filters.search])

  function apply(event) {
    if (event) event.preventDefault()
    if (draft.start && draft.end && draft.start > draft.end) { setError('Start tidak boleh lebih besar dari End'); return }
    setPage(1)
    setFilters({ ...draft, search: draft.search.trim() })
  }
  function allDates() {
    const empty = { start: '', end: '', status: '', type: '', search: '' }
    setDraft(empty)
    setPage(1)
    setFilters(empty)
  }
  const items = data?.items || []
  const pagination = data?.pagination || { page: 1, total_pages: 1, total_jobs: 0, has_prev: false, has_next: false }
  return (
    <div className="min-h-screen bg-slate-100 lg:flex">
      <Sidebar />
      <main className="flex-1 p-4 lg:p-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-black text-slate-900 lg:text-3xl">Arsip Job Performance</h1>
              <p className="mt-1 text-sm text-slate-500">Recovered History · Snapshot ekspor historis, bukan data live.</p>
            </div>
            <Link href="/job-performance" className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-700">Kembali ke Job Performance Live</Link>
          </div>
          <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
            <b>ARSIP HISTORIS — READ ONLY.</b> Job dan status berasal dari ekspor lama; bukan pengiriman aktif. Angka 0 di ekspor belum tentu berarti tidak ada aktivitas. Metrik Delivered/Read dan detail kontak tidak direkonstruksi. Arsip ini tidak bisa memulai background worker, ekspor segmen live, atau mengirim pesan.
          </div>
          {data?.summary ? (
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                ['Kandidat historis', data.summary.archive_records],
                ['Job 22–31 Oktober', data.summary.october_22_31],
                ['Ada ekspor detail lokal', data.summary.with_detail_export]
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-bold text-slate-500">{label}</div><div className="mt-2 text-2xl font-black text-slate-900">{number(value)}</div>
                </div>
              ))}
            </div>
          ) : null}
          <form onSubmit={apply} className="mb-5 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <label className="text-xs font-bold text-slate-500">Start<input type="date" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm" /></label>
              <label className="text-xs font-bold text-slate-500">End<input type="date" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm" /></label>
              <label className="text-xs font-bold text-slate-500">Status<select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"><option value="">Semua</option><option value="done">Done</option><option value="processing">Processing</option><option value="pending">Pending</option><option value="failed">Failed</option></select></label>
              <label className="text-xs font-bold text-slate-500">Type<select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm"><option value="">Semua</option><option value="blast">Blast</option><option value="reminder">Reminder</option></select></label>
              <label className="text-xs font-bold text-slate-500">Cari job<input type="text" maxLength={100} value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm" placeholder="Nama atau Job ID" /></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2"><button type="submit" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">Terapkan Filter</button><button type="button" onClick={allDates} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold">Semua History Arsip</button></div>
          </form>
          {error ? <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
          {loading ? <div className="rounded-2xl bg-white p-5 text-sm text-slate-500">Memuat arsip...</div> : null}
          {!loading && !error ? <p className="mb-4 text-xs text-slate-500">{pagination.total_jobs} job sesuai filter · maksimal {PAGE_SIZE} job per halaman · status adalah snapshot ekspor</p> : null}
          {!loading && !error && !items.length ? <div className="rounded-2xl bg-white p-5 text-sm text-slate-500">Tidak ada job arsip yang cocok dengan filter.</div> : null}
          {!loading && !error ? <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {items.map((job) => <article key={job.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="text-lg font-black text-slate-900">{job.name}</h2><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">SNAPSHOT</span></div>
              <div className="mt-1 text-xs text-slate-500">{displayDate(job.created_at)} · {job.type} · status ekspor: {job.status}</div>
              <div className="mt-1 break-all text-xs text-slate-400">{job.id}</div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[['Target tercatat', number(job.target)], ['Sent tercatat', number(job.sent)], ['Failed tercatat', number(job.failed)], ['Replies tercatat', number(job.replies)]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><div className="text-[11px] text-slate-500">{label}</div><div className="mt-1 text-base font-bold text-slate-900">{value}</div></div>)}
              </div>
              <p className="mt-3 text-xs text-slate-500">Estimasi biaya dari arsip: <b>{rupiah(job.estimated_cost_idr)}</b> · Detail ekspor lokal: {job.has_detail ? 'Tersedia di file privat (tidak online)' : 'Tidak ditemukan'}</p>
              <p className="mt-2 text-[11px] text-amber-800">Tidak ada tombol kirim ulang, buka detail live, atau ekspor kontak.</p>
            </article>)}
          </section> : null}
          {!loading && !error && pagination.total_jobs > 0 ? <div className="mt-5 flex items-center justify-between rounded-2xl bg-white p-4 text-sm text-slate-700">
            <button type="button" disabled={!pagination.has_prev} onClick={() => setPage((p) => p - 1)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold disabled:opacity-40">Sebelumnya</button>
            <span>Halaman {pagination.page} / {pagination.total_pages}</span>
            <button type="button" disabled={!pagination.has_next} onClick={() => setPage((p) => p + 1)} className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white disabled:opacity-40">Berikutnya</button>
          </div> : null}
        </div>
      </main>
    </div>
  )
}
