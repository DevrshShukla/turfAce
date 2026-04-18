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
    <div className="flex-grow flex flex-col items-center overflow-x-hidden bg-[var(--color-surface)] relative min-h-screen">
      {/* Stadium Background Overlay */}
      <div 
        className="absolute inset-0 z-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(to bottom, transparent, #121212 90%), url("https://images.unsplash.com/photo-1518605368461-1ee0632b4b57?q=80&w=2500&auto=format")',
          backgroundPosition: 'center',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat'
        }}
      />
      
      {/* Ambient gradient lights matching the references */}
      <div className="absolute top-[20%] left-0 w-96 h-96 bg-[var(--color-primary)] opacity-[0.03] blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-[30%] right-0 w-[500px] h-[500px] bg-[var(--color-secondary)] opacity-[0.03] blur-[100px] pointer-events-none"></div>

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-32 pb-20">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-left max-w-4xl pt-16"
        >
          <h1 className="text-6xl md:text-8xl font-black tracking-tighter leading-[0.9] mb-8 font-display">
            <span className="text-[var(--color-primary)] block mb-2 neon-text">TURFACE</span>
            <span className="text-gray-400 block text-4xl md:text-6xl font-semibold mb-2">Book Your Game.</span>
            <span className="text-white block">Dominate the Field.</span>
          </h1>

          <div className="flex flex-col sm:flex-row items-start space-y-4 sm:space-y-0 sm:space-x-6 mt-12">
            <Link to={getBookingRoute()}>
              <button className="px-8 py-4 bg-[var(--color-primary)] text-[#121212] font-bold text-lg rounded-full hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(57,255,20,0.3)] flex items-center">
                <svg className="mr-2 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                Manual Booking
              </button>
            </Link>
            
            <Link to={getAiRoute()}>
              <button className="px-8 py-4 bg-[var(--color-surface-container-high)] text-white border border-[var(--color-tertiary)]/30 hover:bg-[#1E1E1E]/80 rounded-full font-bold text-lg transition-all hover:scale-105 active:scale-95 flex items-center shadow-[0_0_15px_rgba(187,134,252,0.1)] group">
                <svg className="mr-2 w-5 h-5 text-[var(--color-tertiary)] group-hover:text-white transition" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
                AI Agent Booking
                <span className="ml-3 bg-[var(--color-secondary)] text-[10px] uppercase font-black px-2 py-0.5 rounded-full track-wider">Beta</span>
              </button>
            </Link>
          </div>
        </motion.div>

        {/* Stats Row */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-32"
        >
          {/* Card 1 */}
          <div className="glass-card rounded-[2rem] p-8">
            <h3 className="text-4xl md:text-5xl font-black text-[var(--color-primary)] font-display flex items-end neon-text">500<span className="text-3xl ml-1">+</span></h3>
            <p className="text-gray-400 font-bold text-sm tracking-widest uppercase mt-2">Verified Turfs</p>
          </div>
          {/* Card 2 */}
          <div className="glass-card rounded-[2rem] p-8">
            <h3 className="text-4xl md:text-5xl font-black text-[var(--color-tertiary)] font-display flex items-end text-shadow-[0_0_8px_rgba(187,134,252,0.5)]">10k<span className="text-3xl ml-1">+</span></h3>
            <p className="text-gray-400 font-bold text-sm tracking-widest uppercase mt-2">Games Played</p>
          </div>
          {/* Card 3 */}
          <div className="glass-card rounded-[2rem] p-8">
            <h3 className="text-4xl md:text-5xl font-black text-white font-display flex items-end">
              4.9 <span className="text-[var(--color-primary)] text-3xl ml-2 drop-shadow-[0_0_8px_rgba(57,255,20,0.5)]">★</span>
            </h3>
            <p className="text-gray-400 font-bold text-sm tracking-widest uppercase mt-2">Average Player Rating</p>
          </div>
        </motion.div>

      </div>
    </div>
  );
};

export default Landing;
