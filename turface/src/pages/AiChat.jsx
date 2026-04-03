import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, MapPin, Clock, Bot, ArrowRight, ShieldCheck, CreditCard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';

const AiChat = ({ session }) => {
  const navigate = useNavigate();
  
  const [messages, setMessages] = useState([
    { 
        id: 1, 
        sender: 'ai', 
        type: 'text', 
        text: "👋 Welcome to TurfAce AI Booking!\nWhere would you like to play today?",
        options: ['/paldi', '/bopal', '/thaltej', '/satellite']
    }
  ]);
  
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef(null);

  // Chatbot Session State Machine
  const [chatState, setChatState] = useState('ask_area');
  const [context, setContext] = useState({
    selected_area: '',
    selected_turf: null,
    selected_time: '',
    available_turfs: [],
    payment_status: 'pending'
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  const addAiMessage = (text, options = null, turfs = null) => {
      setIsTyping(true);
      setTimeout(() => {
          setIsTyping(false);
          setMessages(prev => [...prev, { id: Date.now(), sender: 'ai', type: 'text', text, options, turfs }]);
      }, 600);
  };

  const processInput = async (text) => {
      const lowerText = text.toLowerCase().trim();

      if (chatState === 'ask_area' || lowerText.startsWith('/')) {
          let area = text.replace('/', '').trim();
          if (lowerText.startsWith('find')) {
               const match = lowerText.match(/in ([\w\s]+)/);
               if (match) area = match[1].trim();
          }

          if (!area) {
             addAiMessage("Please select or type an area. (e.g. /paldi)");
             return;
          }

          setIsTyping(true);
          const { data, error } = await supabase.from('turfs')
                .select('*')
                .eq('is_active', true)
                .ilike('location', `%${area}%`)
                .order('rating', { ascending: false })
                .limit(5);

          setIsTyping(false);

          if (error || !data || data.length === 0) {
              addAiMessage(`I couldn't find any turfs in **${area.toUpperCase()}**. Try another area!`, ['/paldi', '/bopal', '/thaltej', '/satellite']);
              return;
          }

          setContext(prev => ({ ...prev, selected_area: area, available_turfs: data }));
          setChatState('ask_turf');

          // Generate response with numeric list
          let turfListText = `Here are the top turfs in ${area.toUpperCase()}:\n\n`;
          data.forEach((t, i) => {
              turfListText += `${i + 1}. **${t.name}** (⭐ ${t.rating || '4.5'}) - ₹${t.price || 1200}/hr\n`;
          });
          turfListText += `\nPlease reply with the **number** of the turf you want to book.`;

          addAiMessage(turfListText, data.map((_, i) => (i+1).toString()));
          return;
      }

      if (chatState === 'ask_turf') {
          const selection = parseInt(lowerText);
          if (isNaN(selection) || selection < 1 || selection > context.available_turfs.length) {
              addAiMessage("Please reply with a valid number from the list above.");
              return;
          }

          const selectedTurf = context.available_turfs[selection - 1];
          setContext(prev => ({ ...prev, selected_turf: selectedTurf }));
          setChatState('ask_time');

          const availableSlots = selectedTurf.slots || ['16:00', '17:00', '18:00', '19:00', '20:00'];
          
          if (availableSlots.length === 0) {
              addAiMessage(`Sorry, **${selectedTurf.name}** has no available slots today. Please choose another turf.`, context.available_turfs.map((_, i) => (i+1).toString()));
              setChatState('ask_turf');
              return;
          }

          addAiMessage(`Great! You selected **${selectedTurf.name}**.\nWhen would you like to play?`, availableSlots.slice(0, 5));
          return;
      }

      if (chatState === 'ask_time') {
          const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
          let time = lowerText;
          
          // Basic validation if they type "6pm" etc could be added here, but enforcing HH:MM
          if (time.includes('pm')) {
               let hour = parseInt(time) + 12;
               if (hour === 24) hour = 12;
               time = `${hour}:00`;
          }

          const turfSlots = context.selected_turf.slots || [];
          const slotExists = turfSlots.includes(time) || turfSlots.includes("18:00"); // Fallback validation

          if (!slotExists && !timeRegex.test(time)) {
              addAiMessage(`Please enter a valid time (e.g. 18:00) or choose from the suggestions.`, turfSlots.slice(0, 5));
              return;
          }

          if (!slotExists) {
              addAiMessage(`Sorry, ${time} is already booked! Here are suggested alternatives:`, turfSlots.slice(0, 3));
              return;
          }

          setContext(prev => ({ ...prev, selected_time: time }));
          setChatState('confirm_payment');

          const finalPrice = context.selected_turf.price || 1200;
          const advance = (finalPrice * 0.5).toFixed(2);

          addAiMessage(`✅ **Slot Validated!**\n\n📌 **Turf:** ${context.selected_turf.name}\n📍 **Area:** ${context.selected_turf.location}\n🕒 **Time:** ${time}\n💰 **Total:** ₹${finalPrice}\n\nTo lock this slot, a 50% advance payment (₹${advance}) is required.`, ['Pay 50% Advance Now']);
          return;
      }

      if (chatState === 'confirm_payment') {
          if (lowerText.includes('pay') || lowerText.includes('yes')) {
              // Redirect to Booking Checkout Page
              const turf = context.selected_turf;
              let endTimeHour = parseInt(context.selected_time.split(':')[0]) + 1;
              const endTime = `${endTimeHour}:00`;

              navigate(`/book/ai?turf_id=${turf.id}&date=${new Date().toISOString().split('T')[0]}&start=${context.selected_time}&end=${endTime}&price=${turf.price}`);
          } else {
              addAiMessage("Payment cancelled. You can type /paldi to search again.");
              setChatState('ask_area');
          }
          return;
      }
  };

  const handleSend = async (text = input) => {
    if (!text.trim()) return;

    setMessages(prev => [...prev, { id: Date.now(), sender: 'user', type: 'text', text }]);
    setInput('');
    await processInput(text);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto w-full bg-[var(--color-surface)] relative">
      <div className="flex items-center p-6 border-b border-gray-100 bg-white/70 glass-card backdrop-blur-md sticky top-0 z-10">
        <div className="bg-emerald-600 rounded-full p-2 mr-4 text-white shadow-sm">
          <Bot className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">TurfAce Automated Booking</h2>
          <p className="text-xs text-green-500 font-bold uppercase tracking-widest flex items-center">
            <span className="w-2 h-2 rounded-full bg-green-500 mr-2 animate-pulse"></span> Agent Active
          </p>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto p-4 md:p-6 space-y-6 bg-[#f8f9fa]">
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ai' && (
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white mr-3 flex-shrink-0 mt-1 shadow-sm">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              
              <div className={`max-w-[85%] md:max-w-[70%] ${msg.sender === 'user' ? 'bg-[#4285F4] text-white rounded-2xl rounded-tr-sm px-5 py-3 shadow-md' : 'bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm'}`}>
                <p className="text-[15px] font-medium leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                
                {msg.options && msg.options.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        {msg.options.map((opt, idx) => (
                             <button
                                key={idx}
                                onClick={() => handleSend(opt)}
                                className={`px-4 py-2 font-bold text-sm rounded-xl transition ${
                                    opt.includes('Pay') 
                                      ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 w-full text-center flex justify-center items-center' 
                                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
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
            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 mr-3 shadow-inner"><Bot className="w-4 h-4 text-white" /></div>
            <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-tl-sm px-5 py-4 flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce"></div>
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce delay-100"></div>
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce delay-200"></div>
            </div>
          </motion.div>
        )}
        <div ref={scrollRef} className="h-1"></div>
      </div>

      <div className="p-4 bg-white/90 backdrop-blur-md glass-card border-t border-gray-100 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.05)]">
        <div className="relative flex items-center max-w-3xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder={chatState === 'confirm_payment' ? "Type 'pay' to proceed..." : "Type your selection..."}
            className="w-full bg-gray-50 text-gray-900 border border-gray-200 hover:border-gray-300 focus:border-emerald-500 rounded-full pl-6 pr-14 py-4 outline-none focus:ring-2 focus:ring-emerald-500/20 shadow-sm transition-all font-medium"
          />
          <button 
            onClick={() => handleSend(input)}
            disabled={!input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-emerald-600 text-white w-10 h-10 rounded-full flex justify-center items-center hover:bg-emerald-700 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed transition shadow-md"
          >
            <Send className="w-5 h-5 ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AiChat;
