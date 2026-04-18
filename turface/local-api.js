import http from 'http';
import fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "sk-dummy-key";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

async function getOpenAIResponse(message) {
  const today = new Date();
  const tzOffset = 5.5 * 60 * 60 * 1000;
  const localTime = new Date(today.getTime() + tzOffset);
  const todayStr = localTime.toISOString().split('T')[0];
  const tomorrowStr = new Date(localTime.getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const systemPrompt = `
You are TurfAce, an AI assistant that helps users book sports turfs.
Your ONLY job is to classify the user's message and extract booking parameters.
You MUST always respond with valid JSON matching this exact schema — no other text:
{
  "intent": "SEARCH_TURF" | "SELECT_TURF" | "CONFIRM_BOOKING" | "CANCEL_BOOKING" | "GET_HELP" | "FALLBACK",
  "params": { "area": string|null, "sport": string|null, "date": string|null, "time": string|null, "duration": number|null, "budget": number|null, "selection": number|null },
  "reply": string,
  "needs_clarification": boolean
}

Today's date is ${todayStr}. Timezone: Asia/Kolkata (IST).
"tomorrow" = ${tomorrowStr}, "tonight" = ${todayStr}.
Dates: YYYY-MM-DD. Time: 24h format HH:MM.
If a parameter is missing, ask for it in the reply field.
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
     const errText = await response.text();
     if (errText.includes("insufficient_quota") || errText.includes("quota")) {
        console.log("Mocking AI Response due to exhausted quota.");
        
        const lowerMsgMsg = message.toLowerCase();
        let sport = "football";
        if (lowerMsgMsg.includes("cricket")) sport = "cricket";
        else if (lowerMsgMsg.includes("tennis")) sport = "tennis";
        else if (lowerMsgMsg.includes("basketball")) sport = "basketball";

        let area = ""; 
        const nearMatch = lowerMsgMsg.match(/near\s+([a-z]+)/i);
        const inMatch = lowerMsgMsg.match(/in\s+([a-z]+)/i);
        if (nearMatch) area = nearMatch[1];
        else if (inMatch) area = inMatch[1];
        
        if (area) {
            area = area.charAt(0).toUpperCase() + area.slice(1);
        }

        if (lowerMsgMsg.includes("help") || lowerMsgMsg.includes("how") || lowerMsgMsg.includes("what")) {
            return {
               intent: "GET_HELP",
               params: { area: null, sport: null, date: null, time: null, duration: null, budget: null, selection: null },
               reply: "I am TurfAce AI! My primary brain is out of credits, so I am running in local backup mode. Try asking 'find cricket turfs near charusat'.",
               needs_clarification: false
            };
        }

        return {
           intent: "SEARCH_TURF",
           params: { area: area, sport: sport, date: todayStr, time: "19:00", duration: 1, budget: null, selection: null },
           reply: `(Local Engine) Searching for ${sport} turfs${area ? ' near ' + area : ''}...`,
           needs_clarification: false
        };
     }
     throw new Error("OpenAI API Failed: " + errText);
  }
  const json = await response.json();
  return JSON.parse(json.choices[0].message.content);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(200, corsHeaders);
    return res.end('ok');
  }

  if (req.url === '/chat-message' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk.toString());
    req.on('end', async () => {
      try {
        console.log("RECEIVED BODY:", body);
        const { message, session_id, supabaseUrl, supabaseKey } = JSON.parse(body);

        console.log("Message:", message, "Session:", session_id);
        const supabaseClient = createClient(supabaseUrl, supabaseKey);

        const { data: psState, error: stateErr } = await supabaseClient
            .from('chat_sessions')
            .select('final_state')
            .eq('session_key', session_id)
            .maybeSingle();

        if (stateErr) console.error("Supabase Error:", stateErr);

        let sessionState = psState?.final_state ? JSON.parse(psState.final_state) : { conversationState: 'IDLE' };

        let aiOutput = null;
        const lowerMsg = message.toLowerCase().trim();
        if (/^\d+$/.test(lowerMsg)) {
           aiOutput = { intent: "SELECT_TURF", params: { selection: parseInt(lowerMsg), area: null, sport: null, date: null, time: null, duration: null, budget: null }, reply: "Checking availability...", needs_clarification: false };
        } else if (/^(yes|confirm|ok|book it|book now)$/i.test(lowerMsg) && sessionState.conversationState === 'SLOT_CONFIRMED') {
            aiOutput = { intent: "CONFIRM_BOOKING", params: { selection: null, area: null, sport: null, date: null, time: null, duration: null, budget: null }, reply: "Creating order...", needs_clarification: false };
        } else if (/^(cancel|stop|no)$/i.test(lowerMsg)) {
            aiOutput = { intent: "CANCEL_BOOKING", params: { selection: null, area: null, sport: null, date: null, time: null, duration: null, budget: null }, reply: "Booking cancelled. Start again anytime.", needs_clarification: false };
        } else {
            console.log("Calling OpenAI with message:", message);
            aiOutput = await getOpenAIResponse(message);
            console.log("OpenAI Output:", aiOutput);
        }

        let finalReply = aiOutput.reply;
        let turfCards = null;
        let paymentData = null;
        let newChatState = sessionState.conversationState;

        if (aiOutput.intent === "SEARCH_TURF" && !aiOutput.needs_clarification) {
            const p = aiOutput.params;
            console.log("Searching turfs for:", p.area);
            const { data: turfs, error: turfErr } = await supabaseClient.from('turfs')
                .select('*')
                .ilike('location', `%${p.area || ''}%`)
                .limit(3);

            if (turfErr) console.error("Turf search error:", turfErr);

            if (turfs && turfs.length > 0) {
                newChatState = 'TURF_SELECTED';
                sessionState.lastTurfResults = turfs;
                turfCards = turfs;
                finalReply = `Found ${turfs.length} turfs${p.area ? ' in ' + p.area : ''}.`;
            } else {
                finalReply = `I couldn't find any turfs in ${p.area}. Try modifying your search.`;
                newChatState = 'IDLE';
            }
        } 
        else if (aiOutput.intent === "SELECT_TURF") {
            const idx = (aiOutput.params.selection || 1) - 1;
            const turf = sessionState.lastTurfResults?.[idx];
            if (turf) {
                newChatState = 'SLOT_CONFIRMED';
                sessionState.selectedTurf = turf;
                sessionState.selectedSlot = { date: new Date().toISOString().split('T')[0], time: "19:00:00" };
                finalReply = `${turf.name} is available! Shall I confirm this booking?`;
            } else {
                finalReply = "Invalid selection.";
            }
        }
        else if (aiOutput.intent === "CONFIRM_BOOKING") {
            newChatState = 'BOOKING_PENDING';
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
            sessionState = {}; 
        }

        sessionState.conversationState = newChatState;

        await supabaseClient.from('chat_sessions').upsert({
            session_key: session_id,
            final_state: JSON.stringify(sessionState)
        }, { onConflict: 'session_key' });

        res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end(JSON.stringify({ reply: finalReply, chatState: newChatState, turfCards, paymentData }));
      } catch (err) {
        fs.writeFileSync('error.log', err.stack || err.message);
        console.error("FATAL SERVER ERROR:", err);
        
        let displayError = "An internal AI engine error occurred.";
        if (err.message.includes("insufficient_quota")) {
           displayError = "Your OpenAI API key has run out of credits or requires a billing account to be set up. Please visit platform.openai.com to add credits.";
        }
        
        res.writeHead(500, corsHeaders);
        res.end(JSON.stringify({ error: err.message, displayError }));
      }
    });
    return;
  }
  
  res.writeHead(404, corsHeaders);
  res.end('Not Found');
});

server.listen(9000, () => {
  console.log('Local AI Chat API running at http://localhost:9000/chat-message');
});
