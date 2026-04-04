require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://minphpvgsogejnsjmjwy.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY; 
if(!supabaseKey) throw new Error("Missing VITE_SUPABASE_ANON_KEY");
const supabase = createClient(supabaseUrl, supabaseKey);

const JSON_PATH = require('path').resolve(__dirname, '../slots_data.json');
const data = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

async function upload() {
    console.log("Starting upload of " + data.length + " slots...");
    const batchSize = 1000;
    let success = 0;
    for (let i = 0; i < data.length; i += batchSize) {
        const batch = data.slice(i, i + batchSize);
        const { error } = await supabase.from('turf_slots').insert(batch);
        if (error) {
            console.error("Batch error at " + i + ":", error);
        } else {
            success += batch.length;
            console.log("Uploaded " + success + " records.");
        }
    }
    console.log("Done!");
}

upload();
