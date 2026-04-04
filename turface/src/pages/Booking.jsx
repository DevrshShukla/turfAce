import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { CheckCircle2, AlertCircle, ShieldCheck, Mail, CreditCard, ChevronLeft, Calendar, Smartphone, Wallet } from 'lucide-react';
import { motion } from 'framer-motion';
import LiveLocationTracker from '../components/LiveLocationTracker';

const Booking = ({ session }) => {
  const [searchParams] = useSearchParams();
  const turfId = searchParams.get('turf_id');
  const bookingDate = searchParams.get('date');
  const [slotStart, setSlotStart] = useState(searchParams.get('start'));
  const [slotEnd, setSlotEnd] = useState(searchParams.get('end'));
  const price = searchParams.get('price');
  
  const navigate = useNavigate();

  const [turf, setTurf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [bookingRef, setBookingRef] = useState(null);
  const [bookingUuid, setBookingUuid] = useState(null);
  const [paymentError, setPaymentError] = useState(null);
  
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);

  const basePrice = turf?.price || price || 1200;
  const finalPrice = Math.max(0, parseFloat(basePrice) - discountAmount);
  const advancePayment = (finalPrice * 0.5).toFixed(2);

  useEffect(() => {
    fetchTurfDetails();
  }, [turfId]);

  const fetchTurfDetails = async () => {
    const { data: turfData, error: turfError } = await supabase
      .from('turfs')
      .select('*')
      .eq('id', turfId)
      .single();

    if (turfData) {
      setTurf(turfData);
    } else {
      console.error(turfError);
    }
    setLoading(false);
  };

  const handleApplyPromo = () => {
      if(promoCode.toUpperCase() === 'TURFACE50') {
          setDiscountAmount(50);
          setPromoApplied(true);
      } else if (promoCode.toUpperCase() === 'WELCOME10') {
          setDiscountAmount(parseFloat(basePrice) * 0.1);
          setPromoApplied(true);
      } else {
          alert("Invalid or expired promo code");
      }
  };

  const handlePayment = async () => {
    setProcessing(true);
    setPaymentError(null);

    // AI Challenge Payment Simulation: Frontend Only Wait 2 Seconds
    setTimeout(async () => {
         try {
             // Double Booking Validation Check (Real-time Occupancy)
             const startTimeWithSec = slotStart.includes(':') && slotStart.split(':').length === 2 ? slotStart + ':00' : slotStart;
             const endTimeWithSec = slotEnd.includes(':') && slotEnd.split(':').length === 2 ? slotEnd + ':00' : slotEnd;

             const { data: conflicts, error: conflictErr } = await supabase
                 .from('bookings')
                 .select('id')
                 .eq('turf_id', turf.id)
                 .eq('booking_date', bookingDate)
                 .in('status', ['confirmed', 'pending'])
                 .lt('start_time', endTimeWithSec)
                 .gt('end_time', startTimeWithSec);

             if (conflictErr) throw conflictErr;

             if (conflicts && conflicts.length > 0) {
                 setProcessing(false);
                 alert("Sorry! This slot was just booked by someone else. Please choose another time.");
                 navigate('/turfs');
                 return;
             }

             const bookingIdStr = `TA${Math.floor(10000 + Math.random() * 90000)}`;

             // 1. Insert into BOOKINGS table
             const { data: bookingData, error: bookingError } = await supabase.from('bookings').insert([{
                user_id: session.user.id,
                turf_id: turf.id,
                booking_date: bookingDate,
                start_time: slotStart + ':00',
                end_time: slotEnd + ':00',
                status: 'confirmed',
                total_amount: finalPrice,
                advance_paid: finalPrice * 0.5,
                remaining_amount: finalPrice * 0.5,
                area: turf.location,
                time_slot: `${slotStart} - ${slotEnd}`,
                payment_status: 'PARTIAL',
                booking_id: bookingIdStr
             }]).select().single();

             if (bookingError) throw bookingError;

             setBookingRef(bookingIdStr);
             setBookingUuid(bookingData.id);

             // The booking is now recorded in the 'bookings' table, which is the source of truth for 30-min intervals.

             setProcessing(false);
             setSuccess(true);
         } catch (err) {
             console.error(err);
             setPaymentError(err.message || "Failed to finalize booking");
             setProcessing(false);
         }
      }, 2000);
  };

  if (loading) return <div className="h-screen w-screen bg-[#f0f4ff] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4285F4]"></div></div>;
  if (!turf) return <div className="h-screen flex justify-center items-center bg-[var(--color-surface)]">Details not found.</div>;

  if (success) {
    return (
      <div className="flex-grow flex items-center justify-center p-4 bg-[#f0f4ff] w-full min-h-screen">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white p-10 rounded-3xl shadow-xl border border-gray-100 max-w-lg w-full text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-green-500 opacity-10 blur-[80px] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>

          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring' }} className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-12 h-12 text-[#0f9d58]" />
          </motion.div>
          
          <h2 className="text-3xl font-black text-gray-900 mb-2 tracking-tighter">Booking Confirmed!</h2>
          <p className="text-gray-500 mb-8 font-medium">Your slot at <span className="text-gray-900 font-bold">{turf.name}</span> is securely locked.</p>
          
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-left mb-8">
            <div className="flex justify-between mb-3 border-b border-gray-200 pb-3">
              <span className="text-gray-500 font-medium">Booking ID</span>
              <span className="font-black text-gray-900 tracking-wider text-lg">{bookingRef}</span>
            </div>
            <div className="flex justify-between mb-3">
              <span className="text-gray-500 font-medium">Date</span>
              <span className="font-bold text-[#4285F4]">{bookingDate}</span>
            </div>
            <div className="flex justify-between mb-3">
              <span className="text-gray-500 font-medium">Time Slot</span>
              <span className="font-bold text-[#4285F4]">{slotStart} - {slotEnd}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-medium">Advance Paid</span>
              <span className="font-bold text-[#0f9d58]">₹{advancePayment}</span>
            </div>
          </div>

          <LiveLocationTracker bookingUuid={bookingUuid} session={session} slotStart={slotStart} />

          <div className="flex gap-4 mb-6 mt-6">
            <button className="flex-1 bg-white border border-gray-200 hover:bg-gray-50 text-gray-900 p-4 rounded-xl font-bold shadow-sm transition-all text-sm flex items-center justify-center">
                <Calendar className="w-4 h-4 mr-2" /> Add to Calendar
            </button>
            <button onClick={() => navigate('/profile')} className="flex-1 bg-[#4285F4] hover:bg-[#3367d6] text-white p-4 rounded-xl font-bold shadow-lg shadow-[#4285F4]/20 transition-all text-sm">
                View Matches
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 w-full min-h-[calc(100vh-4rem)]">
         <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-900 font-bold flex items-center mb-8 transition">
            <ChevronLeft className="w-5 h-5 mr-1" /> Back to Selection
         </button>

         <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Summary */}
            <div>
                <h1 className="text-4xl font-black text-gray-900 tracking-tighter mb-8">Checkout</h1>
                
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 mb-6">
                    <h2 className="text-xl font-bold text-gray-900 mb-6 border-b border-gray-100 pb-4">Reservation Details</h2>
                    
                    <div className="flex items-center mb-6">
                        <div className="w-16 h-16 bg-gradient-to-br from-[#4285F4] to-[#3367d6] rounded-xl mr-4 shadow-inner flex items-center justify-center text-white font-bold opacity-80 overflow-hidden">
                            {turf?.image_url ? <img src={turf.image_url} className="w-full h-full object-cover" /> : 'T'}
                        </div>
                        <div>
                            <h3 className="font-black text-xl text-gray-900">{turf.name}</h3>
                            <p className="text-gray-500 font-medium">{turf.area || turf.location}</p>
                        </div>
                    </div>

                    <div className="space-y-4 text-sm font-medium">
                        <div className="flex justify-between bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <span className="text-gray-500 uppercase tracking-widest text-xs font-bold">Date</span>
                            <span className="text-gray-900 font-bold">{bookingDate}</span>
                        </div>
                        <div className="flex justify-between bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <span className="text-gray-500 uppercase tracking-widest text-xs font-bold">Time Slot</span>
                            <span className="text-[#4285F4] font-bold">{slotStart} to {slotEnd}</span>
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-gray-200">
                        {promoApplied && (
                            <div className="flex justify-between items-center bg-green-50 px-4 py-2 rounded-lg font-bold text-sm mb-4">
                                <span className="text-green-700">Promo Discount ({promoCode.toUpperCase()})</span>
                                <span className="text-green-700">-₹{discountAmount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-end mb-2">
                            <span className="text-gray-500 font-bold uppercase tracking-widest text-sm">Total Due</span>
                            <span className="text-2xl font-black text-gray-900 tracking-tighter">₹{finalPrice.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-end">
                            <span className="text-gray-500 font-bold uppercase tracking-widest text-sm">To Pay Now (50%)</span>
                            <span className="text-4xl font-black text-[#4285F4] tracking-tighter">₹{advancePayment}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Payment UI */}
            <div className="bg-white p-8 rounded-3xl shadow-xl shadow-[#4285F4]/5 border border-[#4285F4]/10 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-600 opacity-[0.02] blur-[80px] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>

                <div>
                    <div className="flex justify-between items-center mb-8 border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Payment Method</h2>
                    </div>

                    {paymentError && (
                        <div className="bg-red-50 border border-red-200 p-4 rounded-xl mb-6 flex items-start text-red-700 text-sm font-medium">
                            <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0" /> {paymentError}
                        </div>
                    )}

                    <div className="space-y-4 mb-6">
                        <label className={`block border-2 rounded-2xl p-4 cursor-pointer flex justify-between items-center transition ${paymentMethod === 'upi' ? 'border-[#4285F4] bg-[#f0f4ff]' : 'border-gray-200 hover:border-gray-300'}`}>
                            <div className="flex items-center">
                                <Smartphone className={`w-6 h-6 mr-3 ${paymentMethod === 'upi' ? 'text-[#4285F4]' : 'text-gray-400'}`} />
                                <h4 className={`font-bold text-lg ${paymentMethod === 'upi' ? 'text-[#4285F4]' : 'text-gray-700'}`}>UPI</h4>
                            </div>
                            <input type="radio" name="payment" checked={paymentMethod === 'upi'} onChange={() => setPaymentMethod('upi')} className="w-5 h-5 text-[#4285F4]" />
                        </label>
                        
                        <label className={`block border-2 rounded-2xl p-4 cursor-pointer flex justify-between items-center transition ${paymentMethod === 'card' ? 'border-[#4285F4] bg-[#f0f4ff]' : 'border-gray-200 hover:border-gray-300'}`}>
                            <div className="flex items-center">
                                <CreditCard className={`w-6 h-6 mr-3 ${paymentMethod === 'card' ? 'text-[#4285F4]' : 'text-gray-400'}`} />
                                <h4 className={`font-bold text-lg ${paymentMethod === 'card' ? 'text-[#4285F4]' : 'text-gray-700'}`}>Credit/Debit Card</h4>
                            </div>
                            <input type="radio" name="payment" checked={paymentMethod === 'card'} onChange={() => setPaymentMethod('card')} className="w-5 h-5 text-[#4285F4]" />
                        </label>

                        <label className={`block border-2 rounded-2xl p-4 cursor-pointer flex justify-between items-center transition ${paymentMethod === 'wallet' ? 'border-[#4285F4] bg-[#f0f4ff]' : 'border-gray-200 hover:border-gray-300'}`}>
                            <div className="flex items-center">
                                <Wallet className={`w-6 h-6 mr-3 ${paymentMethod === 'wallet' ? 'text-[#4285F4]' : 'text-gray-400'}`} />
                                <h4 className={`font-bold text-lg ${paymentMethod === 'wallet' ? 'text-[#4285F4]' : 'text-gray-700'}`}>Wallet</h4>
                            </div>
                            <input type="radio" name="payment" checked={paymentMethod === 'wallet'} onChange={() => setPaymentMethod('wallet')} className="w-5 h-5 text-[#4285F4]" />
                        </label>
                    </div>

                    <div className="mb-8">
                        <p className="text-xs font-bold uppercase text-gray-500 mb-2">Have a promo code?</p>
                        <div className="flex gap-2">
                            <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} disabled={promoApplied} placeholder="Enter code" className="flex-1 p-3 rounded-xl border border-gray-200 outline-none font-bold text-sm" />
                            <button onClick={handleApplyPromo} disabled={promoApplied || !promoCode} className="bg-gray-900 text-white px-4 rounded-xl font-bold text-sm disabled:opacity-50">Apply</button>
                        </div>
                    </div>

                     {processing && (
                        <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-10 flex flex-col justify-center items-center rounded-3xl">
                            <div className="w-16 h-16 border-4 border-gray-100 border-t-[#4285F4] rounded-full animate-spin mb-4"></div>
                            <h3 className="text-lg font-bold text-gray-900 tracking-tight">Simulating Payment...</h3>
                        </div>
                    )}
                </div>

                <div className="pt-6 border-t border-gray-100 mt-auto">
                    <button onClick={handlePayment} disabled={processing} className="w-full bg-[#4285F4] hover:bg-[#3367d6] text-white p-5 rounded-2xl font-black text-xl shadow-xl shadow-[#4285F4]/20 transition-all flex justify-center items-center group">
                        Pay 50% Advance: ₹{advancePayment}
                    </button>
                    <div className="flex justify-center items-center mt-4 text-xs font-bold uppercase tracking-widest text-[#0f9d58]">
                        <ShieldCheck className="w-4 h-4 mr-1" /> Safe & Secure Frontend Simulation
                    </div>
                </div>
            </div>
         </div>
    </div>
  );
};
export default Booking;
