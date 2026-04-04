const fs = require('fs');

const csvPath = 'd:/Coding Meterial/Hackthons/Charusat/Code/Material/turfface_data.csv';
const fileContent = fs.readFileSync(csvPath, 'utf8');

function parseCsv(content) {
    const lines = content.split('\n');
    const dataRows = lines.slice(1).filter(r => r.trim() !== '');
    
    return dataRows.map(row => {
        const parts = [];
        let currentPart = '';
        let inQuotes = false;
        for (let i = 0; i < row.length; i++) {
            const char = row[i];
            if (char === '"') {
                if (inQuotes && row[i+1] === '"') {
                    currentPart += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                parts.push(currentPart.trim());
                currentPart = '';
            } else {
                currentPart += char;
            }
        }
        parts.push(currentPart.trim());
        return parts;
    });
}

function parseMeridiemTime(t) {
    const match = t.match(/(\d+)\s*(AM|PM)/i);
    if (!match) return null;
    let [_, numStr, meridiem] = match;
    let num = parseInt(numStr);
    if (meridiem.toUpperCase() === 'PM' && num !== 12) num += 12;
    if (meridiem.toUpperCase() === 'AM' && num === 12) num = 0;
    return num;
}

function generate30MinSlots(slotRange, turfId, price) {
    const [startStr, endStr] = slotRange.split('-');
    if (!startStr || !endStr) return [];

    let startHour = parseMeridiemTime(startStr);
    let endHour = parseMeridiemTime(endStr);
    
    if (startHour === null || endHour === null) return [];
    
    // Handle overnight if needed, but per TRD slots are usually 06:00 to 22:00
    // If end is before start, assume next day or just skip for now as per data
    if (endHour <= startHour) endHour += 24;

    const slots = [];
    for (let h = startHour; h < endHour; h++) {
        // First 30 mins
        slots.push({
            turf_id: turfId,
            start: `${h.toString().padStart(2, '0')}:00`,
            end: `${h.toString().padStart(2, '0')}:30`,
            price: price
        });
        // Second 30 mins
        let nextH = h;
        let nextM = '00';
        if (h + 1 < endHour || (h + 1 === endHour)) {
             slots.push({
                turf_id: turfId,
                start: `${h.toString().padStart(2, '0')}:30`,
                end: `${(h + 1).toString().padStart(2, '0')}:00`,
                price: price
            });
        }
    }
    return slots;
}

const rows = parseCsv(fileContent);
let allSlotSql = [];

rows.forEach(parts => {
    // Column index matching import_csv.js
    const [id, owner_id, name, location, sport_type, description, amenities, status, created_at, image_url, images, sport_types, coordinates, area, priceStr, rating, slotsStr, is_active] = parts;
    
    const turfId = id;
    const price = parseFloat(priceStr) || 800;
    const cleanSlotsStr = slotsStr.replace(/{|}|"/g, '');
    if (!cleanSlotsStr || cleanSlotsStr === '') return;
    
    const ranges = cleanSlotsStr.split(',');
    
    ranges.forEach(range => {
        const slots30 = generate30MinSlots(range.trim(), turfId, price);
        
        // Generate for 7 days
        for (let day = 0; day <= 6; day++) {
            slots30.forEach(s => {
                allSlotSql.push(`('${s.turf_id}', ${day}, '${s.start}', '${s.end}', ${s.price}, 30)`);
            });
        }
    });
});

const batchSize = 1000;
for (let i = 0; i < allSlotSql.length; i += batchSize) {
    const batch = allSlotSql.slice(i, i + batchSize);
    const sql = `INSERT INTO public.turf_slots (turf_id, day_of_week, start_time, end_time, price, slot_duration_min)
VALUES 
${batch.join(',\n')}
ON CONFLICT DO NOTHING;`;
    
    fs.writeFileSync(`d:/Coding Meterial/Hackthons/Charusat/Code/slots_batch_${Math.floor(i/batchSize)}.sql`, sql);
}

console.log(`Generated ${allSlotSql.length} slots across ${Math.ceil(allSlotSql.length/batchSize)} batch files.`);
