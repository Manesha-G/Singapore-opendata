import { useEffect, useState } from 'react'

// API Configuration - Replace with your actual API keys
const LTA_API_KEY = import.meta.env.VITE_LTA_API_KEY || 'dV7bFbMgQQyYpyWbzuH5Wg=='
const ONEMAP_API_TOKEN = import.meta.env.VITE_ONEMAP_API_TOKEN || 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjo4NTU2LCJmb3JldmVyIjpmYWxzZSwiaXNzIjoiT25lTWFwIiwiaWF0IjoxNzU2NTY4OTgyLCJuYmYiOjE3NTY1Njg5ODIsImV4cCI6MTc1NjgyODE4MiwianRpIjoiMTZkNzBkMmEtMTQ3Ni00MzNjLWFjMjQtM2IxNzgxZjcxZGFmIn0.MYzstj3E-aDflg-t4EuNH7fVUT5hdHEKcb6ozaomQCJAOVngOK09CM9MLpLBe7z2kDjeYrhmPEgEB1IA3Ik3OHLyZ8Z3GypfBug3mvI0-5dsdxTIx-QtJEuekHn_JLRNnEzz4nHrZIC2hxy5LVvBI5bJW0E0EqrkwcLYR66_n9eQ3a1J1cYElPSGUFJKp8flcxpX7Bxh3LkoQjKi-GrMOzvvY7gdPqjEDfgt4XwRPrLpBf6RtorMbUK-Utp1N8s3GazX-YVWn1pvD6lf_mLHHBWFHUAhtplKWlO7eQovPMqRUQEZBSOFc6iviQkgjp3yg1T3suhWycPsG_17wt4i5w'

const LTA_TRAFFIC_IMAGES_URL = 'https://api.data.gov.sg/v1/transport/traffic-images'
const ONEMAP_REVERSE_GEOCODE_URL = 'https://developers.onemap.sg/commonapi/revgeocode'

