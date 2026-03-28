import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { CheckCircle2, AlertCircle, ShieldCheck, Mail, CreditCard, ChevronLeft, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';

const Booking = ({ session }) => {
  const [searchParams] = useSearchParams();
  const turfId = searchParams.get('turf_id');
  const bookingDate = searchParams.get('date');
  const startTime = searchParams.get('start');
  const endTime = searchParams.get('end');
  const price = searchParams.get('price');
  
  const navigate = useNavigate();

  const [turf, setTurf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [bookingRef, setBookingRef] = useState(null);
  const [paymentError, setPaymentError] = useState(null);
  
  // Phase 2 New States
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [splitPayment, setSplitPayment] = useState(false);
  const [groupSize, setGroupSize] = useState(2);

  const finalPrice = Math.max(0, parseFloat(price) - discountAmount);
  const splitAmount = splitPayment ? (finalPrice / groupSize).toFixed(2) : finalPrice.toFixed(2);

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
      // Mock promo logic for Phase 2
      if(promoCode.toUpperCase() === 'TURFACE50') {
          setDiscountAmount(50);
          setPromoApplied(true);
      } else if (promoCode.toUpperCase() === 'WELCOME10') {
          setDiscountAmount(parseFloat(price) * 0.1);
          setPromoApplied(true);
      } else {
          alert("Invalid or expired promo code");
      }
  };

  const handlePayment = async () => {
    setProcessing(true);
    setPaymentError(null);

    try {
      const { data, error } = await supabase.from('bookings').insert([{
        user_id: session.user.id,
        turf_id: turf.id,
        booking_date: bookingDate,
        start_time: startTime + ':00',
        end_time: endTime + ':00',
        status: 'confirmed',
        total_amount: finalPrice, // Add price back for record keeping
      }]).select().single();

      if (error) throw error;

      setBookingRef(data.id.substring(0, 8).toUpperCase());
      
      setTimeout(() => {
        setProcessing(false);
        setSuccess(true);
      }, 2500);

    } catch (err) {
      console.error(err);
      setPaymentError(err.message || "Failed to finalize booking");
      setProcessing(false);
    }
  };

  if (loading) return <div className="h-screen w-screen bg-[var(--color-surface)] flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;
  if (!turf) return <div className="h-screen flex justify-center items-center bg-[var(--color-surface)]">Details not found.</div>;

  if (success) {
    return (
      <div className="flex-grow flex items-center justify-center p-4 bg-[var(--color-surface)] w-full min-h-screen">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white p-10 rounded-3xl shadow-xl border border-gray-100 max-w-lg w-full text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-green-500 opacity-10 blur-[80px] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>

          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring' }} className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-12 h-12 text-green-600" />
          </motion.div>
          
          <h2 className="text-3xl font-black text-gray-900 mb-2 tracking-tighter">Booking Confirmed!</h2>
          <p className="text-gray-500 mb-8 font-medium">Your custom slot at <span className="text-gray-900 font-bold">{turf.name}</span> is securely locked.</p>
          
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-left mb-8">
            <div className="flex justify-between mb-3 border-b border-gray-200 pb-3">
              <span className="text-gray-500 font-medium">Booking Ref</span>
              <span className="font-black text-gray-900 tracking-wider">#{bookingRef}</span>
            </div>
            <div className="flex justify-between mb-3">
              <span className="text-gray-500 font-medium">Date</span>
              <span className="font-bold text-[var(--color-primary-container)]">{bookingDate}</span>
            </div>
            <div className="flex justify-between mb-3">
              <span className="text-gray-500 font-medium">Custom Time</span>
              <span className="font-bold text-[var(--color-primary-container)]">{startTime} - {endTime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-medium">Amount Paid</span>
              <span className="font-bold text-gray-900">₹{finalPrice.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex gap-4 mb-6">
            <button className="flex-1 bg-white border border-gray-200 hover:bg-gray-50 text-gray-900 p-4 rounded-xl font-bold shadow-sm transition-all text-sm flex items-center justify-center">
                <Calendar className="w-4 h-4 mr-2" /> Add to Calendar
            </button>
            <button onClick={() => navigate('/profile')} className="flex-1 bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white p-4 rounded-xl font-bold shadow-lg shadow-[var(--color-primary-container)]/20 transition-all text-sm">
                View Matches
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 w-full bg-[var(--color-surface)] min-h-[calc(100vh-4rem)]">
         <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-900 font-bold flex items-center mb-8 transition">
            <ChevronLeft className="w-5 h-5 mr-1" /> Back Selection
         </button>

         <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Summary */}
            <div>
                <h1 className="text-4xl font-black text-gray-900 tracking-tighter mb-8">Checkout.</h1>
                
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 mb-6">
                    <h2 className="text-xl font-bold text-gray-900 mb-6 border-b border-gray-100 pb-4">Reservation Details</h2>
                    
                    <div className="flex items-center mb-6">
                        <div className="w-16 h-16 bg-gradient-to-br from-[var(--color-primary-container)] to-[var(--color-primary)] rounded-xl mr-4 shadow-inner flex items-center justify-center text-white font-bold opacity-80">
                            {turf?.image_url ? <img src={turf.image_url} className="w-full h-full object-cover rounded-xl" /> : 'T'}
                        </div>
                        <div>
                            <h3 className="font-black text-xl text-gray-900">{turf.name}</h3>
                            <p className="text-gray-500 font-medium">{turf.location}</p>
                        </div>
                    </div>

                    <div className="space-y-4 text-sm font-medium">
                        <div className="flex justify-between bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <span className="text-gray-500 uppercase tracking-widest text-xs font-bold">Date</span>
                            <span className="text-gray-900 font-bold">{bookingDate}</span>
                        </div>
                        <div className="flex justify-between bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <span className="text-gray-500 uppercase tracking-widest text-xs font-bold">Custom Window</span>
                            <span className="text-[var(--color-primary-container)] font-bold">{startTime} to {endTime}</span>
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-gray-200">
                        {promoApplied && (
                            <div className="flex justify-between items-center bg-green-50 px-4 py-2 rounded-lg font-bold text-sm mb-4">
                                <span className="text-green-700">Promo Discount ({promoCode.toUpperCase()})</span>
                                <span className="text-green-700">-₹{discountAmount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-end">
                            <span className="text-gray-500 font-bold uppercase tracking-widest text-sm">Total Due</span>
                            <span className="text-4xl font-black text-gray-900 tracking-tighter">₹{finalPrice.toFixed(2)}</span>
                        </div>
                        {splitPayment && (
                            <div className="mt-4 flex justify-between items-center bg-amber-50 rounded-xl p-4 border border-amber-200">
                                <div>
                                    <span className="text-amber-800 font-bold text-sm block">Splitting with {groupSize} players</span>
                                    <span className="text-amber-700 font-medium text-xs">A payment link will be generated</span>
                                </div>
                                <span className="text-xl font-black text-amber-900">₹{splitAmount} <span className="text-sm">/each</span></span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Payment UI */}
            <div className="bg-white p-8 rounded-3xl shadow-xl shadow-[var(--color-primary)]/5 border border-gray-100 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-600 opacity-[0.02] blur-[80px] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>

                <div>
                    <div className="flex justify-between items-center mb-8 border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Payment Details</h2>
                    </div>

                    {paymentError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6 flex items-start text-sm">
                            <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0" />
                            {paymentError} - If you did not run the SQL commands found in backend_setup.md, this will fail.
                        </div>
                    )}

                    <div className="space-y-4 mb-4">
                        <label className="block border-2 border-[var(--color-primary-container)] bg-[var(--color-primary-fixed)] rounded-2xl p-5 cursor-pointer flex items-center shadow-sm relative overflow-hidden">
                            <input type="radio" name="payment" defaultChecked className="w-5 h-5 text-[var(--color-primary-container)] mr-4 focus:ring-[var(--color-primary-container)] accent-[var(--color-primary-container)]" />
                            <div>
                                <h4 className="font-bold text-[var(--color-primary-focused)] text-lg">UPI / QR Code</h4>
                            </div>
                        </label>
                    </div>

                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 mb-6">
                        <label className="flex items-center cursor-pointer mb-3">
                            <input type="checkbox" checked={splitPayment} onChange={() => setSplitPayment(!splitPayment)} className="w-4 h-4 text-amber-600 rounded mr-3" />
                            <span className="font-bold text-sm text-gray-800">Split Payment with Group</span>
                        </label>
                        {splitPayment && (
                            <div className="flex items-center gap-3 ml-7">
                                <span className="text-xs font-bold text-gray-500 uppercase">Group Size:</span>
                                <input type="number" min="2" max="20" value={groupSize} onChange={(e)=>setGroupSize(parseInt(e.target.value))} className="w-20 p-2 rounded-lg border border-gray-300 font-bold" />
                            </div>
                        )}
                    </div>

                    <div className="mb-8">
                        <p className="text-xs font-bold uppercase text-gray-500 mb-2">Have a promo code?</p>
                        <div className="flex gap-2">
                            <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} disabled={promoApplied} placeholder="Enter code" className="flex-1 p-3 rounded-xl border border-gray-200 outline-none font-bold text-sm" />
                            <button onClick={handleApplyPromo} disabled={promoApplied || !promoCode} className="bg-gray-900 text-white px-4 rounded-xl font-bold text-sm disabled:opacity-50">Apply</button>
                        </div>
                    </div>

                     {processing && (
                        <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-10 flex flex-col justify-center items-center">
                            <div className="w-16 h-16 border-4 border-gray-100 border-t-[var(--color-primary-container)] rounded-full animate-spin mb-4"></div>
                            <h3 className="text-lg font-bold text-gray-900">Processing Payment...</h3>
                        </div>
                    )}
                </div>

                <div className="pt-6 border-t border-gray-100 mt-auto">
                    <button onClick={handlePayment} disabled={processing} className="w-full bg-gray-900 hover:bg-black text-white p-5 rounded-2xl font-black text-xl shadow-xl shadow-gray-900/20 transition-all flex justify-between items-center group">
                        <span>{splitPayment ? `Pay Group Share (₹${splitAmount})` : `Pay ₹${finalPrice.toFixed(2)}`}</span>
                        <span className="flex items-center">Book Slot</span>
                    </button>
                    <div className="flex justify-center items-center mt-4 text-xs font-bold uppercase tracking-widest text-gray-400">
                        <CreditCard className="w-3 h-3 mr-1" /> Payments are 100% secure & encrypted
                    </div>
                </div>
            </div>
         </div>
    </div>
  );
};
export default Booking;
