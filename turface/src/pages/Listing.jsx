import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, MapPin, Star, Filter } from 'lucide-react';

const TurfCard = ({ id, name, location, sport_type, price, rating, image_url }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    whileHover={{ y: -5 }}
    className="bg-white rounded-2xl overflow-hidden glass-card transition-all"
  >
    <div className="h-48 bg-gray-200 w-full relative">
      <div className="absolute top-4 left-4 bg-[var(--color-primary-container)] text-white text-xs font-bold px-3 py-1 rounded-full">{sport_type}</div>
      {image_url ? (
        <img src={image_url} alt={name} className="object-cover w-full h-full" />
      ) : (
        <img src={`https://source.unsplash.com/800x600/?${sport_type.toLowerCase()},turf,${id}`} alt={name} className="object-cover w-full h-full" />
      )}
    </div>
    <div className="p-6">
      <div className="flex justify-between items-start mb-2">
        <h3 className="text-xl font-bold text-gray-900 tracking-tight">{name}</h3>
        <div className="flex items-center text-sm font-semibold bg-gray-50 text-gray-800 px-2 py-1 rounded-lg">
          <Star className="w-4 h-4 text-yellow-500 mr-1 fill-current" />
          {rating || 'New'}
        </div>
      </div>
      <p className="text-gray-500 text-sm flex items-center mb-6">
        <MapPin className="w-4 h-4 mr-1 text-[var(--color-primary-container)]" />
        {location}
      </p>
      <div className="flex items-center justify-between mt-auto">
        <p className="text-[var(--color-primary)] font-bold text-lg">Starts ₹800 <span className="text-sm font-normal text-gray-500">/hr</span></p>
        <Link to={`/turfs/${id}`}>
          <button className="bg-[var(--color-surface-container-low)] text-[var(--color-primary-container)] hover:bg-[var(--color-primary-container)] hover:text-white px-5 py-2 rounded-xl text-sm font-bold transition">View Slots</button>
        </Link>
      </div>
    </div>
  </motion.div>
);

const Listing = () => {
  const [turfs, setTurfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterSport, setFilterSport] = useState('');

  useEffect(() => {
    fetchTurfs();
  }, [search, filterSport]);

  const fetchTurfs = async () => {
    setLoading(true);
    let query = supabase.from('turfs').select('id, name, location, sport_type, status, image_url').eq('status', 'active');
    
    if (search) {
      query = query.ilike('name', `%${search}%`);
    }
    if (filterSport) {
      query = query.eq('sport_type', filterSport);
    }
    
    const { data } = await query;
    // In real app, we use left join with reviews for avg rating
    setTurfs(data || []);
    setLoading(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tighter">Explore Pitches</h1>
          <p className="text-gray-500 mt-2 font-medium">Find your perfect ground</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <div className="relative flex-grow md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search locations..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--color-primary)] outline-none bg-white shadow-sm"
            />
          </div>
          
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select 
              value={filterSport}
              onChange={(e) => setFilterSport(e.target.value)}
              className="pl-10 pr-8 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--color-primary)] outline-none appearance-none bg-white shadow-sm font-medium text-gray-700"
            >
              <option value="">All Sports</option>
              <option value="Football">Football</option>
              <option value="Cricket">Cricket</option>
              <option value="Pickleball">Pickleball</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1,2,3].map(i => <div key={i} className="h-80 bg-gray-100 rounded-2xl animate-pulse"></div>)}
        </div>
      ) : turfs.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-xl text-gray-500 font-medium">No pitches found matching your criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {turfs.map(turf => (
            <TurfCard key={turf.id} {...turf} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Listing;
