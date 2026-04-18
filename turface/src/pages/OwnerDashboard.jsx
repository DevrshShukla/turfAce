import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Settings, Plus, MapPin, IndianRupee, Calendar, CheckCircle, Clock, X, Grid, QrCode, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import LiveMapPanel from '../components/LiveMapPanel';

const OwnerDashboard = ({ session }) => {
  const [turfs, setTurfs] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Turf Form State
  const initialTurfState = {
    name: '',
    location: '',
    sport_type: 'Football',
    description: '',
    image_url: '',
    price: 500
  };
  const [newTurf, setNewTurf] = useState(initialTurfState);
  const [editingTurfId, setEditingTurfId] = useState(null);

  // Overview metrics
  const [metrics, setMetrics] = useState({
    totalRevenue: 0,
    todayBookings: 0,
    pendingPayments: 0,
    completedPayments: 0,
    activeTurfs: 0
  });

  const [activeTab, setActiveTab] = useState('overview');
  const [trackingBooking, setTrackingBooking] = useState(null);
  
  // Mock Data for Recharts
  const revenueData = [
    { name: 'Mon', revenue: 4000 },
    { name: 'Tue', revenue: 3000 },
    { name: 'Wed', revenue: 5000 },
    { name: 'Thu', revenue: 8000 },
    { name: 'Fri', revenue: 15000 },
    { name: 'Sat', revenue: 22000 },
    { name: 'Sun', revenue: 18000 },
  ];

  useEffect(() => {
    if (session?.user?.id) {
      fetchDashboardData(session.user.id);
    }
  }, [session]);

  const fetchDashboardData = async (ownerId) => {
    setLoading(true);
    
    // Fetch owner's turfs
    const { data: turfData, error: turfError } = await supabase.from('turfs').select('*').eq('owner_id', ownerId).eq('is_active', true).order('created_at', { ascending: false });
    if (turfError) {
      console.error("Fetch Turfs Error:", turfError);
      setLoading(false);
      return;
    }
    if (turfData) {
      setTurfs(turfData);
      
      const turfIds = turfData.map(t => t.id);
      
      // Fetch bookings for these turfs
      if (turfIds.length > 0) {
        const { data: bookingData, error: bookingError } = await supabase.from('bookings')
          .select('*, users(full_name, email, phone), turfs(name, coordinates), live_locations(is_active, updated_at)')
          .in('turf_id', turfIds)
          .order('booking_date', { ascending: false });

        if (bookingError) {
          console.error("Fetch Bookings Error:", bookingError);
        } else if (bookingData) {
          setBookings(bookingData);
          
          // Calculate metrics
          const today = new Date().toISOString().split('T')[0];
          const todayCount = bookingData.filter(b => b.booking_date === today || b.created_at?.startsWith(today)).length;
          const pendingCount = bookingData.filter(b => b.payment_status === 'PARTIAL' || b.payment_status === 'pending').length;
          const completedCount = bookingData.filter(b => b.payment_status === 'FULL' || b.payment_status === 'paid' || b.payment_status === 'completed').length;
          
          const totalRev = bookingData.reduce((sum, b) => {
              if (b.status !== 'cancelled') return sum + (parseFloat(b.total_amount) || 0);
              return sum;
          }, 0);
          
          setMetrics({
            totalRevenue: totalRev,
            todayBookings: todayCount,
            pendingPayments: pendingCount,
            completedPayments: completedCount,
            activeTurfs: turfData.filter(t => t.is_active !== false).length
          });
        }
      } else {
         setMetrics({
            totalRevenue: 0,
            todayBookings: 0,
            pendingPayments: 0,
            completedPayments: 0,
            activeTurfs: turfData.filter(t => t.is_active !== false).length
          });
      }
    }
    
    setLoading(false);
  };

  const handleOpenEdit = async (turf) => {
      setEditingTurfId(turf.id);
      
      // Fetch existing price
      let turfPrice = 500;
      const { data: slotData } = await supabase.from('turf_slots').select('price').eq('turf_id', turf.id).limit(1).single();
      if(slotData) turfPrice = slotData.price;

      setNewTurf({
          name: turf.name,
          location: turf.location,
          sport_type: turf.sport_type || 'Football',
          description: turf.description || '',
          image_url: turf.image_url || '',
          price: turfPrice
      });
      setIsModalOpen(true);
  };

  const handleOpenAdd = () => {
      setEditingTurfId(null);
      setNewTurf(initialTurfState);
      setIsModalOpen(true);
  };

  const handleSaveTurf = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (editingTurfId) {
          // UPDATE EXISTING
          const { data, error } = await supabase.from('turfs').update({
              name: newTurf.name,
              location: newTurf.location,
              sport_type: newTurf.sport_type,
              description: newTurf.description,
              image_url: newTurf.image_url
          }).eq('id', editingTurfId).select();
          
          if (error) throw error;
          
          if (newTurf.price) {
              await supabase.from('turf_slots').update({ price: newTurf.price }).eq('turf_id', editingTurfId);
              await supabase.from('turfs').update({ price: newTurf.price }).eq('id', editingTurfId);
          }

          if (data) {
              setTurfs(prev => prev.map(t => t.id === editingTurfId ? data[0] : t));
          }
      } else {
          // ADD NEW
          const { data, error } = await supabase.from('turfs').insert([{
            owner_id: session.user.id,
            name: newTurf.name,
            location: newTurf.location,
            sport_type: newTurf.sport_type,
            description: newTurf.description,
            image_url: newTurf.image_url,
            amenities: ['parking', 'washroom'], // Basic defaults
            price: newTurf.price,
            is_active: true
          }]).select();

          if (error) throw error;

          if (data) {
            setTurfs(prev => [data[0], ...prev]);
            setMetrics(prev => ({ ...prev, activeTurfs: prev.activeTurfs + 1 }));
            
            // Generate 30-min slots from 06:00 to 22:00 for the entire week
            const generatedSlots = [];
            for(let day=0; day<=6; day++) {
                for(let hour=6; hour<22; hour++) {
                    generatedSlots.push({
                        turf_id: data[0].id, day_of_week: day, 
                        start_time: `${hour.toString().padStart(2, '0')}:00`, 
                        end_time: `${hour.toString().padStart(2, '0')}:30`, 
                        price: newTurf.price, slot_duration_min: 30
                    });
                    generatedSlots.push({
                        turf_id: data[0].id, day_of_week: day, 
                        start_time: `${hour.toString().padStart(2, '0')}:30`, 
                        end_time: `${(hour+1).toString().padStart(2, '0')}:00`, 
                        price: newTurf.price, slot_duration_min: 30
                    });
                }
            }
            await supabase.from('turf_slots').insert(generatedSlots);
          }
      }
      
      setIsModalOpen(false);
      setNewTurf(initialTurfState);
      setEditingTurfId(null);
      
    } catch (err) {
      console.error(err);
      alert("Failed to save pitch: " + err.message);
    }
    
    setIsSubmitting(false);
  };

  const handleDeleteTurf = async (turfId) => {
    if (!window.confirm("Are you sure you want to delete this pitch? This will unlist it from user view.")) return;
    try {
        const today = new Date().toISOString().split('T')[0];
        const { data: futureBookings } = await supabase.from('bookings')
            .select('id')
            .eq('turf_id', turfId)
            .gte('booking_date', today)
            .neq('status', 'cancelled');
        
        if (futureBookings && futureBookings.length > 0) {
            alert("Cannot delete pitch: There are active upcoming bookings. Please cancel them first.");
            return;
        }

        const { error } = await supabase.from('turfs').update({ is_active: false }).eq('id', turfId);
        if (error) throw error;
        
        setTurfs(prev => prev.filter(t => t.id !== turfId));
        setMetrics(prev => ({ ...prev, activeTurfs: prev.activeTurfs - 1 }));
    } catch (err) {
        alert("Failed to delete pitch: " + err.message);
    }
  };

  const handleMarkPaymentFull = async (bookingId) => {
      try {
          const { error } = await supabase.from('bookings').update({ payment_status: 'FULL', remaining_amount: 0 }).eq('id', bookingId);
          if (error) throw error;
          alert("Payment marked as FULL!");
          fetchDashboardData(session.user.id);
      } catch (err) {
          alert("Failed to update payment: " + err.message);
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
    
    const startTime = prompt("Enter Start Time (HH:00 or HH:30):", "18:00");
    const endTime = prompt("Enter End Time (HH:00 or HH:30):", "19:00");
    
    if(!startTime || !endTime) return;
    
    if (!startTime.endsWith(':00') && !startTime.endsWith(':30')) return alert('Start time must be exactly on the hour or half-hour (e.g. 18:00, 18:30).');
    if (!endTime.endsWith(':00') && !endTime.endsWith(':30')) return alert('End time must be exactly on the hour or half-hour.');

    const price = prompt("Enter Amount to charge (₹):", "1200");
    if(!price) return;

    // We can rely on Edge Function or DB trigger. Here we insert and rely on DB trigger 'check_booking_overlap'.
    try {
        const { error } = await supabase.from('bookings').insert([{
            turf_id: turfId,
            user_id: session.user.id, // Using owner's user account for this manual creation
            booking_date: bookDate,
            start_time: startTime + ':00',
            end_time: endTime + ':00',
            total_amount: price,
            status: 'confirmed'
        }]);

        if (error) throw error;
        alert("Manual Booking created successfully! Payment record auto-generated.");
        fetchDashboardData(session.user.id);
    } catch(e) {
        alert("Booking Failed: " + (e.message || 'Unknown error'));
        console.error(e);
    }
  };

  if (loading) return <div className="h-screen w-screen bg-[#121212] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 w-full bg-[#121212] relative min-h-screen">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-10 gap-4">
        <h1 className="text-4xl font-display font-black text-white tracking-tighter neon-text">Owner Dashboard</h1>
        <button 
          onClick={handleOpenAdd}
          className="bg-[var(--color-primary)] hover:bg-[#2eaa10] text-[#121212] px-5 py-3 rounded-xl font-bold flex items-center shadow-[0_0_15px_rgba(57,255,20,0.3)] transition transform hover:-translate-y-1 active:scale-95"
        >
          <Plus className="w-5 h-5 mr-2" /> Add New Pitch
        </button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="bg-[var(--color-surface-container-high)] p-6 rounded-3xl flex flex-col justify-between border border-[var(--color-primary)]/30 shadow-[0_0_20px_rgba(57,255,20,0.05)]">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-[var(--color-primary)]/10 text-[var(--color-primary)] rounded-full border border-[var(--color-primary)]/30"><IndianRupee className="w-5 h-5" /></div>
          </div>
          <div>
            <h3 className="text-[var(--color-primary)] font-bold uppercase tracking-widest text-[10px] mb-1">Total Revenue</h3>
            <p className="text-4xl font-display font-black text-[var(--color-primary)] tracking-tighter flex items-center drop-shadow-[0_0_8px_rgba(57,255,20,0.5)]">
              <span className="text-xl mr-1 font-medium">₹</span>{metrics.totalRevenue.toLocaleString()}
            </p>
          </div>
        </motion.div>

        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-[var(--color-surface-container-high)] p-6 rounded-3xl flex flex-col justify-between border border-gray-800">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-gray-800 text-[var(--color-primary)] rounded-full"><Calendar className="w-5 h-5" /></div>
          </div>
          <div>
            <h3 className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mb-1">Today Bookings</h3>
            <p className="text-3xl font-black text-white tracking-tighter">{metrics.todayBookings}</p>
          </div>
        </motion.div>

        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="bg-[var(--color-surface-container-high)] p-6 rounded-3xl flex flex-col justify-between border border-gray-800">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-orange-900/20 text-orange-400 border border-orange-900/50 rounded-full"><Clock className="w-5 h-5" /></div>
          </div>
          <div>
            <h3 className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mb-1">Pending Payments</h3>
            <p className="text-3xl font-black text-white tracking-tighter">{metrics.pendingPayments}</p>
          </div>
        </motion.div>

        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="bg-[var(--color-surface-container-high)] p-6 rounded-3xl flex flex-col justify-between border border-gray-800">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-green-900/20 text-green-400 border border-green-900/50 rounded-full"><CheckCircle className="w-5 h-5" /></div>
          </div>
          <div>
            <h3 className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mb-1">Completed Payments</h3>
            <p className="text-3xl font-black text-white tracking-tighter">{metrics.completedPayments}</p>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Manage Turfs */}
        <div className="lg:col-span-1 space-y-8">
          <div className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl border border-gray-800">
            <h2 className="text-2xl font-bold text-white mb-6 tracking-tight">Your Pitches</h2>
            <div className="space-y-4">
              {turfs.map(turf => (
                <div key={turf.id} className="p-5 border border-gray-800 rounded-2xl flex justify-between items-center hover:border-[var(--color-primary)] transition group bg-[#1A1A1A]">
                  <div>
                    <h3 className="font-bold text-white text-lg mb-1">{turf.name}</h3>
                    <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary)] mb-1">{turf.sport_type}</p>
                    <p className="text-sm font-medium text-gray-400 flex items-center"><MapPin className="w-3 h-3 mr-1"/>{turf.location}</p>
                  </div>
                  <div className="flex justify-end gap-1 items-center mt-2 w-full pt-3 border-t border-gray-800">
                      <button onClick={() => handleDeleteTurf(turf.id)} className="text-red-400 hover:text-red-300 hover:bg-red-900/20 transition px-3 py-1.5 rounded-lg font-bold text-xs uppercase tracking-widest">Delete</button>
                      <button onClick={() => handleOpenEdit(turf)} className="text-gray-400 hover:text-[var(--color-primary)] hover:bg-gray-800 transition p-2 rounded-lg ml-auto"><Settings className="w-5 h-5"/></button>
                  </div>
                </div>
              ))}
              {turfs.length === 0 && (
                <div className="text-center py-8 px-4 bg-[#1A1A1A] border border-dashed border-gray-700 rounded-2xl">
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-xs mb-3">No Pitches Found</p>
                  <button onClick={handleOpenAdd} className="text-[var(--color-primary)] font-bold text-sm hover:underline">Add your first Facility</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Recent Bookings Table */}
        <div className="lg:col-span-2">
          <div className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl border border-gray-800 h-full overflow-hidden">
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-bold text-white tracking-tight">Recent Bookings</h2>
                <button onClick={handleManualBooking} className="bg-[#1A1A1A] text-white border border-gray-700 hover:border-[var(--color-primary)] px-4 py-2 rounded-xl text-sm font-bold transition shadow-sm">Add Booking</button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-800 uppercase tracking-widest text-xs font-bold text-gray-500">
                    <th className="pb-4 pr-4">Match Date</th>
                    <th className="pb-4 px-4">Time Slot</th>
                    <th className="pb-4 px-4">Amount</th>
                    <th className="pb-4 pl-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.slice(0, 8).map((booking) => (
                    <tr key={booking.id} className="border-b border-gray-800 hover:bg-[#1A1A1A] transition">
                      <td className="py-5 pr-4 whitespace-nowrap">
                          <div className="flex items-center">
                              <p className="font-bold text-gray-200">{booking.booking_date}</p>
                              {booking.live_locations?.[0]?.is_active && (
                                  <span className="ml-2 inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded border border-red-900/50 bg-red-900/20 text-red-400 uppercase">
                                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse mr-1"></span> LIVE
                                  </span>
                              )}
                          </div>
                          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">ID: {booking.booking_id || `TA${booking.id.substring(0, 5).toUpperCase()}`}</p>
                      </td>
                      <td className="py-5 px-4 font-medium text-gray-400 whitespace-nowrap flex items-center">
                          <Clock className="w-4 h-4 mr-2 text-gray-500"/> 
                          {booking.start_time?.substring(0,5)} - {booking.end_time?.substring(0,5)}
                      </td>
                      <td className="py-5 px-4 font-bold text-[var(--color-primary)] whitespace-nowrap">₹{booking.total_amount || '1200'}</td>
                      <td className="py-5 pl-4 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-2">
                            <span className={`inline-flex flex-row-reverse items-center text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider ${
                              booking.payment_status === 'FULL' || booking.payment_status === 'paid' ? 'bg-green-900/20 text-green-400 border border-green-900/50' : 
                              booking.payment_status === 'PARTIAL' ? 'bg-orange-900/20 text-orange-400 border border-orange-900/50' : 'bg-gray-800 text-gray-300 border border-gray-700'
                            }`}>
                              {booking.payment_status === 'FULL' && <CheckCircle className="w-3 h-3 ml-1 fill-current"/>}
                              {booking.payment_status || booking.status}
                            </span>
                            
                            {booking.payment_status === 'PARTIAL' && (
                                <button onClick={() => handleMarkPaymentFull(booking.id)} className="text-[10px] text-[var(--color-primary)] font-bold tracking-widest hover:underline uppercase">Mark FULL</button>
                            )}
                            {(booking.status === 'confirmed' || booking.status === 'pending') && (
                                <button onClick={() => handleCancelBooking(booking.id)} className="text-[10px] text-red-400 hover:text-red-300 uppercase font-bold tracking-widest hover:underline">Cancel</button>
                            )}
                            {booking.live_locations?.[0]?.is_active && (
                                <button onClick={() => setTrackingBooking(booking)} className="mt-1 text-[10px] text-white bg-red-900 hover:bg-red-800 border border-red-800 px-3 py-1 rounded w-full uppercase font-bold tracking-widest flex items-center justify-center transition">
                                    <MapPin className="w-3 h-3 mr-1" /> Track
                                </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan="4" className="py-16 text-center text-gray-500 font-medium">Bookings will appear here once players start securing pitches.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Phase 3: Analytics & Marketing Section */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Revenue Chart */}
          <div className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl border border-gray-800 h-full">
              <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-white tracking-tight">Revenue Trend (7 Days)</h2>
              </div>
              <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={revenueData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1f2937" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} dy={10} />
                          <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} dx={-10} tickFormatter={(val) => `₹${val}`} />
                          <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #374151', backgroundColor: '#1A1A1A', color: 'white', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }} />
                          <Line type="monotone" dataKey="revenue" stroke="var(--color-primary)" strokeWidth={4} dot={{ r: 4, fill: 'var(--color-primary)', strokeWidth: 2, stroke: '#121212' }} activeDot={{ r: 8, stroke: 'var(--color-primary)', fill: 'black' }} />
                      </LineChart>
                  </ResponsiveContainer>
              </div>
          </div>

          {/* Marketing & Operations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              {/* QR Code Walkin */}
              <div className="bg-[#121212] border border-[var(--color-secondary)]/30 p-8 rounded-3xl flex flex-col justify-center items-center text-center shadow-[0_0_20px_rgba(187,134,252,0.1)] relative overflow-hidden h-full">
                  <div className="w-12 h-12 bg-[var(--color-secondary)] rounded-full flex items-center justify-center mb-4 shadow-[0_0_15px_rgba(187,134,252,0.5)] text-white"><QrCode className="w-6 h-6" /></div>
                  <h3 className="text-lg font-black text-white mb-2">Walk-in Payment</h3>
                  <p className="text-sm font-medium text-[var(--color-secondary)] mb-6">Let players scan and pay via UPI instantly on-site.</p>
                  <div className="bg-white p-4 rounded-2xl shadow-sm border-[4px] border-[var(--color-secondary)]/20">
                      <QRCodeSVG value="upi://pay?pa=turface@upi&pn=TurfacePitches&cu=INR" size={120} />
                  </div>
              </div>

              {/* Promos */}
              <div className="bg-[var(--color-surface-container-high)] p-8 rounded-3xl border border-gray-800 flex flex-col shadow-sm h-full">
                  <div className="w-12 h-12 bg-amber-900/20 rounded-full flex items-center justify-center mb-4 text-amber-500 border border-amber-900/50"><Tag className="w-6 h-6" /></div>
                  <h3 className="text-lg font-black text-white mb-2">Promo Codes</h3>
                  <p className="text-sm font-medium text-gray-400 mb-6">Generate discount codes to drive weekend sales.</p>
                  
                  <div className="mt-auto space-y-3">
                      <div className="bg-amber-900/20 border border-amber-900/50 p-3 rounded-xl flex justify-between items-center group cursor-pointer hover:bg-amber-900/40 transition">
                          <span className="font-bold text-amber-400 text-sm">WEEKEND25</span>
                          <span className="text-amber-300 font-bold text-xs uppercase tracking-widest bg-amber-900/50 px-2 py-1 rounded">25% OFF</span>
                      </div>
                      <button className="w-full py-3 bg-[#1A1A1A] border border-gray-800 text-gray-400 hover:border-gray-700 hover:text-white rounded-xl font-bold transition text-sm flex items-center justify-center shadow-sm">
                          <Plus className="w-4 h-4 mr-1" /> New Promo
                      </button>
                  </div>
              </div>
          </div>
      </div>

      {/* Edit/Add Turf Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm shadow-2xl z-50 flex justify-center items-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-[var(--color-surface-container-high)] rounded-3xl w-full max-w-lg overflow-hidden border border-gray-800 shadow-2xl flex flex-col max-h-[90vh]"
            >
              <div className="flex justify-between items-center p-6 sm:p-8 border-b border-gray-800">
                <h2 className="text-2xl font-black text-white tracking-tighter">{editingTurfId ? 'Edit Facility' : 'Add Facility'}</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white transition bg-gray-900 hover:bg-gray-800 p-2 rounded-full"><X className="w-5 h-5"/></button>
              </div>
              
              <div className="p-6 sm:p-8 overflow-y-auto w-full">
                <form onSubmit={handleSaveTurf} className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Turf Name</label>
                    <input autoFocus type="text" required value={newTurf.name} onChange={e => setNewTurf({...newTurf, name: e.target.value})} className="w-full p-4 rounded-xl bg-[#1A1A1A] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] text-white outline-none font-medium transition" placeholder="e.g. Greenfield Pitch" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Google Maps Location</label>
                    <input type="text" required value={newTurf.location} onChange={e => setNewTurf({...newTurf, location: e.target.value})} className="w-full p-4 rounded-xl bg-[#1A1A1A] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] text-white outline-none font-medium transition" placeholder="e.g. Bandra West, Mumbai" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Cover Image URL</label>
                    <input type="url" value={newTurf.image_url} onChange={e => setNewTurf({...newTurf, image_url: e.target.value})} className="w-full p-4 rounded-xl bg-[#1A1A1A] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] text-white outline-none font-medium transition" placeholder="https://example.com/pitch.jpg" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Primary Sport</label>
                    <select required value={newTurf.sport_type} onChange={e => setNewTurf({...newTurf, sport_type: e.target.value})} className="w-full p-4 rounded-xl bg-[#1A1A1A] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] text-white outline-none font-medium transition appearance-none">
                      <option value="Football">Football / Futsal</option>
                      <option value="Cricket">Cricket (Box)</option>
                      <option value="Pickleball">Pickleball</option>
                      <option value="Tennis">Tennis</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Price per 30 Mins (₹)</label>
                    <input type="number" required min="50" step="50" value={newTurf.price} onChange={e => setNewTurf({...newTurf, price: e.target.value})} className="w-full p-4 rounded-xl bg-[#1A1A1A] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] text-white outline-none font-medium transition" placeholder="e.g. 500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Description</label>
                    <textarea rows="3" value={newTurf.description} onChange={e => setNewTurf({...newTurf, description: e.target.value})} className="w-full p-4 rounded-xl bg-[#1A1A1A] border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] text-white outline-none font-medium transition resize-none" placeholder="Short description of amenities and rules..." />
                  </div>

                  <div className="pt-4 mt-2 border-t border-gray-800 flex justify-end gap-3">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3.5 text-gray-400 font-bold hover:bg-gray-800 rounded-xl transition">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="bg-[var(--color-primary)] hover:bg-[#2eaa10] text-[#121212] px-8 py-3.5 rounded-xl font-bold flex items-center shadow-[0_0_15px_rgba(57,255,20,0.3)] transition transform hover:-translate-y-1 active:scale-95 disabled:opacity-50">
                      {isSubmitting ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-[#121212] mr-2"></div> : editingTurfId ? 'Save Changes' : 'Publish Pitch'}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Map Slide-Over Panel */}
      <AnimatePresence>
        {trackingBooking && (
            <LiveMapPanel booking={trackingBooking} onClose={() => setTrackingBooking(null)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default OwnerDashboard;
