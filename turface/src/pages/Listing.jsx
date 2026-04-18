import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, MapPin, Star, Filter, Heart, Navigation, IndianRupee, Clock } from 'lucide-react';
import LocationRecommendationPanel from '../components/LocationRecommendationPanel';
import TurfRecommendationCard from '../components/TurfRecommendationCard';

const Listing = ({ session }) => {
  const [turfs, setTurfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterSport, setFilterSport] = useState('');
  const [filterPrice, setFilterPrice] = useState('');
  const [filterSortBy, setFilterSortBy] = useState('rating_desc');
  const [favourites, setFavourites] = useState([]);
  const [showOnlyFavs, setShowOnlyFavs] = useState(false);

  useEffect(() => {
    fetchTurfs();
  }, [search, filterSport, filterPrice, filterSortBy]);

  const fetchTurfs = async () => {
    setLoading(true);
    let query = supabase.from('turfs').select('id, name, location, area, sport_type, status, image_url, price, rating, slots').eq('is_active', true);
    
    // Core Filters
    if (search) {
      query = query.or(`name.ilike.%${search}%,area.ilike.%${search}%,location.ilike.%${search}%`);
    }
    if (filterSport) query = query.eq('sport_type', filterSport);
    if (filterPrice) query = query.lte('price', parseFloat(filterPrice));

    // For ranking/sorting:
    if (filterSortBy === 'rating_desc') {
      query = query.order('rating', { ascending: false });
    } else if (filterSortBy === 'price_asc') {
      query = query.order('price', { ascending: true });
    } else if (filterSortBy === 'price_desc') {
      query = query.order('price', { ascending: false });
    }
    
    const { data } = await query;
    setTurfs(data || []);

    if(session?.user) {
        const savedFavs = JSON.parse(localStorage.getItem(`favs_${session.user.id}`) || '[]');
        setFavourites(savedFavs);
    }
    setLoading(false);
  };

  const handleToggleFavourite = (turfId) => {
      if(!session?.user) return alert("Please Login to save favourites!");
      
      const newFavs = favourites.includes(turfId) 
        ? favourites.filter(id => id !== turfId)
        : [...favourites, turfId];
        
      setFavourites(newFavs);
      localStorage.setItem(`favs_${session.user.id}`, JSON.stringify(newFavs));
  };

  return (
    <div className="w-full bg-[var(--color-surface)] min-h-screen">
      <div className="bg-[#0a0a0a] border-b border-gray-800">
          <LocationRecommendationPanel />
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4 bg-[var(--color-surface-container-high)] p-4 sm:p-6 rounded-3xl shadow-sm border border-gray-800">
        <div className="flex items-center gap-4 w-full lg:w-auto">
            <div className="bg-[var(--color-primary)]/10 p-3 rounded-2xl hidden sm:block">
                <Search className="w-6 h-6 text-[var(--color-primary)]" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-black text-white tracking-tighter">Explore Facilities</h1>
              <p className="text-gray-400 mt-1 font-bold text-sm">Discover {turfs.length} premium pitches around you</p>
            </div>
        </div>
        
        <div className="flex flex-wrap gap-3 w-full lg:w-auto justify-start lg:justify-end items-center">
            
            <button 
                onClick={() => setShowOnlyFavs(!showOnlyFavs)} 
                className={`flex items-center px-4 py-2.5 rounded-full font-bold text-sm transition border ${showOnlyFavs ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)] border-[var(--color-primary)]' : 'bg-[#121212] text-gray-400 border-gray-700 hover:text-white hover:border-gray-500'}`}
            >
                <Heart className={`w-4 h-4 mr-2 ${showOnlyFavs ? 'fill-[var(--color-primary)]' : ''}`} /> Saved
            </button>

          <div className="relative flex-grow min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input 
              type="text" 
              placeholder="Search by name or area..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-full border border-gray-700 focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] outline-none bg-[#121212] font-medium text-sm text-white placeholder-gray-500"
            />
          </div>
          
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-tertiary)]" />
            <select 
              value={filterSport}
              onChange={(e) => setFilterSport(e.target.value)}
              className="pl-9 pr-8 py-2.5 rounded-full border border-[var(--color-tertiary)]/50 focus:border-[var(--color-tertiary)] outline-none appearance-none bg-[var(--color-tertiary)]/10 text-[var(--color-tertiary)] font-bold shadow-sm text-sm"
            >
              <option value="" className="bg-[#121212] text-white">All Sports</option>
              <option value="Football" className="bg-[#121212] text-white">Football / Futsal</option>
              <option value="Cricket" className="bg-[#121212] text-white">Box Cricket</option>
              <option value="Pickleball" className="bg-[#121212] text-white">Pickleball</option>
              <option value="Tennis" className="bg-[#121212] text-white">Tennis</option>
            </select>
          </div>

          <div className="relative hidden sm:block">
            <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <select 
              value={filterPrice}
              onChange={(e) => setFilterPrice(e.target.value)}
              className="pl-9 pr-8 py-2.5 rounded-full border border-gray-700 focus:border-[var(--color-primary)] outline-none appearance-none bg-[#121212] font-bold text-gray-300 shadow-sm text-sm"
            >
              <option value="">Any Budget</option>
              <option value="800">&lt; ₹800 / hr</option>
              <option value="1200">&lt; ₹1200 / hr</option>
              <option value="2000">&lt; ₹2000 / hr</option>
            </select>
          </div>
          
          <div className="relative hidden sm:block">
            <Navigation className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <select 
              value={filterSortBy}
              onChange={(e) => setFilterSortBy(e.target.value)}
              className="pl-9 pr-8 py-2.5 rounded-full border border-gray-700 focus:border-[var(--color-primary)] outline-none appearance-none bg-[#121212] font-bold text-gray-300 shadow-sm text-sm"
            >
              <option value="rating_desc">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {[1,2,3,4].map(i => <div key={i} className="h-[220px] bg-[var(--color-surface-container-high)] rounded-3xl border border-gray-800 animate-pulse"></div>)}
        </div>
      ) : turfs.filter(t => showOnlyFavs ? favourites.includes(t.id) : true).length === 0 ? (
        <div className="text-center py-32 bg-[var(--color-surface-container-high)] rounded-3xl border border-gray-800 border-dashed m-4 shadow-sm">
          <div className="w-20 h-20 bg-[#121212] rounded-full flex items-center justify-center mx-auto mb-6">
            <Search className="w-8 h-8 text-gray-500" />
          </div>
          <h2 className="text-2xl font-display font-black text-white tracking-tight mb-2">No facilities found.</h2>
          <p className="text-gray-400 font-medium max-w-md mx-auto">Try adjusting your filters, expanding your search area, or choosing a different sport.</p>
          {(search || filterSport || filterPrice || showOnlyFavs) && (
              <button onClick={() => { setSearch(''); setFilterSport(''); setFilterPrice(''); setShowOnlyFavs(false); }} className="mt-6 text-[var(--color-primary)] font-bold hover:underline">Clear all filters</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {turfs.filter(t => showOnlyFavs ? favourites.includes(t.id) : true).map(turf => (
            <TurfRecommendationCard 
                key={turf.id} 
                turf={turf}
                isFavourite={favourites.includes(turf.id)} 
                onToggleFavourite={handleToggleFavourite} 
            />
          ))}
        </div>
      )}
      </div>
    </div>
  );
};

export default Listing;
