import React, { useState } from 'react';
import { supabase } from '../supabase';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Briefcase } from 'lucide-react';

const Auth = () => {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState('customer'); // 'customer' or 'turf_admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    let authResponse;
    if (isLogin) {
      authResponse = await supabase.auth.signInWithPassword({ email, password });
    } else {
      authResponse = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            phone: phone,
          },
        },
      });
    }

    if (authResponse.error) {
      setError(authResponse.error.message);
    } else if (!isLogin && authResponse.data) {
      // Create user record in 'users' table
      const { user } = authResponse.data;
      if (user) {
        const { error: insertError } = await supabase.from('users').insert([{
          id: user.id,
          email: user.email,
          password_hash: 'managed_by_auth',
          role: role,
          full_name: name || user.email.split('@')[0],
          phone: phone,
        }]);
        if (insertError) {
          setError(insertError.message);
        } else {
           window.location.href = role === 'turf_admin' ? '/dashboard' : '/turfs';
        }
      }
    } else {
      window.location.href = role === 'turf_admin' || authResponse.data?.user?.user_metadata?.role === 'turf_admin' 
        ? '/dashboard' : '/turfs';
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-[calc(100vh-4rem)]">
      <motion.div 
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="hidden md:flex flex-1 bg-[var(--color-primary-container)] texture-bg justify-center items-center p-12 text-white overflow-hidden relative"
      >
        <div className="absolute top-0 right-0 w-96 h-96 bg-[var(--color-primary)] opacity-40 blur-[80px] rounded-full mix-blend-multiply translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-green-800 opacity-40 blur-[80px] rounded-full mix-blend-multiply -translate-x-1/2 translate-y-1/2 pointer-events-none"></div>
        
        <div className="max-w-lg relative z-10">
          <h1 className="text-5xl font-bold mb-6 tracking-tight">The Digital Pavilion.</h1>
          <p className="text-xl text-gray-200">
            Booking sports facilities has never been more elegant. Step into the future of active lifestyle management.
          </p>
        </div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="flex-1 flex justify-center items-center p-8 lg:p-12 overflow-y-auto"
      >
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-gray-200/50 p-10 relative overflow-hidden border border-gray-100">
          <h2 className="text-3xl font-black text-gray-900 mb-2 tracking-tighter">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p className="text-gray-500 mb-8">{isLogin ? 'Sign in to your account.' : 'Join the winning team today.'}</p>

          {/* Role Tabs for Signup & Login tracking (though login is universal, UI distinction helps) */}
          <div className="flex bg-[var(--color-surface-container-low)] p-1 rounded-xl mb-8">
            <button 
              type="button"
              onClick={() => setRole('customer')}
              className={`flex-1 flex justify-center items-center py-2.5 rounded-lg text-sm font-bold transition ${role === 'customer' ? 'bg-white text-[var(--color-primary-container)] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <User className="w-4 h-4 mr-2" /> Player
            </button>
            <button 
              type="button"
              onClick={() => setRole('turf_admin')}
              className={`flex-1 flex justify-center items-center py-2.5 rounded-lg text-sm font-bold transition ${role === 'turf_admin' ? 'bg-white text-[var(--color-primary-container)] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Briefcase className="w-4 h-4 mr-2" /> Pitch Owner
            </button>
          </div>
          
          {error && <div className="bg-[var(--color-error-container)] text-[var(--color-error)] p-4 rounded-xl text-sm mb-6 font-medium">{error}</div>}

          <form onSubmit={handleEmailAuth} className="space-y-5">
            {!isLogin && (
              <>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1.5 uppercase tracking-wide">Full Name</label>
                  <input type="text" required className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none transition" value={name} onChange={e => setName(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1.5 uppercase tracking-wide">Phone Number</label>
                  <input type="tel" required className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none transition" value={phone} onChange={e => setPhone(e.target.value)} />
                </div>
              </>
            )}
            
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5 uppercase tracking-wide">Email</label>
              <input type="email" required className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none transition" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5 uppercase tracking-wide">Password</label>
              <input type="password" required className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-[var(--color-primary-container)] focus:ring-4 focus:ring-[var(--color-primary-container)]/10 outline-none transition" value={password} onChange={e => setPassword(e.target.value)} />
            </div>

            <button disabled={loading} type="submit" className="w-full bg-[var(--color-primary-container)] hover:bg-[var(--color-primary)] text-white font-bold text-lg flex items-center justify-center p-4 rounded-xl shadow-xl shadow-[var(--color-primary-container)]/20 transition-all hover:-translate-y-1 mt-4">
              {loading ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : (isLogin ? 'Sign In' : `Sign Up as ${role === 'customer' ? 'Player' : 'Owner'}`)}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-gray-500 font-medium">
              {isLogin ? "Don't have an account? " : "Already have an account? "}
              <button type="button" onClick={() => setIsLogin(!isLogin)} className="text-[var(--color-primary-container)] hover:text-[var(--color-primary)] font-bold transition ml-1">
                {isLogin ? "Create one" : "Sign In"}
              </button>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default Auth;
