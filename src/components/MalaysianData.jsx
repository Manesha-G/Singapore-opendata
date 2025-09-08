import { useEffect, useMemo, useState } from 'react'

function Kpi({ label, value, subtext }) {
  return (
    <div className="card" style={{ textAlign: 'left' }}>
      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
      {subtext && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 6 }}>{subtext}</div>}
    </div>
  )
}

function MalaysianData() {
  const [dataset, setDataset] = useState([])
  const [dataType, setDataType] = useState('epf') // 'epf' | 'population' | 'weather'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchMalaysiaData = async () => {
      try {
        // Try primary JSON API: EPF dividend
        const response = await fetch('https://api.data.gov.my/finance/epf_dividend')
        if (response.ok) {
          const data = await response.json()
          const rows = Array.isArray(data) ? data : (data ? [data] : [])
          if (rows.length) {
            setDataset(rows)
            setDataType('epf')
            return
          }
        }
        // Fallback 1: DOSM population CSV via Vite proxy (avoids CORS)
        const csvRes = await fetch('/dosm-pop/population/population_malaysia.csv')
        if (csvRes.ok) {
          const text = await csvRes.text()
          // Lightweight CSV parse (no dependency): split by newline and comma
          const lines = text.split(/\r?\n/).filter(Boolean)
          const headers = lines.shift().split(',').map(h => h.trim().toLowerCase())
          const yearIdx = headers.findIndex(h => ['year','tahun'].includes(h))
          const totalIdx = headers.findIndex(h => ['total','population','pop_total','total population'].includes(h))
          const rows = lines.map(line => {
            const cols = line.split(',')
            return { year: cols[yearIdx], total: Number(cols[totalIdx]) }
          }).filter(r => r.year && !Number.isNaN(r.total))
          if (rows.length) {
            setDataset(rows)
            setDataType('population')
            return
          }
        }
        // Fallback 2: Malaysia Fuel Prices CSV (weekly) via proxy
        const fuelRes = await fetch('/my-fuel/commodities/fuelprice.csv')
        if (fuelRes.ok) {
          const text2 = await fuelRes.text()
          const lines2 = text2.split(/\r?\n/).filter(Boolean)
          const headers2 = lines2.shift().split(',').map(h => h.trim().toLowerCase())
          const idx = {
            date: headers2.indexOf('date'),
            ron95: headers2.indexOf('ron95'),
            ron97: headers2.indexOf('ron97'),
            diesel_p: headers2.indexOf('diesel_peninsular'),
            diesel_e: headers2.indexOf('diesel_east')
          }
          const rows2 = lines2.map(line => {
            const cols = line.split(',')
            return {
              date: cols[idx.date],
              ron95: cols[idx.ron95],
              ron97: cols[idx.ron97],
              diesel_peninsular: cols[idx.diesel_p],
              diesel_east: cols[idx.diesel_e]
            }
          }).filter(r => r.date)
          if (rows2.length) {
            setDataset(rows2)
            setDataType('fuel')
            return
          }
        }
        // Fallback 3: Kuala Lumpur weather via Open-Meteo (no key, CORS OK)
        const lat = 3.139; const lon = 101.6869
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&forecast_days=1&timezone=auto`
        const wRes = await fetch(weatherUrl)
        if (!wRes.ok) throw new Error(`HTTP ${wRes.status}`)
        const w = await wRes.json()
        const current = w?.current
        const hourly = w?.hourly
        const rows = hourly && hourly.time ? hourly.time.slice(0, 12).map((t, i) => ({
          time: t,
          temp: hourly.temperature_2m?.[i],
          code: hourly.weather_code?.[i]
        })) : []
        setDataset([{ current, rows }])
        setDataType('weather')
      } catch (err) {
        setError(err.message || 'Failed to fetch Malaysian data')
      } finally {
        setLoading(false)
      }
    }

    fetchMalaysiaData()
  }, [])

  const metrics = useMemo(() => {
    if (!dataset.length) return { latestYear: '—', p2: '—', p3: '—' }
    const sorted = dataType === 'fuel' ? [...dataset].sort((a, b) => new Date(b.date) - new Date(a.date)) : [...dataset].sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0))
    const latest = sorted[0]
    const latestYear = dataType === 'fuel' ? (latest?.date ?? '—') : (latest?.year ?? '—')
    if (dataType === 'epf') {
      const latestDividend = latest?.dividend_rate ?? latest?.dividend ?? latest?.rate ?? '—'
      const last5 = sorted.slice(0, 5)
      const nums = last5.map(r => parseFloat(r.dividend_rate ?? r.dividend ?? r.rate)).filter(n => !isNaN(n))
      const avg = nums.length ? (nums.reduce((s, n) => s + n, 0) / nums.length) : null
      return { latestYear, p2: latestDividend !== '—' ? `${latestDividend}%` : '—', p3: avg !== null ? `${avg.toFixed(2)}%` : '—' }
    }
    if (dataType === 'weather') {
      const cur = dataset[0]?.current || {}
      const temp = cur.temperature_2m
      const wind = cur.wind_speed_10m
      return { latestYear: 'Now', p2: temp != null ? `${Math.round(temp)}°C` : '—', p3: wind != null ? `${Math.round(wind)} km/h` : '—' }
    }
    if (dataType === 'fuel') {
      return { latestYear, p2: `RON95 RM ${latest.ron95}`, p3: `RON97 RM ${latest.ron97}` }
    }
    // population
    const latestPopulation = latest?.total ?? '—'
    const last5 = sorted.slice(0, 5)
    const nums = last5.map(r => Number(r.total)).filter(n => !isNaN(n))
    const avg = nums.length ? Math.round(nums.reduce((s, n) => s + n, 0) / nums.length) : null
    return { latestYear, p2: latestPopulation !== '—' ? Number(latestPopulation).toLocaleString() : '—', p3: avg !== null ? avg.toLocaleString() : '—' }
  }, [dataset, dataType])

  if (loading) return <p>Loading data from Malaysia...</p>
  if (error) return <p>Error: {error}</p>
  if (!dataset.length) return <p>No data available.</p>

  const sorted = dataType === 'weather' ? dataset : [...dataset].sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0))
  const recent = dataType === 'weather' ? (dataset[0]?.rows || []) : sorted.slice(0, 10)

  return (
    <div>
      <h2 className="title">Malaysia • {dataType === 'epf' ? 'EPF Dividend' : dataType === 'population' ? 'Population' : dataType === 'fuel' ? 'Fuel Prices' : 'Kuala Lumpur Weather'}</h2>
      <div className="grid grid-auto-fit-220 grid-gap-24" style={{ marginBottom: 16 }}>
        <Kpi label={dataType === 'weather' ? 'Time' : 'Latest Year'} value={metrics.latestYear} subtext={dataType === 'weather' ? 'Local time' : 'Most recent record'} />
        {dataType === 'epf' ? (
          <>
            <Kpi label="Latest Dividend" value={metrics.p2} subtext="EPF dataset" />
            <Kpi label="5-Year Avg" value={metrics.p3} subtext="Average dividend" />
          </>
        ) : dataType === 'population' ? (
          <>
            <Kpi label="Latest Population" value={metrics.p2} subtext="DOSM dataset" />
            <Kpi label="5-Year Avg" value={metrics.p3} subtext="Average population" />
          </>
        ) : dataType === 'fuel' ? (
          <>
            <Kpi label="RON95" value={metrics.p2} subtext="Latest weekly" />
            <Kpi label="RON97" value={metrics.p3} subtext="Latest weekly" />
          </>
        ) : (
          <>
            <Kpi label="Temperature" value={metrics.p2} subtext="Current" />
            <Kpi label="Wind" value={metrics.p3} subtext="Current" />
          </>
        )}
      </div>

      {dataType === 'weather' ? (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Today (hourly)</h3>
          </div>
          <div className="grid grid-auto-fit-320" style={{ gap: 12 }}>
            {recent.map((r, i) => (
              <div key={i} className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: 12 }}>{new Date(r.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{Math.round(r.temp)}°C</div>
                <div className="muted" style={{ fontSize: 12 }}>Code {r.code}</div>
              </div>
            ))}
          </div>
        </div>
      ) : dataType === 'fuel' ? (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Week</th>
                <th>RON95</th>
                <th>RON97</th>
                <th>Diesel (Peninsular)</th>
                <th>Diesel (East)</th>
              </tr>
            </thead>
            <tbody>
              {recent.slice(0, 12).map((row, idx) => (
                <tr key={idx}>
                  <td>{row.date}</td>
                  <td>RM {row.ron95}</td>
                  <td>RM {row.ron97}</td>
                  <td>RM {row.diesel_peninsular}</td>
                  <td>RM {row.diesel_east}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Year</th>
                {dataType === 'epf' ? <th>Dividend Rate</th> : <th>Population</th>}
                {dataType === 'epf' ? <th>Notes</th> : null}
              </tr>
            </thead>
            <tbody>
              {recent.map((row, idx) => (
                <tr key={idx}>
                  <td>{row.year ?? '-'}</td>
                  {dataType === 'epf' ? (
                    <>
                      <td>{(row.dividend_rate ?? row.dividend ?? row.rate) ? `${row.dividend_rate ?? row.dividend ?? row.rate}%` : '-'}</td>
                      <td className="muted">{row.notes ?? row.remark ?? '-'}</td>
                    </>
                  ) : (
                    <td>{row.total != null ? Number(row.total).toLocaleString() : '-'}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p style={{ marginTop: 16, fontSize: 12, color: '#555' }}>
        Data and information subject to the Terms of Use for Government Open Data Malaysia 1.0. Source: data.gov.my
      </p>
    </div>
  )
}

export default MalaysianData


