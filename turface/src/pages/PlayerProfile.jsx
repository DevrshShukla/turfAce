import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { User, Calendar, Settings, Clock, CheckCircle, XCircle, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';

const PlayerProfile = ({ session }) => {
  const [activeTab, setActiveTab] = useState('bookings');
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (session?.user?.id) {
      fetchData();
    }
  }, [session]);

  const fetchData = async () => {
    setLoading(true);
    // 1. Fetch Profile
    const { data: profileData } = await supabase.from('users').select('*').eq('id', session.user.id).single();
    if(profileData) setProfile(profileData);

    // 2. Fetch Bookings (past and upcoming)
    const { data: bookingData } = await supabase.from('bookings')
      .select('*, turfs(name, location, sport_type, image_url)')
      .eq('user_id', session.user.id)
      .order('booking_date', { ascending: false });
      
    if(bookingData) setBookings(bookingData);
    setLoading(false);
  };

  const handleCancelBooking = async (id) => {
    if(!window.confirm("Are you sure you want to cancel this booking?")) return;
    const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id);
    if(error){
        alert("Failed to cancel: " + error.message);
    } else {
        fetchData();
    }
  };

  const upcomingBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'pending');
  const pastBookings = bookings.filter(b => b.status === 'completed' || b.status === 'cancelled');

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-gray-100 border-t-[var(--color-primary)] rounded-full animate-spin"></div></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full min-h-[calc(100vh-4rem)] bg-[var(--color-surface)]">
      
      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Sidebar */}
        <div className="w-full md:w-80 flex-shrink-0 space-y-4">
          <div className="bg-white rounded-3xl p-8 glass-card border border-gray-100 shadow-sm text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--color-primary-container)] opacity-5 rounded-full blur-[40px] mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
            
            <div className="w-24 h-24 bg-gradient-to-br from-[var(--color-primary-container)] to-[var(--color-primary)] rounded-full mx-auto mb-4 flex items-center justify-center text-white text-3xl font-black shadow-lg shadow-[var(--color-primary-container)]/20">
              {profile?.name?.charAt(0) || 'U'}
            </div>
            <h2 className="text-xl font-black text-gray-900 tracking-tight">{profile?.name || 'Player'}</h2>
            <p className="text-sm font-medium text-gray-500 mb-6">{profile?.email}</p>
            
            <div className="flex flex-col gap-2">
                <button 
                  onClick={() => setActiveTab('bookings')}
                  className={`flex items-center justify-start w-full px-5 py-3 rounded-xl font-bold text-sm transition ${activeTab === 'bookings' ? 'bg-[var(--color-primary-fixed)] text-[var(--color-primary-fixed-variant)] shadow-sm' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <Calendar className="w-4 h-4 mr-3" /> My Bookings
                </button>
                <button 
                  onClick={() => setActiveTab('settings')}
                  className={`flex items-center justify-start w-full px-5 py-3 rounded-xl font-bold text-sm transition ${activeTab === 'settings' ? 'bg-[var(--color-primary-fixed)] text-[var(--color-primary-fixed-variant)] shadow-sm' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <Settings className="w-4 h-4 mr-3" /> Profile Settings
                </button>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-grow w-full">
            {activeTab === 'bookings' && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-2xl font-black text-gray-900 tracking-tight mb-6">Upcoming Matches</h3>
                  {upcomingBookings.length === 0 ? (
                    <div className="bg-white rounded-3xl p-10 border border-gray-100 border-dashed text-center">
                        <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4"><Calendar className="w-6 h-6 text-gray-400"/></div>
                        <h4 className="text-lg font-bold text-gray-900 mb-2">No upcoming matches</h4>
                        <p className="text-gray-500 text-sm mb-6 font-medium">Head over to explore to book your next game.</p>
                        <Link to="/turfs" className="bg-gray-900 text-white px-6 py-3 rounded-xl font-bold text-sm hover:bg-black transition shadow-md">Explore Pitches</Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {upcomingBookings.map(b => (
                        <div key={b.id} className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div className="flex items-start gap-4">
                                <div className="w-20 h-20 bg-gray-100 rounded-2xl overflow-hidden shrink-0">
                                    {b.turfs?.image_url ? <img src={b.turfs.image_url} alt="turf" className="w-full h-full object-cover" /> : null}
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-900 text-lg mb-1">{b.turfs?.name || 'Unknown Turf'}</h4>
                                    <p className="text-xs font-bold text-[var(--color-primary-container)] uppercase tracking-widest mb-2">{b.booking_date} • {b.start_time?.substring(0,5)} - {b.end_time?.substring(0,5)}</p>
                                    <p className="text-sm text-gray-500 font-medium flex items-center"><MapPin className="w-3 h-3 mr-1"/> {b.turfs?.location}</p>
                                    <p className="text-xs text-gray-400 font-bold mt-1 uppercase tracking-widest">Booking ID: {b.booking_id || `TA${b.id.substring(0, 5).toUpperCase()}`}</p>
                                </div>
                            </div>
                            <div className="flex flex-col items-start md:items-end gap-3 w-full md:w-auto mt-4 md:mt-0 pt-4 md:pt-0 border-t md:border-t-0 border-gray-100">
                                <div className="text-right">
                                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest leading-none mb-1">Amount Paid</p>
                                    <p className="text-2xl font-black text-gray-900 tracking-tighter leading-none">₹{b.total_amount || '1200'}</p>
                                </div>
                                <div className="flex gap-2 w-full md:w-auto">
                                    <button onClick={() => handleCancelBooking(b.id)} className="w-full md:w-auto px-4 py-2 border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl font-bold text-xs uppercase tracking-widest transition">Cancel</button>
                                </div>
                            </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-2xl font-black text-gray-900 tracking-tight mb-6">Past History</h3>
                  <div className="space-y-4">
                    {pastBookings.map(b => (
                        <div key={b.id} className="bg-white/50 rounded-2xl p-5 border border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 opacity-80">
                            <div>
                                <h4 className="font-bold text-gray-900">{b.turfs?.name}</h4>
                                <p className="text-xs text-gray-500 font-medium mb-1">{b.booking_date} • {b.start_time?.substring(0,5)} - {b.end_time?.substring(0,5)}</p>
                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">ID: {b.booking_id || `TA${b.id.substring(0, 5).toUpperCase()}`}</p>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className={`text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full ${b.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                    {b.status}
                                </span>
                                {(b.status === 'completed') && (
                                    <button className="text-[var(--color-primary-container)] hover:underline font-bold text-sm">Write Review</button>
                                )}
                            </div>
                        </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
                <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
                    <h3 className="text-2xl font-black text-gray-900 tracking-tight mb-6">Profile Settings</h3>
                    <div className="space-y-6 max-w-lg">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Full Name</label>
                            <input type="text" defaultValue={profile?.name} className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--color-primary-container)] outline-none font-medium" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Phone Number</label>
                            <input type="tel" placeholder="+91" className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--color-primary-container)] outline-none font-medium" />
                        </div>
                        <button className="bg-gray-900 hover:bg-black text-white px-6 py-3 rounded-xl font-bold shadow-md transition">Save Changes</button>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default PlayerProfile;
