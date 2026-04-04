import React from 'react';
import { MapPin, Navigation, Star, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TurfRecommendationCard = ({ turf }) => {
    const navigate = useNavigate();
    
    return (
        <div 
            onClick={() => navigate(`/checkout/${turf.id}`)}
            className="group relative bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden cursor-pointer flex flex-col h-full transform hover:-translate-y-1"
        >
            {/* Image & Badge Header */}
            <div className="relative h-48 w-full overflow-hidden bg-gray-100">
                <img 
                    src={turf.images?.[0] || 'https://via.placeholder.com/400x300'} 
                    alt={turf.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-gray-900/60 via-transparent to-transparent"></div>
                
                {turf.badge && (
                    <div className="absolute top-4 left-4 bg-[#0f9d58] text-white text-xs font-black px-3 py-1.5 rounded-lg shadow-lg uppercase tracking-widest flex items-center">
                        <Star className="w-3 h-3 mr-1 fill-current" /> {turf.badge}
                    </div>
                )}
                
                <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                    <div className="bg-white/90 backdrop-blur px-3 py-1.5 rounded-xl flex items-center shadow-sm">
                        <Navigation className="w-3.5 h-3.5 text-[#4285F4] mr-1.5" />
                        <span className="text-sm font-bold text-gray-900">{turf.distance_label}</span>
                    </div>
                </div>
            </div>

            {/* Content Body */}
            <div className="p-5 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-2">
                    <h3 className="text-xl font-black text-gray-900 line-clamp-1">{turf.name}</h3>
                    <div className="flex flex-col items-end">
                        <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-bold text-sm flex items-center">
                            <Star className="w-3.5 h-3.5 mr-1 fill-current" /> {turf.rating ? parseFloat(turf.rating).toFixed(1) : 'New'}
                        </span>
                    </div>
                </div>

                <div className="flex items-center text-gray-500 text-sm font-medium mb-4">
                    <MapPin className="w-4 h-4 mr-1.5 shrink-0" />
                    <span className="truncate">{turf.area || 'Unknown Location'}</span>
                </div>

                <div className="mt-auto pt-4 border-t border-gray-50 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-0.5">Price</p>
                        <p className="text-lg font-black text-[#4285F4]">₹{turf.price}<span className="text-xs text-gray-500 font-medium">/hr</span></p>
                    </div>
                    
                    <button className="bg-gray-900 hover:bg-gray-800 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition">
                        View Slots
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TurfRecommendationCard;
