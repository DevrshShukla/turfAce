import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import Navbar from './components/Navbar';
import PlayerAuth from './pages/PlayerAuth';
import OwnerAuth from './pages/OwnerAuth';
import Landing from './pages/Landing';
import Listing from './pages/Listing';
import SlotView from './pages/SlotView';
import Booking from './pages/Booking';
import AiChat from './pages/AiChat';
import OwnerDashboard from './pages/OwnerDashboard';
import PlayerProfile from './pages/PlayerProfile';

function App() {
  const [session, setSession] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      fetchUserRole(session?.user?.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      fetchUserRole(session?.user?.id);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserRole = async (userId) => {
    if (!userId) {
      setUserRole(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase.from('users').select('role').eq('id', userId).single();
    if (data) {
      setUserRole(data.role);
    }
    setLoading(false);
  };

  if (loading) {
    return <div className="h-screen w-screen bg-surface flex justify-center items-center"><div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div></div>;
  }

  return (
    <Router>
      <div className="min-h-screen bg-surface flex flex-col text-gray-900">
        <Navbar session={session} userRole={userRole} />
        <main className="flex-grow flex flex-col relative w-full pt-16">
          <Routes>
            <Route path="/" element={<Landing session={session} userRole={userRole} />} />
            <Route path="/auth" element={!session ? <PlayerAuth /> : <Navigate to={userRole === 'turf_admin' ? '/dashboard' : '/turfs'} />} />
            <Route path="/owner-auth" element={!session ? <OwnerAuth /> : <Navigate to={userRole === 'turf_admin' ? '/dashboard' : '/turfs'} />} />
            <Route path="/turfs" element={userRole === 'customer' ? <Listing session={session} /> : <Navigate to="/" />} />
            <Route path="/turfs/:id" element={userRole === 'customer' ? <SlotView session={session} /> : <Navigate to="/" />} />
            <Route path="/book/:slot_id" element={<Booking session={session} />} />
            <Route path="/ai-booking" element={!session ? <Navigate to="/auth" /> : (userRole === 'customer' ? <AiChat session={session} /> : <Navigate to="/" />)} />
            <Route path="/dashboard" element={userRole === 'turf_admin' ? <OwnerDashboard session={session} /> : <Navigate to="/" />} />
            <Route path="/profile" element={userRole === 'customer' ? <PlayerProfile session={session} /> : <Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
