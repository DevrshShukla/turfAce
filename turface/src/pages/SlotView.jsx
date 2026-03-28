import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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

  if (loading && !turf) return <div className="h-screen w-screen bg-[var(--color-surface)] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 w-full bg-[var(--color-surface)] min-h-[calc(100vh-4rem)]">
      <button onClick={() => navigate('/turfs')} className="text-[var(--color-primary-container)] hover:text-[var(--color-primary)] font-bold flex items-center mb-8 transition">
        <ArrowRight className="w-5 h-5 mr-2 rotate-180" /> Back to Pitches
      </button>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 mb-8 relative overflow-hidden flex flex-col md:flex-row gap-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-primary)] opacity-[0.03] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
        {turf?.image_url && <img src={turf.image_url} alt="Cover" className="w-full md:w-48 h-32 rounded-2xl object-cover border border-gray-100 shadow-inner" />}
        <div className="flex flex-col justify-center">
            <h1 className="text-4xl font-black text-gray-900 mb-2">{turf?.name}</h1>
            <p className="text-gray-500 flex items-center text-sm font-medium mb-4"><MapPin className="w-4 h-4 mr-2" />{turf?.location}</p>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight mb-6">Custom Time Selection</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Match Date</label>
                <div className="relative">
                    <Calendar className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="date" min={new Date().toISOString().split('T')[0]} required value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-full xl:w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] outline-none font-bold text-gray-900 transition" />
                </div>
            </div>
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Start Time</label>
                <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="w-full py-3 px-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] outline-none font-bold text-gray-900 transition" />
            </div>
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">End Time</label>
                <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="w-full py-3 px-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] outline-none font-bold text-gray-900 transition" />
            </div>
        </div>

        <div className="pt-6 border-t border-gray-100 min-h-[160px]">
            {isChecking ? (
                <div className="flex flex-col items-center justify-center py-6">
                     <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3"></div>
                     <p className="text-gray-500 font-medium animate-pulse">Running smart overlap detection...</p>
                </div>
            ) : availabilityResult === 'conflict' ? (
                <div className="bg-red-50 border border-red-100 rounded-2xl p-6">
                    <div className="flex items-center text-red-600 mb-4">
                        <AlertTriangle className="w-6 h-6 mr-2" />
                        <h3 className="font-bold text-lg">Selected time is already booked</h3>
                    </div>
                    {suggestions.length > 0 && (
                        <div>
                            <p className="text-red-800 text-sm mb-3 font-medium">Try these nearby open slots instead:</p>
                            <div className="flex flex-wrap gap-3">
                                {suggestions.map((s, idx) => (
                                    <button key={idx} onClick={() => { setStartTime(s.start_time.substring(0,5)); setEndTime(s.end_time.substring(0,5)); }} className="bg-white border border-red-200 hover:border-red-400 text-red-900 px-4 py-2 rounded-xl font-bold shadow-sm transition">
                                        {s.start_time.substring(0,5)} to {s.end_time.substring(0,5)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            ) : availabilityResult === 'available' ? (
                <div className="bg-[var(--color-primary-fixed)] border border-[var(--color-primary-container)]/20 p-6 rounded-2xl flex flex-col sm:flex-row justify-between items-center">
                    <div className="flex items-center mb-4 sm:mb-0">
                        <CheckCircle2 className="w-8 h-8 text-[var(--color-primary)] mr-3" />
                        <div>
                            <h3 className="font-bold text-[var(--color-primary)]">Slot Available!</h3>
                            <p className="text-sm text-[var(--color-primary-container)] font-medium">Ready to reserve from {startTime} to {endTime}.</p>
                        </div>
                    </div>
                    <button onClick={proceedToBook} className="w-full sm:w-auto bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white px-8 py-3.5 rounded-xl font-bold shadow-xl shadow-[var(--color-primary-container)]/20 transition transform hover:-translate-y-0.5 flex items-center justify-center">
                        Proceed to Payment <ArrowRight className="w-5 h-5 ml-2" />
                    </button>
                </div>
            ) : (
                <div className="flex items-center justify-center p-8 text-gray-400">
                    <Clock className="w-5 h-5 mr-2" /> Select start and end times to check availability.
                </div>
            )}
        </div>
      </motion.div>

      {/* Phase 4: Amenities & Map Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 h-full">
            <h3 className="text-xl font-bold text-gray-900 mb-6">Facilities & Rules</h3>
            <div className="grid grid-cols-2 gap-4 mb-8">
                {(turf?.amenities || ['parking', 'washroom']).map((amenity, idx) => (
                    <div key={idx} className="flex items-center text-gray-700 font-medium capitalize p-3 bg-gray-50 rounded-xl border border-gray-100">
                        <span className="text-[var(--color-primary-container)] mr-3">{amenityIcons[amenity.toLowerCase()] || <CheckCircle2 className="w-5 h-5"/>}</span>
                        {amenity.replace('_', ' ')}
                    </div>
                ))}
            </div>
            
            <div className="bg-amber-50 p-5 rounded-2xl border border-amber-100">
                <p className="text-amber-800 text-sm font-bold flex items-start">
                    <AlertTriangle className="w-4 h-4 mr-2 mt-0.5 shrink-0" />
                    <span>Please wear turf-compatible non-marking shoes. Cancellation requires 24h notice.</span>
                </p>
            </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 h-full flex flex-col">
            <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center"><MapPin className="w-5 h-5 mr-2 text-[var(--color-primary-container)]" /> Location Map</h3>
            <div className="flex-grow rounded-2xl overflow-hidden border border-gray-200 bg-gray-100 relative min-h-[250px]">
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
