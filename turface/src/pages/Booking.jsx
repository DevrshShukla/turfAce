import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle, AlertCircle, IndianRupee, MapPin } from 'lucide-react';

const Booking = ({ session }) => {
  const { slot_id } = useParams();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const date = queryParams.get('date');
  const navigate = useNavigate();

  const [slot, setSlot] = useState(null);
  const [turf, setTurf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [bookingStatus, setBookingStatus] = useState('idle'); // idle, processing, success, failed

  useEffect(() => {
    fetchSlotAndTurf();
  }, [slot_id]);

  const fetchSlotAndTurf = async () => {
    const { data: slotData } = await supabase.from('turf_slots').select('*').eq('id', slot_id).single();
    if (slotData) {
      setSlot(slotData);
      const { data: turfData } = await supabase.from('turfs').select('*').eq('id', slotData.turf_id).single();
      setTurf(turfData);
    }
    setLoading(false);
  };

  const handleBooking = async () => {
    if (!session) {
      navigate('/auth');
      return;
    }
    
    setBookingStatus('processing');
    try {
      // 1. Create purely pending booking covering Q26
      const { data: booking, error: bkr_err } = await supabase.from('bookings').insert([{
        user_id: session.user.id,
        turf_id: turf.id,
        slot_id: slot.id,
        booking_date: date,
        total_amount: slot.price,
        status: 'pending',
        notes: `Payment via ${paymentMethod}`
      }]).select().single();

      if (bkr_err) throw bkr_err;

      // 2. Simulate payment gateway processing
      setTimeout(async () => {
        // 3. Confirm booking after payment simulating webhook Q27 (in real world this is via webhook)
        const { error: conf_err } = await supabase.from('bookings')
          .update({ status: 'confirmed' })
          .eq('id', booking.id)
          .eq('status', 'pending');

        if (conf_err) {
          setBookingStatus('failed');
        } else {
          setBookingStatus('success');
        }
      }, 2000);

    } catch (e) {
      console.error(e);
      setBookingStatus('failed');
    }
  };

  if (loading) return <div className="h-screen w-screen flex justify-center items-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div></div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 w-full">
      {bookingStatus === 'success' ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-3xl p-10 glass-card text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-[var(--color-primary-container)]"></div>
          <CheckCircle className="w-20 h-20 text-[var(--color-primary-container)] mx-auto mb-6" />
          <h1 className="text-4xl font-black text-gray-900 tracking-tighter mb-4">Pitch Secured.</h1>
          <p className="text-gray-500 font-medium mb-8 text-lg">Your booking at {turf?.name} is confirmed for {date}. Prepare for the match!</p>
          <Link to="/turfs">
            <button className="bg-[var(--color-primary-container)] text-white w-full py-4 rounded-xl font-bold text-lg hover:bg-[var(--color-primary)] transition">Explore More</button>
          </Link>
        </motion.div>
      ) : bookingStatus === 'failed' ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-3xl p-10 glass-card text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-red-500"></div>
          <AlertCircle className="w-20 h-20 text-red-500 mx-auto mb-6" />
          <h1 className="text-4xl font-black text-gray-900 tracking-tighter mb-4">Transaction Failed</h1>
          <p className="text-gray-500 font-medium mb-8 text-lg">We couldn't process your booking. The slot may have been taken.</p>
          <button onClick={() => setBookingStatus('idle')} className="bg-[var(--color-surface-container-low)] text-[var(--color-primary)] w-full py-4 rounded-xl font-bold text-lg hover:bg-[var(--color-surface-container-highest)] transition">Try Again</button>
        </motion.div>
      ) : (
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-3xl glass-card p-8 md:p-12 shadow-sm border border-gray-100">
          <h1 className="text-3xl font-black text-gray-900 tracking-tighter mb-8 pb-4 border-b border-gray-100">Booking Summary</h1>
          
          <div className="flex flex-col space-y-6 mb-10">
            <div>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Facility</p>
              <p className="text-2xl font-bold text-[var(--color-primary-container)]">{turf?.name}</p>
              <p className="text-sm text-gray-500 flex items-center font-medium"><MapPin className="w-4 h-4 mr-1" />{turf?.location}</p>
            </div>
            
            <div className="flex space-x-12">
              <div>
                <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Date</p>
                <p className="text-xl font-bold text-gray-900">{date}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Time</p>
                <p className="text-xl font-bold text-gray-900">{slot?.start_time.substring(0,5)} - {slot?.end_time.substring(0,5)}</p>
              </div>
            </div>
          </div>

          <div className="bg-[var(--color-surface-container-low)] rounded-2xl p-6 mb-8">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">Payment Method</h3>
            <div className="flex space-x-4">
              {['upi', 'card'].map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`flex-1 py-3 rounded-xl border-2 font-bold uppercase tracking-wider transition ${
                    paymentMethod === method ? 'border-[var(--color-primary-container)] bg-[var(--color-primary-fixed)] text-[var(--color-primary-fixed-variant)]' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center mb-10 pb-4 border-b border-gray-100">
            <p className="text-gray-500 font-semibold text-lg">Total Amount</p>
            <p className="text-4xl font-black text-gray-900 flex items-center"><IndianRupee className="w-8 h-8 opacity-50" /> {slot?.price}</p>
          </div>

          <button 
            disabled={bookingStatus === 'processing' || !session}
            onClick={handleBooking} 
            className="w-full bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white py-4 rounded-xl font-bold text-lg shadow-xl shadow-[var(--color-primary-container)]/20 transition-all transform hover:-translate-y-1 flex items-center justify-center"
          >
            {bookingStatus === 'processing' ? (
               <span className="flex items-center"><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>Processing...</span>
            ) : !session ? 'Login to Confirm' : 'Confirm Booking'}
          </button>
        </motion.div>
      )}
    </div>
  );
};

export default Booking;
