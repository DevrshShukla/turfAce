import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, MapPin, Clock, Bot, ArrowRight, ShieldCheck, CreditCard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';

const AiChat = ({ session }) => {
  const navigate = useNavigate();
  
  // Unique session ID generator
  const [sessionId] = useState(() => Math.random().toString(36).substring(2, 15));
  
  // Internal state
  const [messages, setMessages] = useState([{ id: 1, sender: 'ai', type: 'text', text: "Hello! I'm your AI Turf Assistant. What sport do you want to play, and when?" }]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatState, setChatState] = useState('IDLE');
  const [paymentData, setPaymentData] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  const addAiMessage = (text, options = null, turfs = null) => {
      setMessages(prev => [...prev, { id: Date.now(), sender: 'ai', type: 'text', text, options, turfs }]);
  };

  const processInput = async (text) => {
      setIsTyping(true);
      try {
          const { data: { session: currentSession } } = await supabase.auth.getSession();
          const token = currentSession?.access_token;
          
          const response = await fetch("http://localhost:9000/chat-message", {
              method: 'POST',
              headers: {
                  'Content-Type': 'application/json',
                  ...(token ? { 'Authorization': `Bearer ${token}` } : {})
              },
              body: JSON.stringify({
                  message: text,
                  session_id: sessionId,
                  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
                  supabaseKey: import.meta.env.VITE_SUPABASE_ANON_KEY
              })
          });

          if (!response.ok) {
              const errJson = await response.json().catch(() => null);
              throw new Error(errJson?.displayError || errJson?.error || await response.text());
          }

          const result = await response.json();
          
          setChatState(result.chatState || 'IDLE');
          
          if (result.paymentData) {
              setPaymentData(result.paymentData);
          }

          // Format options depending on the state
          let options = [];
          if (result.chatState === 'TURF_SELECTED' && result.turfCards) {
              options = result.turfCards.map((_, i) => (i + 1).toString());
          } else if (result.chatState === 'SLOT_CONFIRMED') {
              options = ['Yes, Confirm', 'Cancel'];
          } else if (result.chatState === 'BOOKING_PENDING') {
              options = ['Pay Now', 'Cancel'];
          }

          // Build turf list text if available
          let replyText = result.reply;
          if (result.turfCards && result.turfCards.length > 0) {
              replyText += "\n\n";
              result.turfCards.forEach((t, i) => {
                  replyText += `${i + 1}. **${t.name}** (⭐ ${t.rating || '4.5'}) - ₹${t.price_per_hour || t.price || 1200}/hr\n`;
              });
          }

          setIsTyping(false);
          addAiMessage(replyText, options.length > 0 ? options : null, result.turfCards);

      } catch (error) {
          console.error("Chat Error:", error);
          setIsTyping(false);
          addAiMessage(`Error: ${error.message}`);
      }
  };

  const handleSend = async (text = input) => {
    if (!text.trim()) return;

    if (text === 'Pay Now' && paymentData) {
        // Mock payment via redirect since actual Razorpay wrapper requires keys
        navigate(`/book/ai?turf_id=${paymentData.turf_id}&date=${paymentData.date}&start=${paymentData.start_time}&end=${parseInt(paymentData.start_time.split(':')[0]) + 1}:00&price=${paymentData.amount}`);
        return;
    }

    setMessages(prev => [...prev, { id: Date.now(), sender: 'user', type: 'text', text }]);
    setInput('');
    await processInput(text);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto w-full bg-[#121212] relative border-l border-r border-gray-800/50">
      <div className="flex items-center p-6 border-b border-gray-800 bg-[#121212]/80 glass-card backdrop-blur-md sticky top-0 z-10">
        <div className="bg-[var(--color-primary)] rounded-full p-2 mr-4 text-[#121212] shadow-[0_0_15px_rgba(57,255,20,0.4)]">
          <Bot className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-display font-bold text-white tracking-tight">TurfAce Automated Booking</h2>
          <p className="text-xs text-[var(--color-primary)] font-bold uppercase tracking-widest flex items-center mt-0.5">
            <span className="w-2 h-2 rounded-full bg-[var(--color-primary)] mr-2 animate-pulse shadow-[0_0_5px_rgba(57,255,20,0.8)]"></span> Agent Active
          </p>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto p-4 md:p-6 space-y-6 bg-[#0a0a0a]">
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ai' && (
                <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-[#121212] mr-3 flex-shrink-0 mt-1 shadow-[0_0_10px_rgba(57,255,20,0.3)]">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              
              <div className={`max-w-[85%] md:max-w-[70%] ${msg.sender === 'user' ? 'bg-[var(--color-tertiary)] text-[#121212] rounded-3xl rounded-tr-sm px-6 py-4 shadow-[0_0_15px_rgba(187,134,252,0.2)]' : 'bg-[#1A1A1A] border border-gray-800 rounded-3xl rounded-tl-sm px-6 py-4 shadow-sm text-gray-300'}`}>
                <p className="text-[15px] font-medium leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                
                {msg.options && msg.options.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-2">
                        {msg.options.map((opt, idx) => (
                             <button
                                key={idx}
                                onClick={() => handleSend(opt)}
                                className={`px-4 py-2 font-bold text-sm rounded-xl transition ${
                                    opt.includes('Pay') 
                                      ? 'bg-[var(--color-primary)] text-[#121212] shadow-[0_0_10px_rgba(57,255,20,0.3)] hover:bg-[#2eaa10] w-full text-center flex justify-center items-center active:scale-95' 
                                      : 'bg-[#121212] text-[var(--color-primary)] border border-[var(--color-primary)]/40 hover:bg-[var(--color-primary)] hover:text-[#121212]'
                                }`}
                             >
                                 {opt.includes('Pay') && <CreditCard className="w-4 h-4 mr-2" />}
                                 {opt}
                             </button>
                        ))}
                    </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {isTyping && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="w-8 h-8 rounded-full bg-[#1A1A1A] border border-gray-800 flex items-center justify-center flex-shrink-0 mr-3 shadow-inner"><Bot className="w-4 h-4 text-gray-500" /></div>
            <div className="bg-[#1A1A1A] border border-gray-800 shadow-sm rounded-3xl rounded-tl-sm px-5 py-4 flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-bounce shadow-[0_0_5px_rgba(57,255,20,0.8)]"></div>
              <div className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-bounce shadow-[0_0_5px_rgba(57,255,20,0.8)] delay-100"></div>
              <div className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-bounce shadow-[0_0_5px_rgba(57,255,20,0.8)] delay-200"></div>
            </div>
          </motion.div>
        )}
        <div ref={scrollRef} className="h-1"></div>
      </div>

      <div className="p-4 bg-[#121212]/90 backdrop-blur-md glass-card border-t border-gray-800 shadow-[0_-4px_20px_-10px_rgba(57,255,20,0.05)]">
        <div className="relative flex items-center max-w-3xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder={chatState === 'confirm_payment' ? "Type 'pay' to proceed..." : "Type your selection..."}
            className="w-full bg-[#1A1A1A] text-white border border-gray-800 hover:border-gray-700 focus:border-[var(--color-primary)] rounded-full pl-6 pr-14 py-4 outline-none focus:ring-1 focus:ring-[var(--color-primary)] transition-all font-medium placeholder-gray-500"
          />
          <button 
            onClick={() => handleSend(input)}
            disabled={!input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-[var(--color-primary)] text-[#121212] w-10 h-10 rounded-full flex justify-center items-center hover:bg-[#2eaa10] hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed transition shadow-[0_0_10px_rgba(57,255,20,0.3)]"
          >
            <Send className="w-5 h-5 ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AiChat;
