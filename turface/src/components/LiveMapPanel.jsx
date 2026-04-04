import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { X, Navigation, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix typical missing marker icon issue in leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Icons
const turfIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const playerIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

// Component to dynamically set map bounds
const MapBounds = ({ positions }) => {
    const map = useMap();
    useEffect(() => {
        if (positions.length > 0) {
            const bounds = L.latLngBounds(positions);
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }, [positions, map]);
    return null;
};

// Haversine distance calc in km
const haversineDistance = (coords1, coords2) => {
    if (!coords1 || !coords2) return 0;
    const toRad = (x) => (x * Math.PI) / 180;
    const lat1 = coords1.lat;
    const lon1 = coords1.lng;
    const lat2 = coords2.lat;
    const lon2 = coords2.lng;
    const R = 6371; // km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + 
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

const LiveMapPanel = ({ booking, onClose }) => {
    const [playerLocation, setPlayerLocation] = useState(null);
    const [path, setPath] = useState([]);
    const [etaStr, setEtaStr] = useState('Calculating...');
    const [distanceStr, setDistanceStr] = useState('');
    const [isSharing, setIsSharing] = useState(true);
    const [channelError, setChannelError] = useState(false);

    // Provide a default turf coordinate if missing (for MVP testing purposes)
    const turfCoords = booking.turfs?.coordinates?.lat ? { lat: booking.turfs.coordinates.lat, lng: booking.turfs.coordinates.lng } : { lat: 23.0225, lng: 72.5714 }; // Default Ahmedabad

    useEffect(() => {
        let channel = null;

        const initTracking = async () => {
            // First, get latest known position from DB
            const { data, error } = await supabase.from('live_locations')
                .select('*')
                .eq('booking_id', booking.id)
                .order('updated_at', { ascending: false })
                .limit(1)
                .single();
            
            if (data) {
                const initLoc = { lat: data.latitude, lng: data.longitude };
                setPlayerLocation(initLoc);
                setPath([initLoc]);
                calcEta(initLoc);
                setIsSharing(data.is_active);
            } else {
                setEtaStr("Waiting for player location...");
            }

            // Then subscribe to Realtime Broadcast
            if (data?.is_active !== false) {
                 channel = supabase.channel(`booking:${booking.id}`);
                 channel.on('broadcast', { event: 'location' }, (payload) => {
                     const { latitude, longitude } = payload.payload;
                     const newLoc = { lat: latitude, lng: longitude };
                     setPlayerLocation(newLoc);
                     setPath(prev => [...prev, newLoc]);
                     calcEta(newLoc);
                     setIsSharing(true);
                 })
                 .subscribe((status) => {
                     if (status !== 'SUBSCRIBED') {
                         console.warn("Could not subscribe to channel:", status);
                         setChannelError(true);
                     }
                 });
            }
        };

        initTracking();

        return () => {
            if (channel) {
                supabase.removeChannel(channel);
            }
        };
    }, [booking.id]);

    const calcEta = (pLoc) => {
        if (!pLoc || !turfCoords) return;
        const distKm = haversineDistance(pLoc, turfCoords);
        setDistanceStr(`${distKm.toFixed(1)} km`);
        
        // Urban speed assumption: 20 km/h -> 3 mins per km
        let mins = Math.ceil(distKm * 3);
        if (distKm < 0.2) mins = 1; // within 200m
        
        setEtaStr(`${mins} min away`);
    };

    const markersToBound = [];
    if (turfCoords) markersToBound.push(turfCoords);
    if (playerLocation) markersToBound.push(playerLocation);

    return (
        <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} 
            className="fixed inset-y-0 right-0 z-50 w-full md:w-[600px] bg-white shadow-2xl flex flex-col border-l border-gray-100">
            
            {/* Header */}
            <div className="flex items-center justify-between p-6 bg-white border-b border-gray-100 relative z-10 shadow-sm">
                <div>
                     <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center">
                         <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse mr-3"></span>
                         Live Tracking: {booking.users?.full_name || 'Player'}
                     </h2>
                     <p className="text-sm font-medium text-gray-500 mt-1 capitalize">{booking.turfs?.name} • Slot: {booking.start_time?.substring(0,5)}</p>
                </div>
                <button onClick={onClose} className="p-2 bg-gray-50 hover:bg-gray-100 rounded-full transition"><X className="w-5 h-5 text-gray-600"/></button>
            </div>

            {/* Status Strip */}
            <div className="flex bg-gray-50 p-4 border-b border-gray-100">
                <div className="flex-1 text-center border-r border-gray-200">
                     <p className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-1">Status</p>
                     <p className={`font-bold ${isSharing ? 'text-green-600' : 'text-gray-600'}`}>{isSharing ? 'Sharing Active' : 'Stopped'}</p>
                </div>
                <div className="flex-1 text-center border-r border-gray-200">
                     <p className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-1">Live ETA</p>
                     <p className="font-bold text-gray-900 text-lg">{etaStr}</p>
                </div>
                <div className="flex-1 text-center">
                     <p className="text-xs uppercase tracking-widest font-bold text-gray-400 mb-1">Distance</p>
                     <p className="font-bold text-gray-900 text-lg">{distanceStr || '--'}</p>
                </div>
            </div>

            {/* Map Area */}
            <div className="flex-grow bg-gray-200 relative">
                {playerLocation ? (
                    <MapContainer center={turfCoords} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={false}>
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                        
                        {/* Turf Marker */}
                        <Marker position={turfCoords} icon={turfIcon}>
                            <Popup><b>{booking.turfs?.name}</b><br/>Destination</Popup>
                        </Marker>

                        {/* Player Marker */}
                        {playerLocation && (
                            <Marker position={playerLocation} icon={playerIcon}>
                                <Popup><b>{booking.users?.full_name}</b><br/>Current Location</Popup>
                            </Marker>
                        )}

                        {/* Trail */}
                        {path.length > 1 && <Polyline positions={path} color="#4285F4" weight={4} opacity={0.6} dashArray="8, 8" />}
                        
                        <MapBounds positions={markersToBound} />
                    </MapContainer>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center p-8 text-center text-gray-500">
                        <Navigation className="w-12 h-12 text-gray-300 mb-4" />
                        <h3 className="text-lg font-bold text-gray-900 mb-2">Waiting for Signal...</h3>
                        <p className="font-medium">The player hasn't started sharing their location yet, or their signal is weak.</p>
                    </div>
                )}
            </div>
        </motion.div>
    );
};

export default LiveMapPanel;
