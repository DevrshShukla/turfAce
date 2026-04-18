import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabase';
import { motion } from 'framer-motion';
import { Calendar, MapPin, ArrowRight, CheckCircle2, Clock, AlertTriangle, Wifi, Car, Coffee, Shield } from 'lucide-react';

const amenityIcons = {
  parking: <Car className="w-5 h-5" />,
  washroom: <Shield className="w-5 h-5" />,
  wifi: <Wifi className="w-5 h-5" />,
  cafe: <Coffee className="w-5 h-5" />
};

const SlotView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const bookingSectionRef = useRef(null);
  const bookingMode = new URLSearchParams(location.search).get('mode') === 'booking';
  
  const [turf, setTurf] = useState(null);
  
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');

  const [isChecking, setIsChecking] = useState(false);
  const [availabilityResult, setAvailabilityResult] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTurf();
  }, [id]);

  // Re-check automatically when user changes inputs
  useEffect(() => {
    if (startTime && endTime && startTime < endTime) {
       checkAvailability();
    } else {
       setAvailabilityResult(null);
    }
  }, [selectedDate, startTime, endTime]);

  useEffect(() => {
    if (bookingMode && !loading && bookingSectionRef.current) {
      setTimeout(() => {
        bookingSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }
  }, [bookingMode, loading]);

  const fetchTurf = async () => {
    setLoading(true);
    const { data: turfData } = await supabase.from('turfs').select('*').eq('id', id).single();
    if (turfData) setTurf(turfData);
    setLoading(false);
  };

  const checkAvailability = async () => {
    setIsChecking(true);
    setAvailabilityResult(null);
    setSuggestions([]);

    try {
        // Attempt to call the requested Edge Function
        const { data: edgeData, error: edgeError } = await supabase.functions.invoke('check_and_suggest_slots', {
            body: { turf_id: id, date: selectedDate, start_time: startTime + ':00', end_time: endTime + ':00' }
        });

        if (!edgeError && edgeData) {
             setAvailabilityResult(edgeData.available ? 'available' : 'conflict');
             setSuggestions(edgeData.suggestions || []);
             setIsChecking(false);
             return;
        }
    } catch (e) {
        console.warn("Edge function not reachable, falling back to client-side detection.", e);
    }

    // Client-side fallback if Edge Function is missing/offline
    const { data: conflicts } = await supabase
        .from('bookings')
        .select('start_time, end_time')
        .eq('turf_id', id)
        .eq('booking_date', selectedDate)
        .in('status', ['confirmed', 'pending'])
        .lt('start_time', endTime + ':00')
        .gt('end_time', startTime + ':00');

    if (conflicts && conflicts.length > 0) {
        setAvailabilityResult('conflict');
        
        // Simplistic mathematical fallback suggestion generator
        const parse = (t) => { const [h,m] = t.split(':').map(Number); return h*60 + m; };
        const format = (m) => `${Math.floor(m/60).toString().padStart(2,'0')}:${(m%60).toString().padStart(2,'0')}:00`;
        const startM = parse(startTime);
        const endM = parse(endTime);
        const diff = endM - startM;

        let suggs = [];
        if (startM - diff >= 360) suggs.push({ start_time: format(startM - diff), end_time: format(startM) });
        if (endM + diff <= 1439) suggs.push({ start_time: format(endM), end_time: format(endM + diff) });
        setSuggestions(suggs);
    } else {
        setAvailabilityResult('available');
    }
    setIsChecking(false);
  };

  const proceedToBook = () => {
    if (availabilityResult !== 'available') return;
    const durationMins = (new Date(`1970-01-01T${endTime}:00`) - new Date(`1970-01-01T${startTime}:00`)) / 60000;
    const price = (durationMins / 60) * 1200; // Simulated dynamic rate
    
    // We pass parameters securely via query string replacing the need for 'turf_slots'
    navigate(`/book/dynamic?turf_id=${id}&date=${selectedDate}&start=${startTime}&end=${endTime}&price=${price}`);
  };

  if (loading && !turf) return <div className="h-screen w-screen bg-[var(--color-surface)] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 w-full bg-[var(--color-surface)] min-h-[calc(100vh-4rem)]">
      <button onClick={() => navigate('/turfs')} className="text-[var(--color-primary)] hover:text-white font-bold flex items-center mb-8 transition drop-shadow-[0_0_8px_rgba(57,255,20,0.5)]">
        <ArrowRight className="w-5 h-5 mr-2 rotate-180" /> Back to Pitches
      </button>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl shadow-sm border border-gray-800 mb-8 relative overflow-hidden flex flex-col md:flex-row gap-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-primary)] opacity-10 blur-3xl rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
        {turf?.image_url && <img src={turf.image_url} alt="Cover" className="w-full md:w-48 h-32 rounded-2xl object-cover border border-gray-800 shadow-inner" />}
        <div className="flex flex-col justify-center relative z-10">
            <h1 className="text-4xl font-display font-black text-white mb-2">{turf?.name}</h1>
            <p className="text-gray-400 flex items-center text-sm font-medium mb-4"><MapPin className="w-4 h-4 mr-2 text-[var(--color-primary)]" />{turf?.location}</p>
        </div>
      </motion.div>

      <motion.div ref={bookingSectionRef} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`bg-[var(--color-surface-container-high)] p-8 rounded-3xl shadow-sm border ${bookingMode ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)] ring-opacity-20 shadow-[0_0_20px_rgba(57,255,20,0.1)]' : 'border-gray-800'} mb-8`}>
        <h2 className="text-2xl font-display font-bold text-white tracking-tight mb-6">Custom Time Selection</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Match Date</label>
                <div className="relative">
                    <Calendar className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input type="date" min={new Date().toISOString().split('T')[0]} required value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-full xl:w-full pl-10 pr-4 py-3 rounded-full bg-[#121212] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] outline-none font-medium text-white transition" />
                </div>
            </div>
            <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Start Time</label>
                <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="w-full py-3 px-4 rounded-full bg-[#121212] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] outline-none font-medium text-white transition [color-scheme:dark]" />
            </div>
            <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">End Time</label>
                <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="w-full py-3 px-4 rounded-full bg-[#121212] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] outline-none font-medium text-white transition [color-scheme:dark]" />
            </div>
        </div>

        <div className="pt-6 border-t border-gray-800 min-h-[160px]">
            {isChecking ? (
                <div className="flex flex-col items-center justify-center py-6">
                     <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--color-primary)] mb-3"></div>
                     <p className="text-gray-400 font-medium animate-pulse">Running smart overlap detection...</p>
                </div>
            ) : availabilityResult === 'conflict' ? (
                <div className="bg-[#2D1A1A] border border-red-900 rounded-2xl p-6">
                    <div className="flex items-center text-red-400 mb-4">
                        <AlertTriangle className="w-6 h-6 mr-2" />
                        <h3 className="font-bold text-lg">Selected time is already booked</h3>
                    </div>
                    {suggestions.length > 0 && (
                        <div>
                            <p className="text-red-300/80 text-sm mb-3 font-medium">Try these nearby open slots instead:</p>
                            <div className="flex flex-wrap gap-3">
                                {suggestions.map((s, idx) => (
                                    <button key={idx} onClick={() => { setStartTime(s.start_time.substring(0,5)); setEndTime(s.end_time.substring(0,5)); }} className="bg-[#121212] border border-red-800 hover:border-red-500 text-red-300 px-4 py-2 rounded-full text-sm font-bold shadow-sm transition">
                                        {s.start_time.substring(0,5)} to {s.end_time.substring(0,5)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            ) : availabilityResult === 'available' ? (
                <div className="bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/30 p-6 rounded-2xl flex flex-col sm:flex-row justify-between items-center shadow-[0_0_15px_rgba(57,255,20,0.05)]">
                    <div className="flex items-center mb-4 sm:mb-0">
                        <CheckCircle2 className="w-8 h-8 text-[var(--color-primary)] mr-3 drop-shadow-[0_0_8px_rgba(57,255,20,0.5)]" />
                        <div>
                            <h3 className="font-bold text-[var(--color-primary)] neon-text">Slot Available!</h3>
                            <p className="text-sm text-gray-300 font-medium mt-1">Ready to reserve from <span className="text-white font-bold">{startTime}</span> to <span className="text-white font-bold">{endTime}</span>.</p>
                        </div>
                    </div>
                    <button onClick={proceedToBook} className="w-full sm:w-auto bg-[var(--color-primary)] hover:bg-[#2eaa10] text-[#121212] px-8 py-3.5 rounded-full font-bold shadow-[0_0_15px_rgba(57,255,20,0.3)] transition transform hover:-translate-y-0.5 flex items-center justify-center active:scale-95">
                        Proceed to Payment <ArrowRight className="w-5 h-5 ml-2" />
                    </button>
                </div>
            ) : (
                <div className="flex items-center justify-center p-8 text-gray-500 font-medium">
                    <Clock className="w-5 h-5 mr-2" /> Select start and end times to check availability.
                </div>
            )}
        </div>
      </motion.div>

      {/* Phase 4: Amenities & Map Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }} className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl shadow-sm border border-gray-800 h-full">
            <h3 className="text-xl font-display font-bold text-white mb-6">Facilities & Rules</h3>
            <div className="grid grid-cols-2 gap-4 mb-8">
                {(turf?.amenities || ['parking', 'washroom']).map((amenity, idx) => (
                    <div key={idx} className="flex items-center text-gray-300 text-sm font-bold capitalize p-4 bg-[#121212] rounded-2xl border border-gray-700 hover:border-gray-500 transition">
                        <span className="text-[var(--color-tertiary)] mr-3 drop-shadow-[0_0_5px_rgba(187,134,252,0.4)]">{amenityIcons[amenity.toLowerCase()] || <CheckCircle2 className="w-5 h-5"/>}</span>
                        {amenity.replace('_', ' ')}
                    </div>
                ))}
            </div>
            
            <div className="bg-amber-900/10 p-5 rounded-2xl border border-amber-500/20">
                <p className="text-amber-400/90 text-sm font-bold flex items-start">
                    <AlertTriangle className="w-4 h-4 mr-2 mt-0.5 shrink-0" />
                    <span>Please wear turf-compatible non-marking shoes. Cancellation requires 24h notice.</span>
                </p>
            </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl shadow-sm border border-gray-800 h-full flex flex-col">
            <h3 className="text-xl font-display font-bold text-white mb-6 flex items-center"><MapPin className="w-5 h-5 mr-2 text-[var(--color-primary)]" /> Location Map</h3>
            <div className="flex-grow rounded-2xl overflow-hidden border border-gray-700 bg-gray-900 relative min-h-[250px] opacity-80 hover:opacity-100 transition">
                <iframe 
                    width="100%" 
                    height="100%" 
                    className="absolute inset-0"
                    frameBorder="0" 
                    scrolling="no" 
                    marginHeight="0" 
                    marginWidth="0" 
                    src={`https://maps.google.com/maps?width=100%25&height=600&hl=en&q=${encodeURIComponent(turf?.location || 'Mumbai')}+(My%20Business%20Name)&t=&z=14&ie=UTF8&iwloc=B&output=embed`}
                ></iframe>
            </div>
        </motion.div>
      </div>
    </div>
  );
};

export default SlotView;
