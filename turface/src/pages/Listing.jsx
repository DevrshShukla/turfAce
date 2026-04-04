import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, MapPin, Star, Filter, Heart, Navigation, IndianRupee, Clock } from 'lucide-react';
import LocationRecommendationPanel from '../components/LocationRecommendationPanel';

const TurfCard = ({ id, name, area, sport_type, price, rating, image_url, slots, isFavourite, onToggleFavourite }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    whileHover={{ y: -5 }}
    className="bg-white rounded-2xl overflow-hidden glass-card transition-all relative group"
  >
    <div className="h-48 bg-gray-200 w-full relative">
      <div className="absolute top-4 left-4 bg-[var(--color-primary-container)] text-white text-xs font-bold px-3 py-1 rounded-full z-10 shadow-sm">{sport_type || 'Football'}</div>
      <button 
        onClick={(e) => { e.preventDefault(); onToggleFavourite(id); }}
        className="absolute top-4 right-4 z-10 p-2 bg-white/50 backdrop-blur-md rounded-full text-white hover:bg-white/80 transition shadow-sm"
      >
        <Heart className={`w-5 h-5 ${isFavourite ? 'fill-red-500 text-red-500' : 'text-gray-800'}`} />
      </button>

      {image_url ? (
        <img src={image_url} alt={name} className="object-cover w-full h-full" />
      ) : (
        <img src={`https://source.unsplash.com/800x600/?${sport_type?.toLowerCase() || 'football'},turf,${id}`} alt={name} className="object-cover w-full h-full" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
    </div>
    <div className="p-6 relative">
      <div className="flex justify-between items-start mb-2">
        <h3 className="text-xl font-bold text-gray-900 tracking-tight leading-tight pr-4">{name}</h3>
        <div className="flex items-center text-sm font-black bg-yellow-50 text-yellow-700 px-2 py-1 rounded-lg shrink-0">
          <Star className="w-4 h-4 text-yellow-500 mr-1 fill-current" />
          {rating || '4.5'}
        </div>
      </div>
      <p className="text-gray-500 text-sm flex items-start mb-4 font-medium">
        <MapPin className="w-4 h-4 mr-1 mt-0.5 text-[var(--color-primary-container)] shrink-0" />
        <span className="line-clamp-2">{area || 'Ahmedabad'}</span>
      </p>

      {slots && slots.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Available Slots Today</p>
          <div className="flex flex-wrap gap-2">
            {slots.slice(0, 3).map((slot, idx) => (
              <span key={idx} className="bg-green-50 text-green-700 px-2 py-1 rounded block text-xs font-bold border border-green-200">
                <Clock className="inline w-3 h-3 mr-1 mb-0.5" />{slot}
              </span>
            ))}
            {slots.length > 3 && <span className="text-xs text-gray-500 font-bold self-center">+{slots.length - 3} more</span>}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-100">
        <p className="text-[var(--color-primary)] font-black text-xl flex items-center tracking-tighter">
            <span className="text-sm mr-1 font-bold text-gray-500">starts</span> ₹{price || 800} <span className="text-sm font-medium text-gray-500 ml-1">/hr</span>
        </p>
        <Link to={`/turfs/${id}`}>
          <button className="bg-gray-900 text-white hover:bg-[var(--color-primary-container)] px-5 py-2.5 rounded-xl text-sm font-bold transition shadow-md">Book Slot</button>
        </Link>
      </div>
    </div>
  </motion.div>
);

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
    <div className="w-full">
      <div className="bg-gray-50 border-b border-gray-200">
          <LocationRecommendationPanel />
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4 bg-white p-4 sm:p-6 rounded-3xl shadow-sm border border-gray-100">
        <div className="flex items-center gap-4 w-full lg:w-auto">
            <div className="bg-[#4285F4]/10 p-3 rounded-2xl hidden sm:block">
                <Search className="w-6 h-6 text-[#4285F4]" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-gray-900 tracking-tighter">Explore Facilities</h1>
              <p className="text-gray-500 mt-1 font-bold text-sm">Discover {turfs.length} premium pitches around you</p>
            </div>
        </div>
        
        <div className="flex flex-wrap gap-3 w-full lg:w-auto justify-start lg:justify-end items-center">
            
            <button 
                onClick={() => setShowOnlyFavs(!showOnlyFavs)} 
                className={`flex items-center px-4 py-2.5 rounded-xl font-bold text-sm transition border ${showOnlyFavs ? 'bg-red-50 text-red-600 border-red-200' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'}`}
            >
                <Heart className={`w-4 h-4 mr-2 ${showOnlyFavs ? 'fill-current' : ''}`} /> Saved
            </button>

          <div className="relative flex-grow min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search by name or area..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#4285F4] outline-none bg-white shadow-sm font-medium text-sm"
            />
          </div>
          
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4285F4]" />
            <select 
              value={filterSport}
              onChange={(e) => setFilterSport(e.target.value)}
              className="pl-9 pr-8 py-2.5 rounded-xl border border-[#4285F4]/30 focus:ring-2 focus:ring-[#4285F4] outline-none appearance-none bg-[#f0f4ff] text-[#4285F4] font-bold shadow-sm text-sm"
            >
              <option value="">All Sports</option>
              <option value="Football">Football / Futsal</option>
              <option value="Cricket">Box Cricket</option>
              <option value="Pickleball">Pickleball</option>
              <option value="Tennis">Tennis</option>
            </select>
          </div>

          <div className="relative hidden sm:block">
            <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <select 
              value={filterPrice}
              onChange={(e) => setFilterPrice(e.target.value)}
              className="pl-9 pr-8 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#4285F4] outline-none appearance-none bg-white font-bold text-gray-700 shadow-sm text-sm"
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
              className="pl-9 pr-8 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#4285F4] outline-none appearance-none bg-white font-bold text-gray-700 shadow-sm text-sm"
            >
              <option value="rating_desc">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1,2,3,4,5,6].map(i => <div key={i} className="h-[350px] bg-white rounded-3xl border border-gray-100 animate-pulse"></div>)}
        </div>
      ) : turfs.filter(t => showOnlyFavs ? favourites.includes(t.id) : true).length === 0 ? (
        <div className="text-center py-32 bg-white rounded-3xl border border-gray-100 border-dashed m-4">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Search className="w-8 h-8 text-gray-400" />
          </div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight mb-2">No facilities found.</h2>
          <p className="text-gray-500 font-medium max-w-md mx-auto">Try adjusting your filters, expanding your search area, or choosing a different sport.</p>
          {(search || filterSport || filterPrice || showOnlyFavs) && (
              <button onClick={() => { setSearch(''); setFilterSport(''); setFilterPrice(''); setShowOnlyFavs(false); }} className="mt-6 text-[var(--color-primary-container)] font-bold hover:underline">Clear all filters</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {turfs.filter(t => showOnlyFavs ? favourites.includes(t.id) : true).map(turf => (
            <TurfCard 
                key={turf.id} 
                {...turf} 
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
