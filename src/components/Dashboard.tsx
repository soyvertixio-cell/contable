import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  collection, query, onSnapshot,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { Payment, PaymentStatus } from '../types/payment'

/* ── helpers ────────────────────────────────────────────────────────────────── */
const fmt = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n)

function statusLabel(s: PaymentStatus) {
  return s === 'paid' ? 'Pagado' : s === 'pending' ? 'Pendiente' : 'Vencido'
}

const MONTH_LABELS = ['E','F','M','A','M','J','J','A','S','O','N','D']

/* ── Props ─────────────────────────────────────────────────────────────────── */
interface Props {
  selectedMonth: string
  onNewPayment: () => void
}

/* ── Component ─────────────────────────────────────────────────────────────── */
export default function Dashboard({ selectedMonth, onNewPayment }: Props) {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading,  setLoading]  = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  /* Real-time listener for ALL payments (filtering on client for absolute visibility) */
  useEffect(() => {
    setLoading(true)
    const q = query(collection(db, 'payments'))

    const unsub = onSnapshot(q, (snap) => {
      // 1. Map to typed objects
      const allDocs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Payment))
      
      // 2. Definitive Filter Logic:
      // If there IS a search term, we search GLOBALLY (all months)
      // If NOT, we only show the selected month
      const filtered = allDocs.filter(p => {
        if (!searchTerm.trim()) return p.month === selectedMonth
        
        const s = searchTerm.toLowerCase().trim()
        return p.companyName.toLowerCase().includes(s) || 
               p.description.toLowerCase().includes(s) ||
               p.amount.toString().includes(s) ||
               p.date.includes(s) ||
               p.month.includes(s)
      })
      
      // 3. Sort on client
      filtered.sort((a, b) => {
        const da = new Date(a.date).getTime()
        const db_ = new Date(b.date).getTime()
        return db_ - da
      })
      
      setPayments(filtered)
      setLoading(false)
    }, (err) => {
      console.error("Dashboard listener error:", err)
      setLoading(false)
    })
    return unsub
  }, [selectedMonth, searchTerm])

  /* ── Derived metrics ── */
  const total    = payments.reduce((s, p) => s + p.amount, 0)
  const paid     = payments.filter(p => p.status === 'paid')
  const pending  = payments.filter(p => p.status === 'pending')
  const overdue  = payments.filter(p => p.status === 'overdue')
  const paidAmt  = paid.reduce((s, p)  => s + p.amount, 0)
  const pendAmt  = pending.reduce((s, p) => s + p.amount, 0)
  const collectRate = total > 0 ? Math.round((paidAmt / total) * 100) : 0

  /* ── Unique clients ── */
  const uniqueClients = [...new Set(payments.map(p => p.companyName))].length

  /* ── Top clients ── */
  const clientTotals = payments.reduce<Record<string, number>>((acc, p) => {
    acc[p.companyName] = (acc[p.companyName] ?? 0) + p.amount
    return acc
  }, {})
  const topClients = Object.entries(clientTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  const maxClient = topClients[0]?.[1] ?? 1

  /* ── Monthly Chart Logic ── */
  const [monthTotals, setMonthTotals] = useState<number[]>(Array(6).fill(0))

  useEffect(() => {
    // Generate last 6 months keys
    const [year, month] = selectedMonth.split('-').map(Number)
    const months: string[] = []
    for (let i = -5; i <= 0; i++) {
      const d = new Date(year, month - 1 + i, 1)
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
    }

    const q = query(collection(db, 'payments'))

    const unsub = onSnapshot(q, (snap) => {
      const totals = Object.fromEntries(months.map(mm => [mm, 0]))
      snap.docs.forEach(d => {
        const p = d.data() as Payment
        if (totals[p.month] !== undefined) {
          totals[p.month] += p.amount
        }
      })
      setMonthTotals(months.map(mm => totals[mm]))
    }, (err) => {
      console.error("Monthly chart listener error:", err)
    })
    return unsub
  }, [selectedMonth])

  const maxBar = Math.max(...monthTotals, 1)
  const [yearVal, monthVal] = selectedMonth.split('-').map(Number)
  const barLabels = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(yearVal, monthVal - 1 - 5 + i, 1)
    return MONTH_LABELS[d.getMonth()]
  })

  /* ── Company icon colors ── */
  const coColors = ['#4D9EFF','#9B5CF6','#FFB340','#00C896','#FF5C7A','#F97316']
  const coColorBgs = [
    'rgba(77,158,255,0.12)', 'rgba(155,92,246,0.12)', 'rgba(255,179,64,0.12)',
    'rgba(0,200,150,0.1)',   'rgba(255,92,122,0.12)', 'rgba(249,115,22,0.12)',
  ]
  const clientColorMap: Record<string, number> = {}
  let colorIdx = 0
  payments.forEach(p => {
    if (clientColorMap[p.companyName] === undefined) {
      clientColorMap[p.companyName] = colorIdx++ % coColors.length
    }
  })

  const getInitials = (name: string) =>
    name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()

  /* ── Render ── */
  return (
    <div>
      {/* KPI grid */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 14, marginBottom: 24,
      }}>
        <KpiCard
          label="Honorarios del mes"
          value={fmt(total)}
          delta="+12.4% vs mes anterior"
          deltaUp
          accent
        />
        <KpiCard label="Pagos recibidos" value={String(payments.length)} delta={`${paid.length} pagados`} deltaUp />
        <KpiCard
          label="Pendiente de cobro"
          value={fmt(pendAmt + overdue.reduce((s,p) => s+p.amount, 0))}
          delta={`${pending.length + overdue.length} facturas activas`}
          valueColor="var(--color-pending)"
        />
        <KpiCard label="Clientes activos" value={String(uniqueClients)} delta="Este mes" />
      </div>

      {/* Main grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16 }}>

        {/* Payments table */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <span className="card-title" style={{ flex: 1 }}>
              {searchTerm ? `Resultados para "${searchTerm}"` : 'Pagos del mes'}
            </span>
            
            {/* Buscador Global */}
            <div style={{ position: 'relative', width: 220 }}>
              <input
                type="text"
                placeholder="Buscar (Empresa, fecha, glosa...)"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{
                  width: '100%', padding: '8px 12px', paddingLeft: 34,
                  borderRadius: 'var(--radius-sm)', border: '0.5px solid var(--border)',
                  background: 'rgba(255,255,255,0.03)', fontSize: 12.5, outline: 'none',
                  transition: 'border var(--transition-base)',
                  boxShadow: 'var(--shadow-sm)',
                }}
                onFocus={e => (e.target.style.borderColor = 'var(--emerald)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border)')}
              />
              <svg 
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }} 
                width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
              </svg>
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')}
                  style={{ 
                    position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: 'var(--text-tertiary)', 
                    cursor: 'pointer', padding: 4 
                  }}
                >
                  <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path d="M18 6L6 18M6 6l12 12"/>
                  </svg>
                </button>
              )}
            </div>

            <button className="card-action" onClick={onNewPayment}>+ Nuevo pago</button>
          </div>

          {loading ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
              Cargando pagos...
            </div>
          ) : payments.length === 0 ? (
            <div style={{ padding: '48px 20px', textAlign: 'center' }}>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
                No hay pagos registrados este mes
              </p>
              <button className="btn-primary" onClick={onNewPayment}>Agregar primer pago</button>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Empresa','Monto','Fecha','Estado','Comp.'].map(h => (
                    <th key={h} style={{
                      textAlign: 'left', fontSize: 11, fontWeight: 500,
                      color: 'var(--text-tertiary)', letterSpacing: '0.5px',
                      textTransform: 'uppercase', padding: '12px 20px',
                      borderBottom: '0.5px solid var(--border)',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payments.map((p, i) => {
                  const ci = clientColorMap[p.companyName] ?? 0
                  return (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={e => {
                        Array.from(e.currentTarget.cells).forEach(td => {
                          td.style.background = 'var(--bg-surface)'
                        })
                      }}
                      onMouseLeave={e => {
                        Array.from(e.currentTarget.cells).forEach(td => {
                          td.style.background = 'transparent'
                        })
                      }}
                    >
                      <td style={{ padding: '14px 20px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{
                            width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                            background: coColorBgs[ci], color: coColors[ci],
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 11, fontWeight: 700,
                          }}>
                            {getInitials(p.companyName)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 500, fontSize: 13.5 }}>{p.companyName}</div>
                            {p.description && (
                              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {p.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '14px 20px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' }}>
                        <span style={{
                          fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 14,
                        }}>{fmt(p.amount)}</span>
                      </td>
                      <td style={{ padding: '14px 20px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' }}>
                        <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                          {new Date(p.date + 'T00:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginTop: 2 }}>
                          Periodo: {p.month}
                        </div>
                      </td>
                      <td style={{ padding: '14px 20px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' }}>
                        <span className={`badge badge--${p.status}`}>
                          <span className="badge-dot" />
                          {statusLabel(p.status)}
                        </span>
                      </td>
                      <td style={{ padding: '14px 20px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' }}>
                        {p.imageUrl ? (
                          <a href={p.imageUrl} target="_blank" rel="noopener noreferrer"
                            style={{
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              width: 32, height: 24, borderRadius: 5,
                              background: 'var(--emerald-light)', color: 'var(--emerald)',
                              fontSize: 10, fontWeight: 600, textDecoration: 'none',
                            }}>IMG</a>
                        ) : (
                          <div style={{
                            width: 32, height: 24, borderRadius: 5, display: 'flex',
                            alignItems: 'center', justifyContent: 'center',
                            background: 'var(--bg-surface)', color: 'var(--text-tertiary)',
                            fontSize: 11,
                          }}>—</div>
                        )}
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Right panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Mini bar chart */}
          <div className="card">
            <div style={{ padding: '18px 20px' }}>
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16,
              }}>
                <span className="card-title">Tendencia mensual</span>
              </div>
              <div style={{ height: 72, display: 'flex', alignItems: 'flex-end', gap: 5 }}>
                {monthTotals.map((val, i) => {
                  const isLast = i === monthTotals.length - 1
                  const pct = Math.max((val / maxBar) * 100, 4)
                  return (
                    <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${pct}%` }}
                        transition={{ delay: i * 0.06, duration: 0.4, ease: 'easeOut' }}
                        style={{
                          width: '100%', borderRadius: '4px 4px 0 0',
                          background: isLast ? 'var(--emerald)' : `rgba(0,200,150,${0.2 + i * 0.04})`,
                        }}
                      />
                      <span style={{
                        fontSize: 10, color: isLast ? 'var(--emerald)' : 'var(--text-tertiary)',
                        fontWeight: isLast ? 600 : 400,
                      }}>{barLabels[i]}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Top clients */}
          <div className="card">
            <div style={{ padding: '18px 20px' }}>
              <div style={{
                fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)',
                textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 14,
              }}>Top clientes</div>
              {topClients.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Sin datos este mes</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {topClients.map(([name, amount]) => (
                    <div key={name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 500 }}>{name}</span>
                        <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{fmt(amount)}</span>
                      </div>
                      <div style={{ height: 4, background: 'var(--bg-surface-hover)', borderRadius: 4, overflow: 'hidden' }}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(amount / maxClient) * 100}%` }}
                          transition={{ duration: 0.5, ease: 'easeOut' }}
                          style={{ height: '100%', background: 'var(--emerald)', borderRadius: 4 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Collection rate */}
          <div className="card">
            <div style={{ padding: '18px 20px' }}>
              <div style={{
                fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)',
                textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 14,
              }}>Tasa de cobro</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{
                    fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700,
                    color: collectRate >= 70 ? 'var(--emerald)' : collectRate >= 40 ? 'var(--color-pending)' : 'var(--color-overdue)',
                    letterSpacing: '-0.8px',
                  }}>{collectRate}%</span>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {fmt(paidAmt)} cobrado
                  </span>
                </div>
                <div style={{ height: 5, background: 'var(--bg-surface-hover)', borderRadius: 4, overflow: 'hidden' }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${collectRate}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                    style={{
                      height: '100%', borderRadius: 4,
                      background: collectRate >= 70 ? 'var(--emerald)' : collectRate >= 40 ? 'var(--color-pending)' : 'var(--color-overdue)',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-tertiary)' }}>
                  <span>{fmt(paidAmt)} cobrado</span>
                  <span>{fmt(pendAmt)} pendiente</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}

/* ── KPI Card ── */
interface KpiCardProps {
  label: string
  value: string
  delta?: string
  deltaUp?: boolean
  accent?: boolean
  valueColor?: string
}

function KpiCard({ label, value, delta, deltaUp, accent, valueColor }: KpiCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      style={{
        background: 'var(--bg-glass)',
        border: `0.5px solid ${accent ? 'var(--emerald-border)' : 'var(--border)'}`,
        borderRadius: 'var(--radius-lg)',
        padding: '20px 20px 18px',
        position: 'relative', overflow: 'hidden',
        cursor: 'default',
        transition: 'transform var(--transition-base)',
      }}
      whileHover={{ y: -2 }}
    >
      {accent && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: 2,
          background: 'var(--emerald)',
        }} />
      )}
      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
        {label}
      </div>
      <div style={{
        fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700,
        letterSpacing: '-0.8px', margin: '8px 0 6px', lineHeight: 1,
        color: valueColor ?? (accent ? 'var(--emerald)' : 'var(--text-primary)'),
      }}>
        {value}
      </div>
      {delta && (
        <div style={{
          fontSize: 12, display: 'flex', alignItems: 'center', gap: 4,
          color: deltaUp === true ? 'var(--emerald)' : deltaUp === false ? 'var(--color-overdue)' : 'var(--text-secondary)',
        }}>
          {deltaUp === true && (
            <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <polyline points="18 15 12 9 6 15"/>
            </svg>
          )}
          {delta}
        </div>
      )}
    </motion.div>
  )
}