function TrafficCameras() {
  const [cameraData, setCameraData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [geocodingProgress, setGeocodingProgress] = useState('')

  // Function to reverse geocode a single camera location
  const reverseGeocodeLocation = async (latitude, longitude) => {
    try {
      // OneMap public reverse geocode parameters
      // buffer (meters), addressType=All, otherFeatures=N; returns GeocodeInfo array
      const geocodeUrl = `${ONEMAP_REVERSE_GEOCODE_URL}?location=${latitude},${longitude}&buffer=25&addressType=All&otherFeatures=N` 
      console.log('Geocoding URL:', geocodeUrl)
      
      const response = await fetch(geocodeUrl)
      console.log('OneMap response status:', response.status)
      
      if (!response.ok) {
        const errorText = await response.text()
        console.error('OneMap API error response:', errorText)
        throw new Error(`OneMap API error: ${response.status} - ${errorText}`)
      }
      
      const data = await response.json()
      console.log('OneMap response data:', data)
      
      if (Array.isArray(data.GeocodeInfo) && data.GeocodeInfo.length > 0) {
        const info = data.GeocodeInfo[0]
        // Build a human-readable label from available fields
        const parts = []
        if (info.BUILDINGNAME) parts.push(info.BUILDINGNAME)
        if (info.ROAD) parts.push(info.ROAD)
        if (info.ADDRESS) parts.push(info.ADDRESS)
        if (info.POSTALCODE) parts.push(`S(${info.POSTALCODE})`)
        const label = parts.join(', ').trim()
        return label || 'Unknown Location'
      }
      
      return 'Unknown Location'
    } catch (error) {
      console.error('Reverse geocoding error:', error)
      return 'Location Unavailable'
    }
  }

  // Function to fetch and process camera data with reverse geocoding
  const fetchTrafficDataWithGeocoding = async () => {
    try {
      setLoading(true)
      setError('')
      
      // Step 1: Fetch camera data from LTA
      console.log('Fetching from LTA API:', LTA_TRAFFIC_IMAGES_URL)
      console.log('Using API key:', LTA_API_KEY)
      
      const ltaResponse = await fetch(LTA_TRAFFIC_IMAGES_URL)
      
      console.log('LTA Response status:', ltaResponse.status)
      
      if (!ltaResponse.ok) {
        const errorText = await ltaResponse.text()
        console.error('LTA API error response:', errorText)
        throw new Error(`LTA API error: ${ltaResponse.status} - ${errorText}`)
      }
      
      const ltaData = await ltaResponse.json()
      const cameras = ltaData?.items?.[0]?.cameras || []
      
      if (cameras.length === 0) {
        throw new Error('No camera data available')
      }

      setGeocodingProgress(`Processing ${cameras.length} cameras...`)
      
      // Step 2: Reverse geocode each camera location
      const geocodedCameras = await Promise.all(
        cameras.map(async (camera, index) => {
          setGeocodingProgress(`Processing camera ${index + 1} of ${cameras.length}...`)
          
          let areaName = 'Location Unavailable'
          if (camera.location && camera.location.latitude && camera.location.longitude) {
            areaName = await reverseGeocodeLocation(
              camera.location.latitude, 
              camera.location.longitude
            )
          }
          
          return {
            ...camera,
            areaName
          }
        })
      )
      
      setCameraData(geocodedCameras)
      setGeocodingProgress('')
      
    } catch (err) {
      console.error('Full error details:', err)
      console.error('Error stack:', err.stack)
      setError(err.message || 'Failed to fetch traffic data')
      setGeocodingProgress('')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Test basic fetch functionality first
    const testFetch = async () => {
      try {
        console.log('Testing basic fetch functionality...')
        const testResponse = await fetch('https://httpbin.org/get')
        console.log('Test fetch successful:', testResponse.status)
      } catch (error) {
        console.error('Test fetch failed:', error)
      }
    }
    
    // Test LTA API directly
    const testLTA = async () => {
      try {
        console.log('Testing LTA API directly...')
        const testResponse = await fetch(LTA_TRAFFIC_IMAGES_URL)
        console.log('LTA test response status:', testResponse.status)
        if (testResponse.ok) {
          const testData = await testResponse.json()
          console.log('LTA test data received:', testData?.items?.[0]?.cameras?.length || 0, 'cameras')
        }
      } catch (error) {
        console.error('LTA test failed:', error)
      }
    }
    
    testFetch()
    testLTA()
    fetchTrafficDataWithGeocoding()
  }, [])

  if (loading) {
    return (
      <div>
        <h2 className="title">Singapore Traffic Cameras</h2>
        <p>Loading traffic data...</p>
        {geocodingProgress && <p style={{ fontSize: 14, color: '#666' }}>{geocodingProgress}</p>}
      </div>
    )
  }
  
  if (error) return (
    <div>
      <h2 className="title">Singapore Traffic Cameras</h2>
      <div style={{ padding: '20px', backgroundColor: '#fee2e2', border: '1px solid #ef4444', borderRadius: '8px', margin: '20px 0' }}>
        <h3 style={{ color: '#dc2626', margin: '0 0 10px 0' }}>Error Loading Traffic Data</h3>
        <p style={{ color: '#991b1b', margin: '0 0 10px 0' }}><strong>Error:</strong> {error}</p>
        <p style={{ color: '#991b1b', fontSize: '14px' }}>
          Please check your API keys and internet connection. Open the browser console (F12) for more details.
        </p>
        <button 
          onClick={() => window.location.reload()} 
          style={{ 
            backgroundColor: '#dc2626', 
            color: 'white', 
            border: 'none', 
            padding: '8px 16px', 
            borderRadius: '4px', 
            cursor: 'pointer' 
          }}
        >
          Retry
        </button>
      </div>
    </div>
  )
  if (!cameraData.length) return <p>No traffic data available.</p>

  return (
    <div>
      <h2 className="title">Singapore Traffic Cameras</h2>
      <div className="grid grid-gap-24 section" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        <div className="section-header" style={{ gridColumn: '1 / -1' }}>
          <h3 className="section-title">Live Cameras</h3>
        </div>
        <div className="divider" style={{ gridColumn: '1 / -1' }}></div>
        {cameraData.map((camera) => (
          <div key={camera.camera_id} className="card card-accent">
            <img src={camera.image} alt={`Traffic at ${camera.areaName || camera.camera_id}`} className="img-hover" />
            <div style={{ marginTop: 8, fontSize: 14 }}>
              <div className="badge">ID {camera.camera_id}</div>
              {camera.areaName && (
                <div style={{ marginTop: 4, fontWeight: 'bold', color: '#2563eb' }}>
                  📍 {camera.areaName}
                </div>
              )}
              {camera.location && (
                <div style={{ marginTop: 2, fontSize: 12, color: '#666' }}>
                  <strong>Coordinates:</strong> {camera.location.latitude.toFixed(6)}, {camera.location.longitude.toFixed(6)}
                </div>
              )}
              {camera.timestamp && (
                <div style={{ marginTop: 2, fontSize: 12, color: '#666' }}>
                  <strong>Updated:</strong> {new Date(camera.timestamp).toLocaleString()}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16, fontSize: 12, color: '#555' }}>
        <p>Data from Singapore Government open data (Data.gov.sg). Subject to Singapore Open Data Licence v1.0.</p>
        <p>Location data provided by OneMap (Singapore Land Authority).</p>
      </div>
    </div>
  )
}

export default TrafficCameras


