import React, { useState } from 'react';
import { useGeolocation } from '../hooks/useGeolocation';
import { useNearbyTurfs } from '../hooks/useNearbyTurfs';
import TurfRecommendationCard from './TurfRecommendationCard';
import { MapPin, Navigation, Crosshair, AlertCircle, RefreshCw, Map, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const LocationRecommendationPanel = () => {
    const geo = useGeolocation();
    const [radius, setRadius] = useState(10); // km
    const [sport, setSport] = useState('');
    const [manualSearchTrigger, setManualSearchTrigger] = useState(0);

    const { data: turfs, loading: turfsLoading, error } = useNearbyTurfs({
        lat: geo.lat,
        lng: geo.lng,
        radius,
        sport,
        limit: 8,
        shouldRefresh: manualSearchTrigger
    });

    const triggerRefresh = () => {
        setManualSearchTrigger(prev => prev + 1);
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
                <div>
                    <h2 className="text-3xl font-black tracking-tight flex items-center" style={{ color: 'var(--color-primary, #00b85c)' }}>
                        <span className="p-2 rounded-xl mr-3" style={{ backgroundColor: 'rgba(0, 184, 92, 0.1)', color: 'var(--color-primary, #00b85c)' }}>
                            <Navigation className="w-6 h-6" />
                        </span>
                        Turfs Near You
                    </h2>
                    <p className="text-gray-400 font-medium mt-2">Smart recommendations based on your real-time location.</p>
                </div>
                
                {/* Filters */}
                {geo.lat && (
                    <div className="flex bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <select 
                            value={sport} 
                            onChange={(e) => setSport(e.target.value)}
                            className="bg-transparent py-2.5 px-4 font-bold text-gray-700 outline-none border-r border-gray-200 cursor-pointer hover:bg-gray-50"
                        >
                            <option value="">All Sports</option>
                            <option value="Football">Football</option>
                            <option value="Cricket">Cricket</option>
                            <option value="Box Cricket">Box Cricket</option>
                        </select>
                        <select 
                            value={radius} 
                            onChange={(e) => setRadius(Number(e.target.value))}
                            className="bg-transparent py-2.5 px-4 font-bold text-gray-700 outline-none cursor-pointer hover:bg-gray-50"
                        >
                            <option value={5}>Within 5 km</option>
                            <option value={10}>Within 10 km</option>
                            <option value={20}>Within 20 km</option>
                            <option value={50}>Within 50 km</option>
                        </select>
                    </div>
                )}
            </div>

            {/* GPS Loading State */}
            {geo.loading && (
                <div className="bg-gray-50 border border-gray-200 rounded-3xl p-12 text-center flex flex-col items-center justify-center">
                    <div className="relative mb-6">
                        <div className="w-16 h-16 bg-[#4285F4]/10 rounded-full flex items-center justify-center">
                            <Crosshair className="w-8 h-8 text-[#4285F4] animate-pulse" />
                        </div>
                        <div className="absolute inset-0 bg-[#4285F4]/20 rounded-full animate-ping"></div>
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Locating you...</h3>
                    <p className="text-gray-500 font-medium">Finding the nearest active turfs in your area.</p>
                </div>
            )}

            {/* GPS Error or Denied State */}
            {!geo.loading && !geo.lat && (
                 <div className="bg-amber-50 border border-amber-200 rounded-3xl p-8 sm:p-12 text-center max-w-3xl mx-auto shadow-sm">
                    <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <MapPin className="w-8 h-8 text-amber-600" />
                    </div>
                    <h3 className="text-2xl font-black text-gray-900 mb-3">Location Required</h3>
                    <p className="text-gray-600 font-medium mb-8">Please enable location access in your browser to see distance-based turf recommendations around you.</p>
                    
                    <div className="bg-white border border-amber-100 rounded-2xl p-4 flex flex-col sm:flex-row items-center relative shadow-sm max-w-lg mx-auto">
                        <Search className="w-5 h-5 text-gray-400 absolute left-8 hidden sm:block" />
                        <input type="text" placeholder="Or enter your area manually (e.g. Paldi)..." className="w-full bg-transparent outline-none py-2 px-4 sm:pl-12 font-bold text-gray-700" />
                        <button className="w-full sm:w-auto mt-4 sm:mt-0 bg-[#4285F4] hover:bg-[#3367d6] text-white px-6 py-2.5 rounded-xl font-bold transition">Explore</button>
                    </div>
                 </div>
            )}

            {/* API Loading State */}
            {!geo.loading && geo.lat && turfsLoading && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {[1,2,3,4].map(i => <div key={i} className="h-[220px] bg-white rounded-3xl border border-gray-100 animate-pulse shadow-sm"></div>)}
                </div>
            )}

            {/* Data Error State */}
            {!turfsLoading && error && (
                <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-red-800">
                    <AlertCircle className="w-10 h-10 mx-auto mb-4 opacity-50" />
                    <p className="font-bold">Failed to fetch recommendations: {error}</p>
                    <button onClick={triggerRefresh} className="mt-4 bg-red-100 hover:bg-red-200 px-4 py-2 rounded-lg font-bold transition text-sm">Try Again</button>
                </div>
            )}

            {/* Empty Results State */}
            {!turfsLoading && turfs?.length === 0 && !error && geo.lat && (
                <div className="bg-white border border-gray-200 border-dashed rounded-3xl p-16 text-center shadow-sm">
                    <Map className="w-16 h-16 text-gray-300 mx-auto mb-6" />
                    <h3 className="text-2xl font-black text-gray-900 mb-2">No turfs nearby</h3>
                    <p className="text-gray-500 font-medium mb-6">We couldn't find any active turfs within {radius} km.</p>
                    <button onClick={() => setRadius(prev => Math.min(prev * 2, 100))} className="bg-gray-900 hover:bg-gray-800 text-white px-6 py-3 rounded-xl font-bold transition">
                        Expand Search Radius
                    </button>
                </div>
            )}

            {/* Results Grid */}
            {!turfsLoading && turfs?.length > 0 && (
                <div>
                   <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                       <AnimatePresence>
                           {turfs.map((turf, idx) => (
                               <motion.div 
                                  key={turf.id}
                                  initial={{ opacity: 0, y: 20 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: idx * 0.05 }}
                                  layout
                               >
                                   <TurfRecommendationCard turf={turf} />
                               </motion.div>
                           ))}
                       </AnimatePresence>
                   </div>
                   
                   <div className="flex justify-center mt-12">
                       <button onClick={triggerRefresh} className="flex items-center text-gray-500 hover:text-gray-900 font-bold px-4 py-2 border border-gray-200 rounded-xl bg-white shadow-sm transition">
                           <RefreshCw className="w-4 h-4 mr-2" /> Refresh GPS Feed
                       </button>
                   </div>
                </div>
            )}
        </div>
    );
};

export default LocationRecommendationPanel;
