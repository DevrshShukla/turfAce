import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';

const Navbar = ({ session, userRole }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  return (
    <nav className="fixed w-full z-50 bg-white/70 backdrop-blur-lg border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex text-[var(--color-primary)] font-bold text-2xl tracking-tighter">
            <Link to="/">TURFACE.</Link>
          </div>
          <div className="hidden md:flex space-x-8">
            {userRole !== 'turf_admin' && (
              <>
                <Link to="/turfs" className="text-gray-700 hover:text-[var(--color-primary)] transition font-medium">Browse Turfs</Link>
                <Link to="/ai-booking" className="text-gray-700 hover:text-[var(--color-primary)] transition font-medium">AI Booking Assistant</Link>
              </>
            )}
            {userRole === 'turf_admin' && (
              <Link to="/dashboard" className="text-gray-700 hover:text-[var(--color-primary)] transition font-medium">Dashboard</Link>
            )}
          </div>
          <div>
            {session ? (
              <>
                {userRole === 'customer' && (
                  <Link to="/profile" className="text-gray-700 hover:text-primary transition font-medium mr-4">My Profile</Link>
                )}
                <button onClick={handleLogout} className="text-sm font-semibold rounded-lg px-4 py-2 border border-gray-300 hover:bg-gray-100 transition">Logout</button>
              </>
            ) : (
              <Link to="/auth">
                <button className="text-sm font-semibold bg-[var(--color-primary-container)] text-white px-5 py-2.5 rounded-lg hover:opacity-90 shadow-lg transition">Log In / Sign Up</button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
