import { useState, useEffect } from 'react';
import { supabase } from '../supabase';

// Very naive memory cache to avoid thrashing the DB when UI re-renders
const queryCache = {};

export function useNearbyTurfs({ lat, lng, radius = 20, sport, maxPrice, limit = 10, shouldRefresh = 0 }) {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!lat || !lng) {
            setData([]);
            return;
        }

        let isMounted = true;

        const fetchTurfs = async () => {
            // Round coordinates to ~100m for cache keying to prevent overfetching on micro-movements
            const cacheKey = `${Number(lat).toFixed(3)}_${Number(lng).toFixed(3)}_${radius}_${sport || 'any'}_${maxPrice || 'any'}`;
            
            // 60-second in-memory stale cache validation matching PRD
            // If shouldRefresh changes, it bypasses cache
            if (shouldRefresh === 0 && queryCache[cacheKey] && (Date.now() - queryCache[cacheKey].timestamp < 60000)) {
                if (isMounted) setData(queryCache[cacheKey].turfs);
                return;
            }

            if (isMounted) {
                setLoading(true);
                setError(null);
            }

            try {
                // Call Supabase Postgres RPC
                const { data: turfs, error: rpcError } = await supabase.rpc('get_nearby_turfs', {
                    user_lat: Number(lat),
                    user_lng: Number(lng),
                    radius_km: Number(radius),
                    max_limit: Number(limit)
                });

                if (rpcError) throw rpcError;

                let filtered = turfs || [];
                
                // Client side filters (since RPC doesn't accept dynamic string array natively without altering signature)
                if (sport) {
                    filtered = filtered.filter(t => t.sport_types && t.sport_types.includes(sport));
                }
                if (maxPrice) {
                    filtered = filtered.filter(t => t.price <= maxPrice);
                }

                // Add nice UI properties mapped from PRD
                const mapped = filtered.map((t, idx) => ({
                    ...t,
                    distance_label: t.distance_km < 1 ? `${Math.round(t.distance_km * 1000)} m away` : `${t.distance_km.toFixed(1)} km away`,
                    badge: idx === 0 ? 'Best Pick' : null
                }));

                // Cache the response
                queryCache[cacheKey] = {
                    turfs: mapped,
                    timestamp: Date.now()
                };

                if (isMounted) setData(mapped);
            } catch (err) {
                console.error("useNearbyTurfs error:", err);
                if (isMounted) setError(err.message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchTurfs();

        return () => {
            isMounted = false;
        };
    }, [lat, lng, radius, sport, maxPrice, limit, shouldRefresh]);

    return { data, loading, error };
}
