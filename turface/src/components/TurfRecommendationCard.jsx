import React from 'react';
import { MapPin, Navigation, Star, Clock, Heart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TurfRecommendationCard = ({ turf, isFavourite, onToggleFavourite }) => {
    const navigate = useNavigate();

    // Sport-based Theme Selection
    const sportType = turf.sport_type?.toLowerCase() || '';
    let themeBorderHover = 'hover:border-purple-500 hover:shadow-[0_8px_30px_rgb(168,85,247,0.15)]';
    let themeTextClass = 'text-purple-600';
    let themeBgClass = 'bg-purple-50 text-purple-700 border-purple-200';
    let gradientBg = 'bg-gradient-to-r from-purple-600 to-indigo-600';

    if (sportType.includes('football') || sportType.includes('futsal')) {
        themeBorderHover = 'hover:border-blue-500 hover:shadow-[0_8px_30px_rgb(59,130,246,0.15)]';
        themeTextClass = 'text-blue-600';
        themeBgClass = 'bg-blue-50 text-blue-700 border-blue-200';
        gradientBg = 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700';
    } else if (sportType.includes('cricket')) {
        themeBorderHover = 'hover:border-green-500 hover:shadow-[0_8px_30px_rgb(34,197,94,0.15)]';
        themeTextClass = 'text-green-600';
        themeBgClass = 'bg-green-50 text-green-700 border-green-200';
        gradientBg = 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700';
    } else if (sportType.includes('pickleball')) {
        themeBorderHover = 'hover:border-amber-500 hover:shadow-[0_8px_30px_rgb(245,158,11,0.15)]';
        themeTextClass = 'text-amber-600';
        themeBgClass = 'bg-amber-50 text-amber-700 border-amber-200';
        gradientBg = 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600';
    }
    
    // Support either direct images array or image_url. Support slots or fake availability.
    const displayImage = turf.images?.[0] || turf.image_url || `https://source.unsplash.com/800x600/?${sportType || 'football'},turf,${turf.id || Math.random()}`;

    return (
        <div 
            onClick={() => navigate(`/turfs/${turf.id}`)}
            className={`group relative bg-white rounded-3xl border border-gray-100/50 shadow-sm transition-all duration-500 overflow-hidden cursor-pointer flex flex-col sm:flex-row h-auto w-full transform hover:-translate-y-1 ${themeBorderHover}`}
        >
            {/* Left Image Section (40%) */}
            <div className="sm:w-[40%] relative overflow-hidden h-56 sm:h-auto shrink-0 bg-gray-100">
                <img 
                    src={displayImage} 
                    alt={turf.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 ease-in-out group-hover:scale-110"
                />
                
                {/* Gradient Underlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-gray-900/90 via-gray-900/20 to-transparent"></div>
                
                {/* Heart Toggle */}
                {onToggleFavourite && (
                    <button 
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleFavourite(turf.id); }}
                        className="absolute top-4 right-4 z-10 p-2 bg-white/20 backdrop-blur-md rounded-full text-white hover:bg-white/40 transition shadow-sm border border-white/20 hover:scale-110"
                    >
                        <Heart className={`w-5 h-5 ${isFavourite ? 'fill-red-500 text-red-500' : 'text-white'}`} />
                    </button>
                )}

                {/* Top Left Badge */}
                <div className="absolute top-4 left-4">
                    <span className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg shadow-md border ${themeBgClass} backdrop-blur-sm bg-opacity-90`}>
                       {turf.sport_type || 'Sports'}
                    </span>
                </div>

                {/* Bottom Overlay Elements */}
                <div className="absolute bottom-4 left-4 flex gap-2">
                    <div className="flex items-center space-x-1.5 bg-yellow-400 text-yellow-900 px-2 py-1 rounded-md text-[10px] font-black shadow-md border border-yellow-300">
                        <Star className="w-3 h-3 fill-current" />
                        <span>{turf.rating ? parseFloat(turf.rating).toFixed(1) : 'NEW'}</span>
                    </div>
                </div>
            </div>

            {/* Right Content Section (60%) */}
            <div className="sm:w-[60%] p-6 flex flex-col justify-between">
                <div>
                     <div className="flex justify-between items-start mb-2">
                        <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight leading-tight line-clamp-1 decoration-2 underline-offset-4 group-hover:underline">
                            {turf.name}
                        </h3>
                     </div>
                     
                     <div className="flex flex-wrap items-center gap-2 text-gray-500 font-medium text-sm mb-5">
                         <div className="flex items-center bg-gray-50 px-2 py-1 rounded-md">
                             <MapPin className={`w-3.5 h-3.5 mr-1.5 ${themeTextClass}`} />
                             <span className="truncate max-w-[150px]">{turf.area || turf.location || 'Unknown Area'}</span>
                         </div>
                         {turf.distance_label && (
                            <div className="flex items-center bg-gray-50 text-gray-600 px-2 py-1 rounded-md text-xs font-bold shrink-0">
                                <Navigation className="w-3.5 h-3.5 mr-1 text-gray-400" /> {turf.distance_label}
                            </div>
                         )}
                     </div>
                     
                     {/* Slots Display */}
                     {turf.slots && turf.slots.length > 0 ? (
                        <div className="mb-4 bg-gray-50/50 p-3 rounded-2xl border border-gray-100">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center">
                                <Clock className={`w-3.5 h-3.5 mr-1 ${themeTextClass}`} /> Next Available Slots
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {turf.slots.slice(0, 3).map((slot, idx) => (
                                    <span key={idx} className={`px-2 py-1 text-xs font-black rounded-lg border bg-white shadow-sm ${themeTextClass} ${themeBgClass.split(' ')[2]}`}>
                                        {slot}
                                    </span>
                                ))}
                                {turf.slots.length > 3 && (
                                    <span className="text-xs text-gray-400 font-bold self-center px-1">+{turf.slots.length - 3}</span>
                                )}
                            </div>
                        </div>
                     ) : (
                        <div className="mb-4 bg-gray-50/50 p-3 rounded-2xl border border-gray-100">
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center">
                                <Clock className={`w-3.5 h-3.5 mr-1.5 ${themeTextClass}`} /> Availability
                            </p>
                             <div className="flex gap-2">
                                <span className="px-2 py-1 text-xs font-bold rounded-lg bg-white border border-gray-200 text-gray-500 shadow-sm flex items-center">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full mr-2 animate-pulse"></div> Live Available
                                </span>
                             </div>
                        </div>
                     )}
                </div>

                {/* Footer Price & CTAs */}
                <div className="mt-4 pt-5 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
                     <div className="w-full md:w-auto flex flex-row md:flex-col justify-between md:justify-start items-center md:items-start">
                         <p className="text-[10px] sm:text-[11px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Starting At</p>
                         <p className="text-2xl font-black text-gray-900 leading-none">
                            ₹{turf.price || turf.price_per_hour || 1200} <span className="text-xs font-bold text-gray-400 ml-0.5">/hr</span>
                         </p>
                     </div>
                     
                     <div className="flex w-full md:w-auto gap-2.5">
                         <button 
                             onClick={(e) => { e.stopPropagation(); navigate(`/turfs/${turf.id}`); }}
                             className="flex-1 md:flex-none border-2 border-gray-100 text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-200 px-4 py-2.5 rounded-full font-bold text-[11px] sm:text-xs uppercase tracking-widest transition-all active:scale-95"
                         >
                             Details
                         </button>
                         <button 
                             onClick={(e) => { e.stopPropagation(); navigate(`/turfs/${turf.id}?mode=booking`); }}
                             className="flex-1 md:flex-none text-white px-6 py-2.5 rounded-full font-bold text-[11px] sm:text-xs uppercase tracking-widest transition-all active:scale-95 shadow-[0_4px_14px_0_rgba(0,184,92,0.39)] hover:shadow-[0_6px_20px_rgba(0,184,92,0.23)] bg-[#00b85c] hover:bg-[#00a352]"
                         >
                             Book Turf
                         </button>
                     </div>
                </div>
            </div>
        </div>
    );
};

export default TurfRecommendationCard;
