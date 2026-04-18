import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Redis } from "https://esm.sh/@upstash/redis";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Types
interface AIOutput {
  intent: "SEARCH_TURF" | "SELECT_TURF" | "CONFIRM_BOOKING" | "CANCEL_BOOKING" | "GET_HELP" | "FALLBACK";
  params: {
    area: string | null;
    sport: string | null;
    date: string | null;
    time: string | null;
    duration: number | null;
    budget: number | null;
    selection: number | null;
  };
  reply: string;
  needs_clarification: boolean;
}

// Helper to interact with OpenAI
async function getOpenAIResponse(message: string): Promise<AIOutput> {
  const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
  if (!OPENAI_API_KEY) {
      throw new Error("Missing OPENAI_API_KEY");
  }

  const today = new Date();
  const tzOffset = 5.5 * 60 * 60 * 1000; // IST
  const localTime = new Date(today.getTime() + tzOffset);
  const todayStr = localTime.toISOString().split('T')[0];
  
  const tomorrowTime = new Date(localTime.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowStr = tomorrowTime.toISOString().split('T')[0];

  const systemPrompt = `
You are TurfAce, an AI assistant that helps users book sports turfs.
Your ONLY job is to classify the user's message and extract booking parameters.
You MUST always respond with valid JSON matching this exact schema — no other text.

Today's date is ${todayStr}. The user's timezone is Asia/Kolkata (IST).

Intents:
- SEARCH_TURF: user wants to find turfs (needs area + sport + date + time)
- SELECT_TURF: user is picking from a list shown to them
- CONFIRM_BOOKING: user is confirming a slot that's been offered
- CANCEL_BOOKING: user wants to cancel or stop
- GET_HELP: user wants to know how the system works
- FALLBACK: anything else

Date parsing rules:
- "tomorrow" = ${tomorrowStr}
- "tonight" = ${todayStr}
- Always output dates as ISO 8601: YYYY-MM-DD
- Always output time in 24h: HH:MM

If a required parameter is missing, set needs_clarification=true and ask ONE specific question in the reply field.
Never ask for multiple parameters in one message.
`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ]
    })
  });

  if (!response.ok) {
     const text = await response.text();
     throw new Error(`OpenAI API Failed: ${text}`);
  }

  const json = await response.json();
  const aiOutput = JSON.parse(json.choices[0].message.content);
  return aiOutput as AIOutput;
}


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

    const { data: { user } } = await supabaseClient.auth.getUser();

    const { message, session_id } = await req.json();

    if (!message || !session_id) {
      return new Response(JSON.stringify({ error: "Missing parameters" }), { headers: corsHeaders, status: 400 });
    }

    // 1. Session State Logic: Try Redis first, then Postgres fallback
    let redis: Redis | null = null;
    let stateStr = null;
    
    // Upstash connection
    if (Deno.env.get('UPSTASH_REDIS_REST_URL') && Deno.env.get('UPSTASH_REDIS_REST_TOKEN')) {
       redis = new Redis({
          url: Deno.env.get('UPSTASH_REDIS_REST_URL')!,
          token: Deno.env.get('UPSTASH_REDIS_REST_TOKEN')!,
       });
       stateStr = await redis.get(`session:${session_id}`);
    } else {
       // Postgres fallback
       const { data: psState } = await supabaseClient
         .from('chat_sessions')
         .select('final_state')
         .eq('session_key', session_id)
         .maybeSingle();
       stateStr = psState?.final_state;
    }

    let sessionState = typeof stateStr === 'string' ? JSON.parse(stateStr) : (stateStr || { conversationState: 'IDLE' });

    // 2. Command Parser Fast Path
    let aiOutput: AIOutput | null = null;
    const lowerMsg = message.toLowerCase().trim();
    if (/^\d+$/.test(lowerMsg)) {
       aiOutput = {
          intent: "SELECT_TURF",
          params: { selection: parseInt(lowerMsg), area: null, sport: null, date: null, time: null, duration: null, budget: null },
          reply: "Checking availability...",
          needs_clarification: false
       };
    } else if (/^(yes|confirm|ok|book it|book now)$/i.test(lowerMsg) && sessionState.conversationState === 'SLOT_CONFIRMED') {
        aiOutput = {
          intent: "CONFIRM_BOOKING",
          params: { selection: null, area: null, sport: null, date: null, time: null, duration: null, budget: null },
          reply: "Creating order...",
          needs_clarification: false
        };
    } else if (/^(cancel|stop|no)$/i.test(lowerMsg)) {
        aiOutput = {
          intent: "CANCEL_BOOKING",
          params: { selection: null, area: null, sport: null, date: null, time: null, duration: null, budget: null },
          reply: "Booking cancelled. Start again anytime.",
          needs_clarification: false
        };
    } else {
        // AI Path
        aiOutput = await getOpenAIResponse(message);
    }

    // 3. Logic Engine Routing
    let finalReply = aiOutput.reply;
    let turfCards = null;
    let paymentData = null;
    let newChatState = sessionState.conversationState;

    if (aiOutput.intent === "SEARCH_TURF") {
        if (aiOutput.needs_clarification) {
           // We need more params, return reply
        } else {
           // Execute search
           const p = aiOutput.params;
           const { data: turfs } = await supabaseClient.from('turfs')
               .select('*')
               .ilike('area', `%${p.area}%`)
               .filter('sports', 'cs', `{"${p.sport}"}`)
               .limit(3);

           if (turfs && turfs.length > 0) {
               newChatState = 'TURF_SELECTED';
               sessionState.lastTurfResults = turfs;
               turfCards = turfs;
               finalReply = `Found ${turfs.length} turfs for ${p.sport} in ${p.area}.`;
           } else {
               finalReply = `I couldn't find any ${p.sport} turfs in ${p.area}. Try modifying your search.`;
               newChatState = 'IDLE';
           }
        }
    } 
    else if (aiOutput.intent === "SELECT_TURF") {
        if (sessionState.lastTurfResults && aiOutput.params.selection) {
            const idx = aiOutput.params.selection - 1;
            const turf = sessionState.lastTurfResults[idx];
            if (turf) {
                // Lock Logic
                const start_time = "19:00:00"; // Extracted or defaulted
                const booking_date = new Date().toISOString().split('T')[0];

                const lockKey = `lock:${turf.id}:${booking_date}:${start_time}`;
                
                // Primary: Redis Lock
                let lockAcquired = false;
                if (redis) {
                    const result = await redis.set(lockKey, session_id, { nx: true, ex: 600 });
                    lockAcquired = result === "OK";
                } else {
                    // Fallback: Postgres. We don't implement strict atomic locks in PG here easily without a dedicated schema 
                    // but we ensure the unique constraint during insert.
                    lockAcquired = true; 
                }

                if (lockAcquired) {
                    newChatState = 'SLOT_CONFIRMED';
                    sessionState.selectedTurf = turf;
                    sessionState.selectedSlot = { date: booking_date, time: start_time };
                    finalReply = `${turf.name} is available! Shall I confirm this booking?`;
                } else {
                    finalReply = `Sorry, that slot is currently being booked by someone else.`;
                }
            } else {
                finalReply = "Invalid selection.";
            }
        }
    }
    else if (aiOutput.intent === "CONFIRM_BOOKING") {
        // Transition to Payment
        newChatState = 'BOOKING_PENDING';
        
        // Return dummy payment data for Razorpay interface
        paymentData = {
           amount: sessionState.selectedTurf?.price || 1200,
           turf_id: sessionState.selectedTurf?.id,
           date: sessionState.selectedSlot?.date,
           start_time: sessionState.selectedSlot?.time
        };
        finalReply = "Perfect. Click below to pay and lock your slot.";
    }
    else if (aiOutput.intent === "CANCEL_BOOKING") {
        newChatState = 'IDLE';
        sessionState = {}; // clear state
        // Redis lock cleanup would go here
    }

    sessionState.conversationState = newChatState;

    // Save state back
    if (redis) {
        await redis.set(`session:${session_id}`, JSON.stringify(sessionState), { ex: 1800 });
    } else {
        await supabaseClient.from('chat_sessions').upsert({
           session_key: session_id,
           user_id: user?.id,
           final_state: JSON.stringify(sessionState)
        }, { onConflict: 'session_key' });
    }

    return new Response(JSON.stringify({
      reply: finalReply,
      chatState: newChatState,
      turfCards,
      paymentData
    }), { headers: corsHeaders, status: 200 });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { headers: corsHeaders, status: 500 });
  }
});
