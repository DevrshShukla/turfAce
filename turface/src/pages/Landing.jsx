import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

const Landing = ({ session, userRole }) => {
  
  const getBookingRoute = () => {
    if (!session) return '/auth';
    return userRole === 'turf_admin' ? '/dashboard' : '/turfs';
  };

  const getAiRoute = () => {
    if (!session) return '/auth';
    return '/ai-booking';
  };

  return (
    <div className="flex-grow flex flex-col justify-center items-center overflow-hidden bg-[var(--color-surface)]">
      {/* Decorative Blur Backgrounds */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[var(--color-primary-container)] opacity-10 blur-3xl rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-[var(--color-secondary)] opacity-10 blur-3xl rounded-full mix-blend-multiply -translate-x-1/2 translate-y-1/2 pointer-events-none"></div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="text-center px-4 max-w-4xl relative z-10"
      >
        <span className="inline-block text-sm font-bold tracking-widest text-[var(--color-primary-container)] uppercase mb-6 bg-[var(--color-surface-container-high)] px-4 py-1 rounded-full">
          The Digital Pavilion
        </span>
        <h1 className="text-6xl md:text-8xl font-black text-gray-900 tracking-tighter leading-tight mb-8">
          Own the <span className="text-[var(--color-primary-container)]">Pitch.</span>
        </h1>
        <p className="text-xl md:text-2xl text-gray-600 mb-12 font-medium max-w-2xl mx-auto leading-relaxed">
          Book championship-grade turf facilities seamlessly. Experience the next era of sports venue management.
        </p>

        <div className="flex flex-col sm:flex-row justify-center items-center space-y-4 sm:space-y-0 sm:space-x-6">
          <Link to={getBookingRoute()}>
            <button className="w-full sm:w-auto px-8 py-4 bg-[var(--color-primary-container)] text-white hover:bg-[var(--color-primary)] rounded-xl font-bold text-lg shadow-xl shadow-[var(--color-primary)]/20 transition-all transform hover:-translate-y-1 flex items-center justify-center">
              Manual Booking
              <svg className="ml-2 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
            </button>
          </Link>
          
          <Link to={getAiRoute()}>
            <button className="w-full sm:w-auto px-8 py-4 bg-white text-[var(--color-primary-container)] border-2 border-[var(--color-primary-container)] hover:bg-gray-50 rounded-xl font-bold text-lg shadow-sm transition-all flex items-center justify-center">
              <svg className="mr-2 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path></svg>
              AI Booking Agent
            </button>
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default Landing;
