const fs = require('fs');
const path = require('path');

const csvPath = 'd:/Coding Meterial/Hackthons/Charusat/Code/Material/turfface_data.csv';
const fileContent = fs.readFileSync(csvPath, 'utf8');

function parseCsv(content) {
    const lines = content.split('\n');
    const headers = lines[0].split(',');
    const dataRows = lines.slice(1).filter(r => r.trim() !== '');
    
    return dataRows.map(row => {
        const parts = [];
        let currentPart = '';
        let inQuotes = false;
        for (let i = 0; i < row.length; i++) {
            const char = row[i];
            if (char === '"') {
                if (inQuotes && row[i+1] === '"') {
                    // Escaped quote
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

function escapeSql(str) {
    if (!str || str === '""' || str === '') return 'NULL';
    let cleaned = str.trim();
    // Remove wrapping quotes if present
    if (cleaned.startsWith('"') && cleaned.endsWith('"')) cleaned = cleaned.slice(1, -1);
    return "'" + cleaned.replace(/'/g, "''") + "'";
}

function formatArray(str) {
    if (!str || str === '""' || str === '') return "'{}'::text[]";
    let cleaned = str.trim();
    if (cleaned.startsWith('"') && cleaned.endsWith('"')) cleaned = cleaned.slice(1, -1);
    const sqlFormat = cleaned.replace(/""/g, '"');
    return "'" + sqlFormat.replace(/'/g, "''") + "'::text[]";
}

function formatJson(str) {
    if (!str || str === '""' || str === '') return "'{}'::jsonb";
    let cleaned = str.trim();
    if (cleaned.startsWith('"') && cleaned.endsWith('"')) cleaned = cleaned.slice(1, -1);
    const sqlFormat = cleaned.replace(/""/g, '"');
    return "'" + sqlFormat.replace(/'/g, "''") + "'::jsonb";
}

const rows = parseCsv(fileContent);

const batchSize = 30;
for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const sqlRows = batch.map(parts => {
        const [id, owner_id, name, location, sport_type, description, amenities, status, created_at, image_url, images, sport_types, coordinates, area, price, rating, slots, is_active] = parts;
        
        const activeVal = (is_active || '').toLowerCase().includes('true');
        return `(${escapeSql(id)}, ${escapeSql(owner_id)}, ${escapeSql(name)}, ${escapeSql(location)}, ${escapeSql(sport_type)}, ${escapeSql(description)}, ${formatArray(amenities)}, ${escapeSql(status)}, ${escapeSql(created_at)}, ${escapeSql(image_url)}, ${formatArray(images)}, ${formatArray(sport_types)}, ${formatJson(coordinates)}, ${escapeSql(area)}, ${price || 800}, ${rating || 4.5}, ${formatArray(slots)}, ${activeVal})`;
    });


    const sql = `INSERT INTO public.turfs (id, owner_id, name, location, sport_type, description, amenities, status, created_at, image_url, images, sport_types, coordinates, area, price, rating, slots, is_active)
VALUES 
${sqlRows.join(',\n')}
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    location = EXCLUDED.location,
    sport_type = EXCLUDED.sport_type,
    description = EXCLUDED.description,
    amenities = EXCLUDED.amenities,
    status = EXCLUDED.status,
    image_url = EXCLUDED.image_url,
    images = EXCLUDED.images,
    sport_types = EXCLUDED.sport_types,
    coordinates = EXCLUDED.coordinates,
    area = EXCLUDED.area,
    price = EXCLUDED.price,
    rating = EXCLUDED.rating,
    slots = EXCLUDED.slots,
    is_active = EXCLUDED.is_active;`;
    
    fs.writeFileSync(`d:/Coding Meterial/Hackthons/Charusat/Code/turfs_batch_${i/batchSize}.sql`, sql);
}
console.log("SQL Generation Complete!");
