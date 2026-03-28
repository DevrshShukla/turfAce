import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Settings, Plus, MapPin, IndianRupee, Calendar, CheckCircle, Clock, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const OwnerDashboard = ({ session }) => {
  const [turfs, setTurfs] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Turf Form State
  const [newTurf, setNewTurf] = useState({
    name: '',
    location: '',
    sport_type: 'Football',
    description: '',
    image_url: ''
  });

  // Overview metrics
  const [metrics, setMetrics] = useState({
    totalBookings: 0,
    revenue: 0,
    activeTurfs: 0
  });

  useEffect(() => {
    if (session?.user?.id) {
      fetchDashboardData(session.user.id);
    }
  }, [session]);

  const fetchDashboardData = async (ownerId) => {
    setLoading(true);
    
    // Fetch owner's turfs
    const { data: turfData } = await supabase.from('turfs').select('*').eq('owner_id', ownerId);
    if (turfData) {
      setTurfs(turfData);
      
      const turfIds = turfData.map(t => t.id);
      
      // Fetch bookings for these turfs
      if (turfIds.length > 0) {
        const { data: bookingData } = await supabase.from('bookings')
          // Using native start_time and end_time on bookings table as per new schema
          .select('*, users(name, email, phone), turfs(name)')
          .in('turf_id', turfIds)
          .order('created_at', { ascending: false });

        if (bookingData) {
          setBookings(bookingData);
          
          // Calculate metrics
          const confirmedBookings = bookingData.filter(b => b.status === 'confirmed');
          const totalRev = confirmedBookings.reduce((sum, b) => sum + (parseFloat(b.total_amount) || 0), 0);
          
          setMetrics({
            totalBookings: confirmedBookings.length,
            revenue: totalRev,
            activeTurfs: turfData.filter(t => t.status === 'active').length
          });
        }
      } else {
         setMetrics({
            totalBookings: 0,
            revenue: 0,
            activeTurfs: turfData.filter(t => t.status === 'active').length
          });
      }
    }
    
    setLoading(false);
  };

  const handleAddTurf = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.from('turfs').insert([{
        owner_id: session.user.id,
        name: newTurf.name,
        location: newTurf.location,
        sport_type: newTurf.sport_type,
        description: newTurf.description,
        image_url: newTurf.image_url,
        amenities: ['parking', 'washroom'], // Basic defaults
        status: 'active'
      }]).select();

      if (error) throw error;

      if (data) {
        // Optimistically add to state
        setTurfs(prev => [...prev, data[0]]);
        setMetrics(prev => ({ ...prev, activeTurfs: prev.activeTurfs + 1 }));
        setIsModalOpen(false);
        setNewTurf({ name: '', location: '', sport_type: 'Football', description: '', image_url: '' });
        
        // Let's create an initial dummy slot to make it instantly bookable for the demo
        await supabase.from('turf_slots').insert([{
            turf_id: data[0].id,
            day_of_week: new Date().getDay(),
            start_time: '18:00',
            end_time: '19:00',
            price: 1500,
            slot_duration_min: 60
        }]);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to add pitch: " + err.message);
    }
    
    setIsSubmitting(false);
  };

  const handleDeleteTurf = async (turfId) => {
    if (!window.confirm("Are you sure you want to delete this pitch and all its bookings?")) return;
    try {
        const { error } = await supabase.from('turfs').delete().eq('id', turfId);
        if (error) throw error;
        setTurfs(prev => prev.filter(t => t.id !== turfId));
        setMetrics(prev => ({ ...prev, activeTurfs: prev.activeTurfs - 1 }));
    } catch (err) {
        alert("Failed to delete pitch: " + err.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm("Cancel this booking?")) return;
    try {
        const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', bookingId);
        if (error) throw error;
        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'cancelled' } : b));
    } catch (err) {
        alert("Failed to cancel booking: " + err.message);
    }
  };

  const handleManualBooking = async () => {
    const turfId = prompt("Enter Turf ID (You can copy this from the Pitches list if needed. E.g.: " + (turfs[0]?.id || '') + ")");
    if(!turfId) return;
    
    const bookDate = prompt("Enter Match Date (YYYY-MM-DD):", new Date().toISOString().split('T')[0]);
    if(!bookDate) return;
    
    const startTime = prompt("Enter Start Time (HH:MM):", "18:00");
    const endTime = prompt("Enter End Time (HH:MM):", "19:00");
    const price = prompt("Enter Amount to charge (₹):", "1200");
    
    if(!startTime || !endTime || !price) return;

    // Check availability directly here like the edge function does before forcefully inserting
    const { data: conflicts } = await supabase.from('bookings').select('id')
      .eq('turf_id', turfId)
      .eq('booking_date', bookDate)
      .in('status', ['confirmed', 'pending'])
      .lt('start_time', endTime + ':00')
      .gt('end_time', startTime + ':00');

    if(conflicts && conflicts.length > 0) {
        alert("Conflict Error: That pitch already has a confirmed/pending booking during this time frame.");
        return;
    }

    try {
        const { error } = await supabase.from('bookings').insert([{
            turf_id: turfId,
            user_id: session.user.id, // Using owner's user account for this manual creation
            booking_date: bookDate,
            start_time: startTime + ':00',
            end_time: endTime + ':00',
            status: 'confirmed'
        }]);

        if (error) throw error;
        alert("Manual Booking created successfully!");
        fetchDashboardData(session.user.id);
    } catch(e) {
        alert("Error creating manual booking: " + e.message);
    }
  };

  if (loading) return <div className="h-screen w-screen bg-[var(--color-surface)] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary-container)]"></div></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 w-full bg-[var(--color-surface)] relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-10 gap-4">
        <h1 className="text-4xl font-black text-gray-900 tracking-tighter">Owner Dashboard</h1>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white px-5 py-3 rounded-xl font-bold flex items-center shadow-xl shadow-[var(--color-primary-container)]/20 transition transform hover:-translate-y-1"
        >
          <Plus className="w-5 h-5 mr-2" /> Add New Pitch
        </button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white p-8 rounded-3xl glass-card flex flex-col justify-between shadow-sm border border-gray-100">
          <div className="flex justify-between items-start mb-6">
            <div className="p-3 bg-[var(--color-surface-container-low)] text-[var(--color-primary-container)] rounded-full"><Calendar className="w-6 h-6" /></div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#2D5F3F]">This Month</span>
          </div>
          <div>
            <h3 className="text-gray-500 font-bold uppercase tracking-widest text-sm mb-1">Total Bookings</h3>
            <p className="text-5xl font-black text-gray-900 tracking-tighter">{metrics.totalBookings}</p>
          </div>
        </motion.div>

        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="bg-white p-8 rounded-3xl glass-card flex flex-col justify-between shadow-sm border border-[var(--color-primary-container)]/30">
          <div className="flex justify-between items-start mb-6">
            <div className="p-3 bg-[var(--color-primary-fixed)] text-[var(--color-primary-container)] rounded-full"><IndianRupee className="w-6 h-6" /></div>
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary-container)]">+14% Growth</span>
          </div>
          <div>
            <h3 className="text-[var(--color-primary-container)] font-bold uppercase tracking-widest text-sm mb-1">Net Revenue</h3>
            <p className="text-5xl font-black text-[var(--color-primary-container)] tracking-tighter flex items-center">
              <span className="text-3xl mr-1 font-medium">₹</span>{metrics.revenue.toLocaleString()}
            </p>
          </div>
        </motion.div>

        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="bg-white p-8 rounded-3xl glass-card flex flex-col justify-between shadow-sm border border-gray-100">
          <div className="flex justify-between items-start mb-6">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-full"><MapPin className="w-6 h-6" /></div>
          </div>
          <div>
            <h3 className="text-gray-500 font-bold uppercase tracking-widest text-sm mb-1">Active Pitches</h3>
            <p className="text-5xl font-black text-gray-900 tracking-tighter">{metrics.activeTurfs}</p>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Manage Turfs */}
        <div className="lg:col-span-1 space-y-8">
          <div className="bg-white p-8 rounded-3xl glass-card shadow-sm border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 tracking-tight">Your Pitches</h2>
            <div className="space-y-4">
              {turfs.map(turf => (
                <div key={turf.id} className="p-5 border border-gray-100 rounded-2xl flex justify-between items-center hover:border-[var(--color-primary-container)] transition group bg-[var(--color-surface-container-low)]">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg mb-1">{turf.name}</h3>
                    <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary-container)] mb-1">{turf.sport_type}</p>
                    <p className="text-sm font-medium text-gray-500 flex items-center"><MapPin className="w-3 h-3 mr-1"/>{turf.location}</p>
                  </div>
                  <div className="flex space-x-2">
                      <button onClick={() => handleDeleteTurf(turf.id)} className="text-red-400 hover:text-red-600 hover:bg-red-50 transition p-2 rounded-lg font-bold text-xs uppercase tracking-widest hidden group-hover:block">Delete</button>
                      <button className="text-gray-400 hover:text-[var(--color-primary-container)] transition p-2"><Settings className="w-5 h-5"/></button>
                  </div>
                </div>
              ))}
              {turfs.length === 0 && (
                <div className="text-center py-8 px-4 bg-gray-50 border border-dashed border-gray-200 rounded-2xl">
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-xs mb-3">No Pitches Found</p>
                  <button onClick={() => setIsModalOpen(true)} className="text-[var(--color-primary-container)] font-bold text-sm hover:underline">Add your first Facility</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Recent Bookings Table */}
        <div className="lg:col-span-2">
          <div className="bg-white p-8 rounded-3xl glass-card shadow-sm border border-gray-100 h-full overflow-hidden">
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Recent Bookings</h2>
                <button onClick={handleManualBooking} className="bg-gray-900 text-white px-4 py-2 rounded-xl text-sm font-bold opacity-80 hover:opacity-100 transition shadow-md">Add Booking</button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 uppercase tracking-widest text-xs font-bold text-gray-400">
                    <th className="pb-4 pr-4">Match Date</th>
                    <th className="pb-4 px-4">Time Slot</th>
                    <th className="pb-4 px-4">Amount</th>
                    <th className="pb-4 pl-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.slice(0, 8).map((booking) => (
                    <tr key={booking.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition">
                      <td className="py-5 pr-4 font-bold text-gray-900 whitespace-nowrap">{booking.booking_date}</td>
                      <td className="py-5 px-4 font-medium text-gray-600 whitespace-nowrap flex items-center">
                          <Clock className="w-4 h-4 mr-2 text-gray-400"/> 
                          {booking.start_time?.substring(0,5)} - {booking.end_time?.substring(0,5)}
                      </td>
                      <td className="py-5 px-4 font-bold text-[var(--color-primary-container)] whitespace-nowrap">₹{booking.total_amount || '1200'}</td>
                      <td className="py-5 pl-4 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-2">
                            <span className={`inline-flex flex-row-reverse items-center text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                              booking.status === 'confirmed' ? 'bg-[var(--color-primary-fixed)] text-[var(--color-primary-fixed-variant)]' : 
                              booking.status === 'pending' ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {booking.status === 'confirmed' && <CheckCircle className="w-3 h-3 ml-1 fill-current"/>}
                              {booking.status}
                            </span>
                            
                            {(booking.status === 'confirmed' || booking.status === 'pending') && (
                                <button onClick={() => handleCancelBooking(booking.id)} className="text-[10px] text-red-500 hover:text-red-700 uppercase font-bold tracking-widest hover:underline">Cancel</button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan="4" className="py-16 text-center text-gray-400 font-medium">Bookings will appear here once players start securing pitches.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Add New Turf Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm shadow-2xl z-50 flex justify-center items-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl w-full max-w-lg overflow-hidden border border-gray-100 shadow-2xl flex flex-col max-h-[90vh]"
            >
              <div className="flex justify-between items-center p-6 sm:p-8 border-b border-gray-100">
                <h2 className="text-2xl font-black text-gray-900 tracking-tighter">Add Facility</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition bg-gray-50 p-2 rounded-full"><X className="w-5 h-5"/></button>
              </div>
              
              <div className="p-6 sm:p-8 overflow-y-auto w-full">
                <form onSubmit={handleAddTurf} className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Turf Name</label>
                    <input autoFocus type="text" required value={newTurf.name} onChange={e => setNewTurf({...newTurf, name: e.target.value})} className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none font-medium text-gray-900 transition" placeholder="e.g. Greenfield Pitch" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Google Maps Location</label>
                    <input type="text" required value={newTurf.location} onChange={e => setNewTurf({...newTurf, location: e.target.value})} className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none font-medium text-gray-900 transition" placeholder="e.g. Bandra West, Mumbai" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Cover Image URL (Optional)</label>
                    <input type="url" value={newTurf.image_url} onChange={e => setNewTurf({...newTurf, image_url: e.target.value})} className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none font-medium text-gray-900 transition" placeholder="https://example.com/pitch.jpg" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Primary Sport</label>
                    <select required value={newTurf.sport_type} onChange={e => setNewTurf({...newTurf, sport_type: e.target.value})} className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none font-medium text-gray-900 transition appearance-none">
                      <option value="Football">Football / Futsal</option>
                      <option value="Cricket">Cricket (Box)</option>
                      <option value="Pickleball">Pickleball</option>
                      <option value="Tennis">Tennis</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Description</label>
                    <textarea rows="3" value={newTurf.description} onChange={e => setNewTurf({...newTurf, description: e.target.value})} className="w-full p-4 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none font-medium text-gray-900 transition resize-none" placeholder="Short description of amenities and rules..." />
                  </div>

                  <div className="pt-4 mt-2 border-t border-gray-100 flex justify-end gap-3">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3.5 text-gray-500 font-bold hover:bg-gray-100 rounded-xl transition">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white px-8 py-3.5 rounded-xl font-bold flex items-center shadow-xl shadow-[var(--color-primary-container)]/20 transition transform hover:-translate-y-1 disabled:opacity-50">
                      {isSubmitting ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div> : 'Publish Pitch'}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default OwnerDashboard;
