import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    );

    const { turf_id, date, start_time, end_time } = await req.json();

    if (!turf_id || !date || !start_time || !end_time) {
      return new Response(JSON.stringify({ error: "Missing required parameters" }), { headers: corsHeaders, status: 400 });
    }

    // 1. Check for Conflicts in Bookings
    const { data: conflictingBookings, error: bookingError } = await supabaseClient
      .from('bookings')
      .select('start_time, end_time')
      .eq('turf_id', turf_id)
      .eq('booking_date', date)
      .in('status', ['confirmed', 'pending'])
      .lt('start_time', end_time)
      .gt('end_time', start_time);

    if (bookingError) throw bookingError;

    // 2. Check for Conflicts in Slot Blocks
    const { data: blockedSlots, error: blockError } = await supabaseClient
      .from('slot_blocks')
      .select('start_time, end_time')
      .eq('turf_id', turf_id)
      .eq('blocked_date', date)
      .lt('start_time', end_time)
      .gt('end_time', start_time);

    if (blockError) throw blockError;

    const hasConflict = (conflictingBookings?.length ?? 0) > 0 || (blockedSlots?.length ?? 0) > 0;

    if (!hasConflict) {
      return new Response(JSON.stringify({ available: true, suggestions: [] }), { headers: corsHeaders, status: 200 });
    }

    // 3. Generate Suggestions Algorithm
    // Simplistic O(N) approach: Suggest exact duration blocks before and after the requested block (bounds: 06:00 to 23:59)
    const suggestions = [];
    
    // Parse times to minutes for math
    const parseTime = (t: string) => {
        const [h, m] = t.split(':').map(Number);
        return h * 60 + m;
    };
    const formatTime = (mins: number) => {
        const h = Math.floor(mins / 60).toString().padStart(2, '0');
        const m = (mins % 60).toString().padStart(2, '0');
        return `${h}:${m}:00`;
    };

    const reqStart = parseTime(start_time);
    const reqEnd = parseTime(end_time);
    const duration = reqEnd - reqStart;

    // Suggest exactly before the conflict
    if (reqStart - duration >= 360) { // minimum 06:00 AM
        suggestions.push({
            start_time: formatTime(reqStart - duration),
            end_time: formatTime(reqStart)
        });
    }

    // Suggest exactly after the requested end
    if (reqEnd + duration <= 1439) { // maximum 23:59 PM
        suggestions.push({
            start_time: formatTime(reqEnd),
            end_time: formatTime(reqEnd + duration)
        });
    }

    return new Response(JSON.stringify({
      available: false,
      suggestions: suggestions
    }), { headers: corsHeaders, status: 200 });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { headers: corsHeaders, status: 500 });
  }
});
