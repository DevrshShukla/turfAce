import { useState, useEffect } from 'react';

export function useGeolocation() {
  const [state, setState] = useState({
    lat: null, 
    lng: null, 
    error: null, 
    loading: true,
  });

  useEffect(() => {
    if (!navigator.geolocation) {
      setState({ lat: null, lng: null, error: 'NOT_SUPPORTED', loading: false });
      return;
    }

    // Using getCurrentPosition first for rapid result, 
    // and then watchPosition optionally if we want continuous tracking.
    // The PRD specifies watchPosition logic for real-time updates.
    
    // Quick cache check from sessionStorage (helps across reloads)
    try {
        const stored = sessionStorage.getItem('turface_geo');
        if (stored) {
            const parsed = JSON.parse(stored);
            // If location is fresh within last 1 hour
            if (Date.now() - parsed.timestamp < 3600000) {
                setState({ lat: parsed.lat, lng: parsed.lng, error: null, loading: false });
            }
        }
    } catch {}

    const id = navigator.geolocation.watchPosition(
      (pos) => {
          const newLat = pos.coords.latitude;
          const newLng = pos.coords.longitude;
          
          setState({ 
              lat: newLat, 
              lng: newLng,
              error: null, 
              loading: false 
          });
          
          try {
              sessionStorage.setItem('turface_geo', JSON.stringify({
                  lat: newLat,
                  lng: newLng,
                  timestamp: Date.now()
              }));
          } catch {}
      },
      (err) => setState({ lat: null, lng: null, error: err.code, loading: false }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );

    return () => navigator.geolocation.clearWatch(id);
  }, []);

  return state;
}
