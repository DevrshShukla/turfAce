import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Clock, MapPin, IndianRupee, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';

const SlotView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [turf, setTurf] = useState(null);
  
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');
  
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  
  const [availabilityStatus, setAvailabilityStatus] = useState('idle'); // 'idle', 'available', 'conflict'
  const [suggestions, setSuggestions] = useState([]);
  const [createdSlotId, setCreatedSlotId] = useState(null);

  useEffect(() => {
    fetchTurf();
  }, [id]);

  const fetchTurf = async () => {
    const { data } = await supabase.from('turfs').select('*').eq('id', id).single();
    if (data) setTurf(data);
    setLoading(false);
  };

  const convertToMinutes = (timeStr) => {
    const [hrs, mins] = timeStr.split(':').map(Number);
    return hrs * 60 + mins;
  };

  const formatTime = (minutes) => {
    const hrs = Math.floor(minutes / 60).toString().padStart(2, '0');
    const mins = (minutes % 60).toString().padStart(2, '0');
    return `${hrs}:${mins}`;
  };

  const checkAvailability = async (e) => {
    e?.preventDefault();
    setChecking(true);
    setAvailabilityStatus('idle');
    setSuggestions([]);
    
    // Ensure end time is strictly after start time
    if (convertToMinutes(endTime) <= convertToMinutes(startTime)) {
        alert("End time must be after start time");
        setChecking(false);
        return;
    }

    try {
      // 1. Fetch all bookings for this turf on the selected date
      const { data: bookings } = await supabase
        .from('bookings')
        .select(`
          id,
          status,
          turf_slots!inner (
            start_time,
            end_time
          )
        `)
        .eq('turf_id', id)
        .eq('booking_date', selectedDate)
        .in('status', ['confirmed', 'pending']);

      const reqStart = convertToMinutes(startTime);
      const reqEnd = convertToMinutes(endTime);
      const reqDuration = reqEnd - reqStart;

      let hasConflict = false;
      const bookedIntervals = bookings ? bookings.map(b => ({
        start: convertToMinutes(b.turf_slots.start_time.substring(0,5)),
        end: convertToMinutes(b.turf_slots.end_time.substring(0,5))
      })) : [];

      // Sort intervals
      bookedIntervals.sort((a, b) => a.start - b.start);

      // 2. Check overlap
      for (const interval of bookedIntervals) {
        if (reqStart < interval.end && reqEnd > interval.start) {
          hasConflict = true;
          break;
        }
      }

      if (hasConflict) {
        setAvailabilityStatus('conflict');
        // 3. Generate nearby suggestions
        let newSuggestions = [];
        
        // Suggest just BEFORE the conflicting blocks
        if (bookedIntervals.length > 0) {
            const firstConflictStart = bookedIntervals.find(i => reqStart < i.end && reqEnd > i.start)?.start;
            if (firstConflictStart && firstConflictStart - reqDuration >= 480) { // earliest 8am
                newSuggestions.push({
                    start_time: formatTime(firstConflictStart - reqDuration),
                    end_time: formatTime(firstConflictStart)
                });
            }
            
            // Suggest just AFTER the overlapping block
            let currentEnd = reqStart;
            for (const interval of bookedIntervals) {
                if (currentEnd >= interval.start && currentEnd < interval.end) {
                    currentEnd = interval.end;
                }
            }
            // Check if from currentEnd to currentEnd + duration overlaps with anything else
            let nextValidEnd = currentEnd + reqDuration;
            let overlapsNext = bookedIntervals.some(i => currentEnd < i.end && nextValidEnd > i.start);
            if (!overlapsNext && nextValidEnd <= 1380) { // latest 11PM (23*60)
                 newSuggestions.push({
                    start_time: formatTime(currentEnd),
                    end_time: formatTime(nextValidEnd)
                });
            }
        }
        
        // Fallbacks
        if (newSuggestions.length === 0) {
           newSuggestions = [
               { start_time: '08:00', end_time: '09:00' },
               { start_time: '21:00', end_time: '22:00' }
           ];
        }

        setSuggestions(newSuggestions.slice(0, 3)); // Max 3 suggestions

      } else {
        setAvailabilityStatus('available');
      }

    } catch (error) {
      console.error(error);
      alert("Error checking availability.");
    }

    setChecking(false);
  };

  const applySuggestion = (sug) => {
      setStartTime(sug.start_time);
      setEndTime(sug.end_time);
      setAvailabilityStatus('idle'); // reset to re-check
  };

  const proceedToBook = async () => {
    // Determine dynamic price
    const durationMins = convertToMinutes(endTime) - convertToMinutes(startTime);
    const hourlyRate = 1200; // Base rate, can be dynamic
    const calculatedPrice = (durationMins / 60) * hourlyRate;

    const { data, error } = await supabase.from('turf_slots').insert([{
        turf_id: id,
        day_of_week: new Date(selectedDate).getDay(),
        start_time: startTime + ':00',
        end_time: endTime + ':00',
        price: calculatedPrice,
        slot_duration_min: durationMins
    }]).select().single();

    if (data) {
        navigate(`/book/${data.id}?date=${selectedDate}`);
    } else {
        alert("Error securing slot timing.");
    }
  };


  if (loading) return <div className="h-screen w-screen bg-[var(--color-surface)] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;
  if (!turf) return <div className="h-screen flex justify-center items-center text-xl text-gray-500 bg-[var(--color-surface)]">Turf not found</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 w-full bg-[var(--color-surface)] min-h-[calc(100vh-4rem)]">
      <button onClick={() => navigate('/turfs')} className="text-[var(--color-primary-container)] hover:text-[var(--color-primary)] font-bold flex items-center mb-8 transition">
        <ArrowRight className="w-5 h-5 mr-2 rotate-180" /> Back to Pitches
      </button>

      {/* Turf Info Card */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-primary)] opacity-[0.03] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
        
        <h1 className="text-4xl font-black text-gray-900 mb-3 tracking-tighter">{turf.name}</h1>
        <p className="text-gray-500 flex items-center text-lg mb-6"><MapPin className="w-5 h-5 mr-2" />{turf.location}</p>
        
        <div className="inline-flex bg-[var(--color-primary-fixed)] text-[var(--color-primary-fixed-variant)] font-bold px-4 py-1.5 rounded-full text-sm uppercase tracking-widest">
            {turf.sport_type}
        </div>
      </motion.div>

      {/* Booking Form Card */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 tracking-tight">Select Timing</h2>
        
        <form onSubmit={checkAvailability} className="flex flex-col md:flex-row gap-6 mb-8 mt-4">
            <div className="flex-1">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center"><Calendar className="w-3 h-3 mr-1"/> Date</label>
                <input 
                    type="date" 
                    min={new Date().toISOString().split('T')[0]} 
                    required 
                    value={selectedDate} 
                    onChange={e => { setSelectedDate(e.target.value); setAvailabilityStatus('idle'); }} 
                    className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 font-bold text-gray-900 transition outline-none" 
                />
            </div>
            
            <div className="flex-1">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center"><Clock className="w-3 h-3 mr-1"/> Start Time</label>
                <input 
                    type="time" 
                    required 
                    value={startTime} 
                    onChange={e => { setStartTime(e.target.value); setAvailabilityStatus('idle'); }} 
                    className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 font-bold text-gray-900 transition outline-none" 
                />
            </div>

            <div className="flex-1">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 flex items-center"><Clock className="w-3 h-3 mr-1"/> End Time</label>
                <input 
                    type="time" 
                    required 
                    value={endTime} 
                    onChange={e => { setEndTime(e.target.value); setAvailabilityStatus('idle'); }} 
                    className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 font-bold text-gray-900 transition outline-none" 
                />
            </div>
            
            <div className="flex items-end">
                <button type="submit" disabled={checking} className="bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white w-full md:w-auto px-8 py-4 rounded-xl font-bold shadow-xl shadow-[var(--color-primary-container)]/20 transition transform hover:-translate-y-0.5 disabled:opacity-50">
                    {checking ? 'Checking...' : 'Check Availability'}
                </button>
            </div>
        </form>

        {/* State Messaging */}
        <AnimatePresence mode="wait">
            {availabilityStatus === 'conflict' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-red-50 border border-red-100 rounded-2xl p-6 overflow-hidden">
                    <div className="flex items-start mb-4">
                        <AlertCircle className="w-6 h-6 text-red-500 mr-3 flex-shrink-0" />
                        <div>
                            <h3 className="font-bold text-red-900 mb-1 tracking-tight">Time range unavailable</h3>
                            <p className="text-sm text-red-700 font-medium">This turf is already booked during this time on {selectedDate}. Here are some nearby times instead:</p>
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-3 mt-4">
                        {suggestions.map((sug, i) => (
                            <button key={i} onClick={() => applySuggestion(sug)} className="bg-white border border-red-200 hover:border-red-400 text-red-800 px-4 py-2 rounded-lg font-bold text-sm shadow-sm transition flex items-center">
                                <Clock className="w-4 h-4 mr-2 text-red-400"/> {sug.start_time} - {sug.end_time}
                            </button>
                        ))}
                    </div>
                </motion.div>
            )}

            {availabilityStatus === 'available' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-green-50 border border-green-100 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-center overflow-hidden">
                    <div className="flex items-center mb-4 md:mb-0">
                        <div className="bg-green-100 p-2 rounded-full mr-4"><CheckCircle2 className="w-8 h-8 text-green-600" /></div>
                        <div>
                            <h3 className="font-bold text-green-900 text-lg tracking-tight mb-1">Perfect! Pitch is available.</h3>
                            <p className="text-sm text-green-700 font-medium">Date: {selectedDate} • {startTime} to {endTime}</p>
                        </div>
                    </div>
                    
                    <button onClick={proceedToBook} className="bg-green-600 hover:bg-green-700 text-white w-full md:w-auto px-8 py-3.5 rounded-xl font-bold shadow-xl shadow-green-600/20 transition transform hover:-translate-y-0.5">
                        <span className="flex items-center justify-center">Proceed to Book <ArrowRight className="w-5 h-5 ml-2" /></span>
                    </button>
                </motion.div>
            )}
        </AnimatePresence>

      </motion.div>
    </div>
  );
};

export default SlotView;
