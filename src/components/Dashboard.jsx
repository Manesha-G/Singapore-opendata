import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

function StatCard({ label, value, subtext }) {
  return (
    <div className="card kpi">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {subtext && <div className="subtext">{subtext}</div>}
    </div>
  )
}

function PreviewCard({ title, children, to }) {
  return (
    <div className="card" style={{ textAlign: 'left' }}>
      <div className="card-header">
        <h3 className="card-title">{title}</h3>
        <Link to={to} className="btn btn-outline">Open</Link>
      </div>
      {children}
    </div>
  )
}

function Dashboard() {
  const [sg, setSg] = useState({ loading: true, error: '', cameras: [] })
  const [my, setMy] = useState({ loading: true, error: '', type: '', data: null })

  useEffect(() => {
    const controller = new AbortController()

    const fetchSG = async () => {
      try {
        const res = await fetch('https://api.data.gov.sg/v1/transport/traffic-images', { signal: controller.signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = await res.json()
        setSg({ loading: false, error: '', cameras: json?.items?.[0]?.cameras || [] })
      } catch (err) {
        if (err.name === 'AbortError') return
        setSg({ loading: false, error: err.message || 'Failed to fetch', cameras: [] })
      }
    }

    const fetchMY = async () => {
      try {
        // Try EPF dividend JSON first
        const res = await fetch('https://api.data.gov.my/finance/epf_dividend', { signal: controller.signal })
        if (res.ok) {
          const json = await res.json()
          if ((Array.isArray(json) && json.length) || json) {
            setMy({ loading: false, error: '', type: 'epf', data: json })
            return
          }
        }
        // Fuel CSV via proxy
        const fuelRes = await fetch('/my-fuel/commodities/fuelprice.csv', { signal: controller.signal })
        if (fuelRes.ok) {
          const text = await fuelRes.text()
          const lines = text.split(/\r?\n/).filter(Boolean)
          const headers = lines.shift().split(',').map(h => h.trim().toLowerCase())
          const idx = {
            date: headers.indexOf('date'),
            ron95: headers.indexOf('ron95'),
            ron97: headers.indexOf('ron97'),
            diesel_p: headers.indexOf('diesel_peninsular'),
            diesel_e: headers.indexOf('diesel_east')
          }
          const rows = lines.map(line => {
            const cols = line.split(',')
            return {
              date: cols[idx.date],
              ron95: cols[idx.ron95],
              ron97: cols[idx.ron97],
              diesel_peninsular: cols[idx.diesel_p],
              diesel_east: cols[idx.diesel_e]
            }
          }).filter(r => r.date)
          if (rows.length) {
            setMy({ loading: false, error: '', type: 'fuel', data: rows })
            return
          }
        }
        // Population CSV via proxy
        const popRes = await fetch('/dosm-pop/population/population_malaysia.csv', { signal: controller.signal })
        if (popRes.ok) {
          const text = await popRes.text()
          const lines = text.split(/\r?\n/).filter(Boolean)
          const headers = lines.shift().split(',').map(h => h.trim().toLowerCase())
          const yearIdx = headers.findIndex(h => ['year','tahun'].includes(h))
          const totalIdx = headers.findIndex(h => ['total','population','pop_total','total population'].includes(h))
          const rows = lines.map(line => {
            const cols = line.split(',')
            return { year: cols[yearIdx], total: Number(cols[totalIdx]) }
          }).filter(r => r.year && !Number.isNaN(r.total))
          if (rows.length) {
            setMy({ loading: false, error: '', type: 'population', data: rows })
            return
          }
        }
        // Weather fallback (Kuala Lumpur)
        const lat = 3.139; const lon = 101.6869
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&forecast_days=1&timezone=auto`
        const wRes = await fetch(weatherUrl, { signal: controller.signal })
        if (!wRes.ok) throw new Error(`HTTP ${wRes.status}`)
        const w = await wRes.json()
        const current = w?.current
        const hourly = w?.hourly
        const rows = hourly && hourly.time ? hourly.time.slice(0, 6).map((t, i) => ({
          time: t,
          temp: hourly.temperature_2m?.[i],
          code: hourly.weather_code?.[i]
        })) : []
        setMy({ loading: false, error: '', type: 'weather', data: { current, rows } })
      } catch (err) {
        if (err.name === 'AbortError') return
        setMy({ loading: false, error: err.message || 'Failed to fetch', type: '', data: null })
      }
    }

    fetchSG()
    fetchMY()
    return () => controller.abort()
  }, [])

  const kpis = useMemo(() => {
    const cameraCount = sg.cameras.length
    const latestTimestamp = sg.cameras.length ? new Date(sg.cameras[0].timestamp).toLocaleString() : '—'
    const myRecords = my.type === 'weather' ? (my.data?.rows?.length || 0) : Array.isArray(my.data) ? my.data.length : (my.data ? 1 : 0)
    // Derive Malaysia latest metric by type
    let myLatest = '—'
    if (my.type === 'epf' && Array.isArray(my.data) && my.data.length) {
      const sorted = [...my.data].sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0))
      const latest = sorted[0]
      const rate = latest?.dividend_rate ?? latest?.dividend ?? latest?.rate
      if (rate !== undefined) myLatest = `${rate}%`
    } else if (my.type === 'population' && Array.isArray(my.data) && my.data.length) {
      const sorted = [...my.data].sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0))
      const latest = sorted[0]
      if (latest?.total !== undefined) myLatest = Number(latest.total).toLocaleString()
    } else if (my.type === 'fuel' && Array.isArray(my.data) && my.data.length) {
      const sorted = [...my.data].sort((a, b) => new Date(b.date) - new Date(a.date))
      const latest = sorted[0]
      if (latest?.ron95 !== undefined) myLatest = `RON95 RM ${latest.ron95}`
    } else if (my.type === 'weather' && my.data?.current) {
      const temp = my.data.current.temperature_2m
      if (temp != null) myLatest = `${Math.round(temp)}°C`
    }
    return { cameraCount, latestTimestamp, myRecords, myLatest }
  }, [sg.cameras, my.data, my.type])

  return (
    <div className="grid" style={{ gap: 16 }}>
      <section className="hero" style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.10), rgba(14,165,233,0.10))' }}>
        <h2 className="title">Government Open Data Dashboard</h2>
        <div className="subtitle">Live snapshots from Singapore and Malaysia open data portals.</div>
        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/singapore" className="btn">View Singapore</Link>
          <Link to="/malaysia" className="btn btn-outline">View Malaysia</Link>
        </div>
      </section>
      <section className="grid grid-auto-fit-220">
        <StatCard label="SG Cameras" value={sg.loading ? '…' : kpis.cameraCount} subtext={sg.error || 'Live traffic cameras'} />
        <StatCard label="SG Last Update" value={sg.loading ? '…' : kpis.latestTimestamp} subtext={sg.error || 'From Data.gov.sg'} />
        <StatCard label="MY Records" value={my.loading ? '…' : kpis.myRecords} subtext={my.error || (my.type || 'MY dataset')} />
        <StatCard label="MY Latest" value={my.loading ? '…' : kpis.myLatest} subtext={my.error || 'Most recent'} />
      </section>

      <section className="grid section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16 }}>
        <div className="card card-accent purple" style={{ textAlign: 'left' }}>
          <div className="card-header">
            <h3 className="card-title">Singapore</h3>
            <Link to="/singapore" className="btn btn-outline">Open</Link>
          </div>
          {sg.loading && <div>Loading…</div>}
          {!sg.loading && !sg.cameras.length && <div>No cameras available.</div>}
          {!sg.loading && !!sg.cameras.length && (
            <div className="grid grid-cols-3" style={{ gap: 8 }}>
              {sg.cameras.slice(0, 6).map((cam) => (
                <img key={cam.camera_id} src={cam.image} alt={cam.camera_id} className="img-hover" style={{ height: 80, objectFit: 'cover' }} />
              ))}
            </div>
          )}
          <div className="subtitle" style={{ marginTop: 8 }}>Cameras: {sg.cameras.length || '—'} • Last: {sg.cameras.length ? new Date(sg.cameras[0].timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</div>
        </div>

        <div className="card card-accent green" style={{ textAlign: 'left' }}>
          <div className="card-header">
            <h3 className="card-title">Malaysia</h3>
            <Link to="/malaysia" className="btn btn-outline">Open</Link>
          </div>
          {my.loading && <div>Loading…</div>}
          {!my.loading && !my.data && <div>No data available.</div>}
          {!my.loading && my.data && (
            my.type === 'epf' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
                <div className="kpi"><div className="label">Latest Year</div><div className="value">{(() => { const s=[...my.data].sort((a,b)=>(parseInt(b.year)||0)-(parseInt(a.year)||0)); return s[0]?.year ?? '—' })()}</div></div>
                <div className="kpi"><div className="label">Dividend</div><div className="value">{(() => { const s=[...my.data].sort((a,b)=>(parseInt(b.year)||0)-(parseInt(a.year)||0)); const l=s[0]; const r=l?.dividend_rate ?? l?.dividend ?? l?.rate; return r!=null?`${r}%`:'—' })()}</div></div>
              </div>
            ) : my.type === 'population' ? (
              <div className="kpi"><div className="label">Latest Population</div><div className="value">{Number(my.data[0]?.total).toLocaleString()}</div></div>
            ) : my.type === 'fuel' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
                <div className="kpi"><div className="label">Week</div><div className="value">{my.data[0]?.date || '—'}</div></div>
                <div className="kpi"><div className="label">RON95</div><div className="value">RM {my.data[0]?.ron95}</div></div>
              </div>
            ) : (
              <div className="kpi"><div className="label">Now</div><div className="value">{my.data?.current?.temperature_2m != null ? `${Math.round(my.data.current.temperature_2m)}°C` : '—'}</div></div>
            )
          )}
          <div className="subtitle" style={{ marginTop: 8 }}>Source: {my.type === 'epf' ? 'data.gov.my' : my.type === 'population' ? 'DOSM' : my.type === 'fuel' ? 'data.gov.my' : 'Open‑Meteo'}</div>
        </div>
      </section>
    </div>
  )
}

export default Dashboard


