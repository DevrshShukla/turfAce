import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, MapPin, Clock, Calendar as CalIcon, Bot, User } from 'lucide-react';
import { Link } from 'react-router-dom';

const AiChat = ({ session }) => {
  const [messages, setMessages] = useState([
    { id: 1, sender: 'ai', type: 'text', text: "Hello! I'm your Turf Assistant. What sport and location are you looking for?" }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage = { id: Date.now(), sender: 'user', type: 'text', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Mock AI response logic
    setTimeout(() => {
      setIsTyping(false);
      const aiResponse = { 
        id: Date.now() + 1, 
        sender: 'ai', 
        type: 'card', 
        parsed: {
          sport: 'Cricket',
          date: 'Tomorrow',
          location: 'East London'
        },
        turfs: [
          { id: '1', name: 'Stratford Cricket Arena', time: '18:00 - 20:00', price: 1600 }
        ]
      };
      setMessages(prev => [...prev, aiResponse]);
    }, 1500);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto w-full bg-[var(--color-surface)] relative">
      <div className="flex items-center p-6 border-b border-gray-100 bg-white/70 glass-card backdrop-blur-md sticky top-0 z-10">
        <div className="bg-[var(--color-primary-container)] rounded-full p-2 mr-4 text-white shadow-sm">
          <Bot className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Turf Assistant</h2>
          <p className="text-xs text-green-500 font-bold uppercase tracking-widest flex items-center">
            <span className="w-2 h-2 rounded-full bg-green-500 mr-2 animate-pulse"></span> Online
          </p>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto p-6 space-y-6">
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ai' && (
                <div className="w-8 h-8 rounded-full bg-[var(--color-primary-container)] flex items-center justify-center text-white mr-3 flex-shrink-0 mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              
              <div className={`max-w-[85%] ${msg.sender === 'user' ? 'bg-[var(--color-primary-container)] text-white rounded-2xl rounded-tr-sm px-6 py-4' : 'bg-white border border-[var(--color-surface-container-highest)] rounded-2xl rounded-tl-sm px-6 py-4 shadow-sm'}`}>
                {msg.type === 'text' && <p className="text-[15px] font-medium leading-relaxed">{msg.text}</p>}
                
                {msg.type === 'card' && (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold text-gray-600 mb-3">Top Matches found for tomorrow</p>
                    {msg.turfs.map(turf => (
                      <div key={turf.id} className="bg-[var(--color-surface-container-low)] border border-[var(--color-surface-container-highest)] rounded-xl p-4 hover:border-[var(--color-primary-container)] transition cursor-pointer">
                        <h4 className="font-bold text-gray-900 mb-1">{turf.name}</h4>
                        <div className="flex items-center text-sm text-gray-500 font-medium space-x-4 mb-4">
                          <span className="flex items-center"><Clock className="w-4 h-4 mr-1 text-[var(--color-primary)]" />{turf.time}</span>
                          <span className="flex items-center font-bold text-[var(--color-primary)]">₹{turf.price}</span>
                        </div>
                        <button className="w-full bg-white border border-[var(--color-primary-container)] text-[var(--color-primary-container)] hover:bg-[var(--color-primary-container)] hover:text-white rounded-lg py-2 text-sm font-bold tracking-wide transition">
                          Select & Book
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              {msg.sender === 'user' && (
                <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 ml-3 flex-shrink-0 mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        
        {isTyping && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="w-8 h-8 rounded-full bg-gray-100 flex flex-shrink-0 mr-3"></div>
            <div className="bg-[var(--color-surface-container-low)] rounded-2xl rounded-tl-sm px-6 py-4 flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"></div>
              <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce delay-100"></div>
              <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce delay-200"></div>
            </div>
          </motion.div>
        )}
        <div ref={scrollRef}></div>
      </div>

      <div className="p-4 bg-white/70 glass-card border-t border-gray-100">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="e.g., Book cricket turf tomorrow 6-8 PM..."
            className="w-full bg-[var(--color-surface-container-low)] text-gray-900 border border-gray-200 rounded-full pl-6 pr-14 py-4 outline-none focus:border-[var(--color-primary-container)] focus:ring-1 focus:ring-[var(--color-primary-container)] transition font-medium"
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-[var(--color-primary-container)] text-white w-10 h-10 rounded-full flex justify-center items-center hover:bg-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
          >
            <Send className="w-5 h-5 ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AiChat;
