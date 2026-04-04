import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';
import { MapPin, AlertCircle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const LiveLocationTracker = ({ bookingUuid, session, slotStart }) => {
    const [sharingStatus, setSharingStatus] = useState('inactive'); // inactive, pending, active, error
    const [errorMessage, setErrorMessage] = useState('');
    const [showConsentModal, setShowConsentModal] = useState(false);
    
    // Config
    const isWithinWindow = true; // For MVP, we allow sharing immediately. Normally check if T-60.
    
    const watchIdRef = useRef(null);
    const channelRef = useRef(null);

    useEffect(() => {
        return () => {
            stopTracking(false);
        };
    }, []);

    const handleStartClick = () => {
        if (!isWithinWindow) return;
        setShowConsentModal(true);
    };

    const confirmConsentAndStart = async () => {
        setShowConsentModal(false);
        setSharingStatus('pending');

        if (!navigator.geolocation) {
            setErrorMessage("Geolocation is not supported by your browser.");
            setSharingStatus('error');
            return;
        }

        // Initialize Supabase Realtime Channel
        const channelName = `booking:${bookingUuid}`;
        const channel = supabase.channel(channelName);
        channelRef.current = channel;

        navigator.geolocation.watchPosition(
            async (position) => {
                const { latitude, longitude, accuracy } = position.coords;
                
                // PRD validation
                if (accuracy > 50) {
                    console.warn("GPS accuracy too low:", accuracy);
                    // Still update DB but owner will see warning.
                }

                try {
                    // 1. Publish to Realtime Broadcast
                    await channel.send({
                        type: 'broadcast',
                        event: 'location',
                        payload: { latitude, longitude, accuracy, timestamp: new Date().toISOString() }
                    });

                    // 2. Upsert to DB for persistence
                    await supabase.from('live_locations').upsert({
                        booking_id: bookingUuid,
                        user_id: session.user.id,
                        latitude,
                        longitude,
                        accuracy,
                        is_active: true,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'booking_id,user_id' });

                    setSharingStatus('active');
                    setErrorMessage('');
                } catch (err) {
                    console.error("Tracking Error:", err);
                }
            },
            (error) => {
                console.error("Geolocation error:", error);
                setErrorMessage(error.message || "Failed to get location.");
                setSharingStatus('error');
                stopTracking(false);
            },
            { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
        );
    };

    const stopTracking = async (userInitiated = true) => {
        if (watchIdRef.current) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }
        
        if (channelRef.current) {
            await supabase.removeChannel(channelRef.current);
            channelRef.current = null;
        }

        if (sharingStatus === 'active') {
             await supabase.from('live_locations').update({ is_active: false }).eq('booking_id', bookingUuid);
        }

        setSharingStatus('inactive');
    };

    return (
        <div className="mt-8 pt-6 border-t border-gray-100">
            <AnimatePresence>
                {showConsentModal && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4">
                        <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl relative">
                            <button onClick={() => setShowConsentModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-900"><X className="w-5 h-5"/></button>
                            <div className="w-16 h-16 bg-blue-50 text-blue-600 flex items-center justify-center rounded-2xl mb-6 mx-auto">
                                <MapPin className="w-8 h-8" />
                            </div>
                            <h3 className="text-xl font-bold text-center text-gray-900 mb-2">Share Live Location</h3>
                            <p className="text-gray-500 font-medium text-sm text-center mb-6">
                                We will securely share your real-time ETA and location with the turf owner to prevent schedule conflicts. You can stop sharing at any time.
                            </p>
                            <button onClick={confirmConsentAndStart} className="w-full bg-[#4285F4] hover:bg-[#3367d6] text-white font-bold py-4 rounded-xl transition shadow-lg shadow-[#4285F4]/20 mb-3">
                                Agree & Start Sharing
                            </button>
                            <div className="flex items-center justify-center text-xs text-gray-400 font-bold">
                                <ShieldAlert className="w-4 h-4 mr-1"/> Strictly for active bookings
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="bg-gray-50 rounded-2xl p-6 border border-gray-200 text-left relative overflow-hidden">
                <h3 className="font-bold text-gray-900 mb-2 items-center flex"><MapPin className="w-4 h-4 mr-2" /> Live Arrival Tracking</h3>
                {sharingStatus === 'inactive' && (
                    <>
                        <p className="text-sm font-medium text-gray-500 mb-4">Share your progress so the owner knows when you'll arrive and keeps your slot warm.</p>
                        <button onClick={handleStartClick} className="bg-white border-2 border-gray-200 hover:border-[#4285F4] text-gray-900 px-6 py-3 rounded-xl font-bold text-sm transition flex items-center shadow-sm">
                           Start Sharing <span className="ml-2 w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                        </button>
                    </>
                )}
                {sharingStatus === 'pending' && (
                    <div className="flex items-center text-[#4285F4] font-bold text-sm">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div> Waiting for GPS Permission...
                    </div>
                )}
                {sharingStatus === 'active' && (
                    <div className="flex items-center justify-between bg-red-50 p-4 rounded-xl border border-red-100">
                        <div className="flex items-center">
                            <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center mr-3">
                                <span className="w-3 h-3 rounded-full bg-red-500 animate-ping absolute"></span>
                                <span className="w-3 h-3 rounded-full bg-red-500 z-10 relative"></span>
                            </div>
                            <div>
                                <p className="text-red-900 font-bold text-sm">You are Live</p>
                                <p className="text-red-700 font-medium text-xs">Streaming securely to turf owner</p>
                            </div>
                        </div>
                        <button onClick={() => stopTracking(true)} className="bg-white border border-red-200 hover:bg-red-50 text-red-700 px-4 py-2 rounded-lg font-bold text-xs shadow-sm">
                            Stop
                        </button>
                    </div>
                )}
                {sharingStatus === 'error' && (
                    <div className="flex items-start bg-yellow-50 p-4 rounded-xl border border-yellow-100 text-sm">
                        <AlertCircle className="w-5 h-5 text-yellow-600 mr-2 flex-shrink-0" />
                        <div>
                            <p className="font-bold text-yellow-900 mb-1">Could not start tracking</p>
                            <p className="text-yellow-700 font-medium">{errorMessage}</p>
                            <button onClick={handleStartClick} className="mt-2 text-yellow-800 font-bold underline">Try Again</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LiveLocationTracker;
