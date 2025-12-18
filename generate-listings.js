import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// UK and Ireland locations with coordinates
const locations = [
  { name: "Shoreditch, London, UK", lat: 51.5264, lng: -0.0802 },
  { name: "Camden, London, UK", lat: 51.5390, lng: -0.1426 },
  { name: "Greenwich, London, UK", lat: 51.4826, lng: -0.0077 },
  { name: "Stratford, London, UK", lat: 51.5416, lng: -0.0024 },
  { name: "Wimbledon, London, UK", lat: 51.4214, lng: -0.1958 },
  { name: "Notting Hill, London, UK", lat: 51.5099, lng: -0.1956 },
  { name: "Canary Wharf, London, UK", lat: 51.5054, lng: -0.0235 },
  { name: "Chelsea, London, UK", lat: 51.4875, lng: -0.1687 },
  { name: "Islington, London, UK", lat: 51.5465, lng: -0.1058 },
  { name: "Hammersmith, London, UK", lat: 51.4927, lng: -0.2339 },
  { name: "Clifton, Bristol, UK", lat: 51.4545, lng: -2.6200 },
  { name: "Redland, Bristol, UK", lat: 51.4732, lng: -2.6055 },
  { name: "Stokes Croft, Bristol, UK", lat: 51.4633, lng: -2.5862 },
  { name: "Headingley, Leeds, UK", lat: 53.8205, lng: -1.5761 },
  { name: "Chapel Allerton, Leeds, UK", lat: 53.8271, lng: -1.5362 },
  { name: "Kirkstall, Leeds, UK", lat: 53.8167, lng: -1.6042 },
  { name: "Deansgate, Manchester, UK", lat: 53.4792, lng: -2.2503 },
  { name: "Northern Quarter, Manchester, UK", lat: 53.4839, lng: -2.2362 },
  { name: "Didsbury, Manchester, UK", lat: 53.4127, lng: -2.2297 },
  { name: "Chorlton, Manchester, UK", lat: 53.4391, lng: -2.2719 },
  { name: "Jewellery Quarter, Birmingham, UK", lat: 52.4890, lng: -1.9125 },
  { name: "Moseley, Birmingham, UK", lat: 52.4429, lng: -1.8826 },
  { name: "Digbeth, Birmingham, UK", lat: 52.4753, lng: -1.8849 },
  { name: "West End, Glasgow, UK", lat: 55.8700, lng: -4.2900 },
  { name: "Merchant City, Glasgow, UK", lat: 55.8588, lng: -4.2433 },
  { name: "Finnieston, Glasgow, UK", lat: 55.8624, lng: -4.2797 },
  { name: "Leith, Edinburgh, UK", lat: 55.9767, lng: -3.1689 },
  { name: "Stockbridge, Edinburgh, UK", lat: 55.9614, lng: -3.2089 },
  { name: "Newington, Edinburgh, UK", lat: 55.9381, lng: -3.1828 },
  { name: "Bold Street, Liverpool, UK", lat: 53.4034, lng: -2.9789 },
  { name: "Baltic Triangle, Liverpool, UK", lat: 53.3958, lng: -2.9733 },
  { name: "Woolton, Liverpool, UK", lat: 53.3745, lng: -2.8677 },
  { name: "Ecclesall, Sheffield, UK", lat: 53.3641, lng: -1.5042 },
  { name: "Kelham Island, Sheffield, UK", lat: 53.3919, lng: -1.4734 },
  { name: "Broomhill, Sheffield, UK", lat: 53.3789, lng: -1.4992 },
  { name: "Jesmond, Newcastle, UK", lat: 54.9890, lng: -1.5990 },
  { name: "Ouseburn, Newcastle, UK", lat: 54.9785, lng: -1.5928 },
  { name: "Quayside, Newcastle, UK", lat: 54.9688, lng: -1.6057 },
  { name: "Nottingham City Centre, UK", lat: 52.9548, lng: -1.1581 },
  { name: "Hockley, Nottingham, UK", lat: 52.9579, lng: -1.1538 },
  { name: "West Bridgford, Nottingham, UK", lat: 52.9331, lng: -1.1268 },
  { name: "Pontcanna, Cardiff, UK", lat: 51.4898, lng: -3.2045 },
  { name: "Roath, Cardiff, UK", lat: 51.4933, lng: -3.1621 },
  { name: "Cardiff Bay, UK", lat: 51.4638, lng: -3.1651 },
  { name: "Portswood, Southampton, UK", lat: 50.9258, lng: -1.3956 },
  { name: "Bedford Place, Southampton, UK", lat: 50.9097, lng: -1.4044 },
  { name: "Ocean Village, Southampton, UK", lat: 50.8986, lng: -1.3941 },
  { name: "Rathmines, Dublin, Ireland", lat: 53.3232, lng: -6.2634 },
  { name: "Ballsbridge, Dublin, Ireland", lat: 53.3284, lng: -6.2318 },
  { name: "Temple Bar, Dublin, Ireland", lat: 53.3452, lng: -6.2647 },
  { name: "Smithfield, Dublin, Ireland", lat: 53.3478, lng: -6.2773 },
  { name: "Cork City Centre, Ireland", lat: 51.8985, lng: -8.4756 },
  { name: "Douglas, Cork, Ireland", lat: 51.8789, lng: -8.4339 },
  { name: "Ballincollig, Cork, Ireland", lat: 51.8878, lng: -8.5878 },
  { name: "Salthill, Galway, Ireland", lat: 53.2587, lng: -9.0951 },
  { name: "Eyre Square, Galway, Ireland", lat: 53.2744, lng: -9.0487 },
  { name: "Limerick City Centre, Ireland", lat: 52.6638, lng: -8.6267 },
  { name: "Holywood, Belfast, UK", lat: 54.6394, lng: -5.8275 },
  { name: "Botanic, Belfast, UK", lat: 54.5833, lng: -5.9358 },
  { name: "Cathedral Quarter, Belfast, UK", lat: 54.6020, lng: -5.9265 },
];

// Categories with equipment
const categoryData = {
  Construction: [
    { name: "Mini Excavator", rates: [80, 120, 150], specs: { weight: "1.5 tonnes", reach: "3.5m", depth: "2.5m" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Dumper Truck", rates: [60, 90, 110], specs: { capacity: "3 tonnes", payload: "3000kg" }, images: ["https://images.pexels.com/photos/1078884/pexels-photo-1078884.jpeg"] },
    { name: "Concrete Mixer", rates: [40, 60, 80], specs: { capacity: "180L", power: "Electric 240V" }, images: ["https://images.pexels.com/photos/585419/pexels-photo-585419.jpeg"] },
    { name: "Scaffolding Tower", rates: [35, 50, 70], specs: { height: "6.2m", width: "1.3m" }, images: ["https://images.pexels.com/photos/159358/construction-site-build-construction-work-159358.jpeg"] },
    { name: "Plate Compactor", rates: [30, 45, 60], specs: { weight: "90kg", plate: "500x450mm" }, images: ["https://images.pexels.com/photos/1216589/pexels-photo-1216589.jpeg"] },
    { name: "Cement Mixer", rates: [25, 40, 55], specs: { capacity: "140L", motor: "650W" }, images: ["https://images.pexels.com/photos/1216589/pexels-photo-1216589.jpeg"] },
    { name: "Telescopic Handler", rates: [150, 220, 280], specs: { lift: "6m", capacity: "3 tonnes" }, images: ["https://images.pexels.com/photos/1216589/pexels-photo-1216589.jpeg"] },
    { name: "Tower Crane", rates: [400, 600, 800], specs: { height: "40m", radius: "50m" }, images: ["https://images.pexels.com/photos/1216589/pexels-photo-1216589.jpeg"] },
  ],
  Vehicles: [
    { name: "Transit Van", rates: [60, 85, 110], specs: { capacity: "3.5 tonnes", volume: "10.3m³" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "Sprinter Van", rates: [70, 95, 120], specs: { capacity: "3.5 tonnes", volume: "12m³" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "Luton Box Van", rates: [80, 110, 140], specs: { capacity: "3.5 tonnes", volume: "17m³" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "7.5 Tonne Truck", rates: [120, 160, 200], specs: { capacity: "7.5 tonnes", length: "6.5m" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "Flatbed Pickup", rates: [55, 75, 95], specs: { capacity: "1 tonne", bed: "2.4m" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "Refrigerated Van", rates: [90, 130, 170], specs: { capacity: "3.5 tonnes", temp: "-20°C to +20°C" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "Minibus", rates: [75, 105, 135], specs: { seats: "16 passengers", features: "A/C, USB" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
    { name: "SUV 4x4", rates: [65, 90, 115], specs: { seats: "7 passengers", drive: "4WD" }, images: ["https://images.pexels.com/photos/1402787/pexels-photo-1402787.jpeg"] },
  ],
  Tools: [
    { name: "Hilti Hammer Drill", rates: [25, 35, 45], specs: { power: "1500W", chuck: "SDS-Max" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Makita Drill Set", rates: [20, 30, 40], specs: { voltage: "18V", battery: "5.0Ah Li-ion" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Circular Saw", rates: [18, 28, 38], specs: { blade: "235mm", depth: "85mm" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Angle Grinder", rates: [15, 22, 30], specs: { disc: "230mm", power: "2000W" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Nail Gun", rates: [22, 32, 42], specs: { type: "Pneumatic", gauge: "16-18" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Tile Cutter", rates: [20, 30, 40], specs: { capacity: "900mm", blade: "Diamond" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Welding Machine", rates: [35, 50, 65], specs: { output: "200A", type: "MIG/TIG" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
    { name: "Compressor", rates: [28, 40, 52], specs: { tank: "100L", pressure: "8 bar" }, images: ["https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg"] },
  ],
  Gardening: [
    { name: "Ride-on Mower", rates: [50, 70, 90], specs: { width: "42 inch", engine: "20HP" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Strimmer", rates: [18, 25, 32], specs: { power: "1200W", line: "2mm" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Hedge Trimmer", rates: [20, 28, 36], specs: { blade: "55cm", type: "Electric" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Chainsaw", rates: [30, 42, 54], specs: { bar: "16 inch", engine: "40cc" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Leaf Blower", rates: [15, 22, 29], specs: { power: "3000W", speed: "270 km/h" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Rotavator", rates: [40, 55, 70], specs: { width: "60cm", depth: "30cm" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Pressure Washer", rates: [25, 35, 45], specs: { pressure: "2500 PSI", flow: "10 L/min" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
    { name: "Garden Tractor", rates: [45, 65, 85], specs: { engine: "15HP", attachments: "Multiple" }, images: ["https://images.pexels.com/photos/1453499/pexels-photo-1453499.jpeg"] },
  ],
  Industrial: [
    { name: "Forklift", rates: [100, 140, 180], specs: { capacity: "2.5 tonnes", lift: "4.5m" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Pallet Jack", rates: [20, 30, 40], specs: { capacity: "2.5 tonnes", width: "550mm" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Generator", rates: [45, 65, 85], specs: { output: "6.5kW", fuel: "Petrol" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Industrial Fan", rates: [30, 42, 54], specs: { diameter: "750mm", airflow: "10000 m³/h" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Dehumidifier", rates: [35, 50, 65], specs: { capacity: "90L/day", coverage: "400m²" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Air Compressor", rates: [40, 55, 70], specs: { tank: "200L", pressure: "10 bar" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Cherry Picker", rates: [180, 250, 320], specs: { height: "12m", outreach: "6m" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
    { name: "Welding Robot", rates: [500, 700, 900], specs: { axes: "6", reach: "1.4m" }, images: ["https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg"] },
  ],
  Events: [
    { name: "Marquee Tent", rates: [150, 200, 250], specs: { size: "6x12m", capacity: "60 people" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "PA Sound System", rates: [80, 110, 140], specs: { power: "2000W", speakers: "2x Main + Subs" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "LED Stage Lighting", rates: [60, 85, 110], specs: { fixtures: "8x LED PAR", controller: "DMX" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "Bouncy Castle", rates: [70, 95, 120], specs: { size: "4x4m", age: "3-12 years" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "Chair Covers Set", rates: [40, 55, 70], specs: { quantity: "100 covers", colors: "Multiple" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "Table Linen Set", rates: [35, 50, 65], specs: { quantity: "20 tables", colors: "Various" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "Photo Booth", rates: [90, 130, 170], specs: { prints: "Unlimited", props: "Included" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
    { name: "Dance Floor", rates: [100, 140, 180], specs: { size: "6x6m", type: "LED Starlit" }, images: ["https://images.pexels.com/photos/169198/pexels-photo-169198.jpeg"] },
  ],
  Cleaning: [
    { name: "Carpet Cleaner", rates: [35, 50, 65], specs: { type: "Hot Water Extraction", tank: "10L" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Floor Polisher", rates: [30, 42, 54], specs: { disc: "17 inch", speed: "175 RPM" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Vacuum Cleaner", rates: [20, 28, 36], specs: { type: "Industrial", capacity: "80L" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Steam Cleaner", rates: [40, 55, 70], specs: { pressure: "6 bar", temp: "180°C" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Window Cleaning Kit", rates: [25, 35, 45], specs: { pole: "8m", type: "Water Fed" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Pressure Washer", rates: [35, 50, 65], specs: { pressure: "3000 PSI", flow: "12 L/min" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Fogger Machine", rates: [30, 42, 54], specs: { coverage: "300m²", tank: "5L" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
    { name: "Scrubber Dryer", rates: [60, 85, 110], specs: { width: "500mm", battery: "24V" }, images: ["https://images.pexels.com/photos/4108715/pexels-photo-4108715.jpeg"] },
  ],
  Electronics: [
    { name: "Canon EOS R5 Camera", rates: [80, 110, 140], specs: { sensor: "45MP Full Frame", video: "8K RAW" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "DJI Mavic 3 Drone", rates: [70, 95, 120], specs: { camera: "4/3 CMOS", flight: "46 min" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "MacBook Pro M3", rates: [60, 85, 110], specs: { ram: "16GB", storage: "512GB SSD" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "iPad Pro 12.9\"", rates: [40, 55, 70], specs: { storage: "256GB", connectivity: "Wi-Fi + 5G" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "Professional Lighting Kit", rates: [50, 70, 90], specs: { output: "3200W", fixtures: "3x Fresnel" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "4K Projector", rates: [90, 125, 160], specs: { lumens: "5000", resolution: "4096x2160" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "Audio Recording Kit", rates: [65, 90, 115], specs: { interface: "24-bit/192kHz", mics: "2x Condenser" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
    { name: "VR Headset", rates: [45, 60, 75], specs: { resolution: "2160x2160 per eye", tracking: "Inside-out" }, images: ["https://images.pexels.com/photos/90946/pexels-photo-90946.jpeg"] },
  ],
};

// Generate descriptions
function generateDescription(name, category, specs) {
  const descriptions = {
    Construction: `Professional ${name} available for hire. Perfect for construction projects, excavation work, and site preparation. Well-maintained and regularly serviced. Ideal for contractors and DIY projects.`,
    Vehicles: `Reliable ${name} for hire. Perfect for house moves, deliveries, and commercial transport. Fully insured and maintained to the highest standards. Ideal for business and personal use.`,
    Tools: `Professional ${name} available for daily hire. Perfect for construction, renovation, and DIY projects. Well-maintained and ready to use. Includes all necessary accessories.`,
    Gardening: `Quality ${name} for hire. Perfect for garden maintenance, landscaping, and grounds care. Well-maintained and easy to use. Ideal for homeowners and professional gardeners.`,
    Industrial: `Heavy-duty ${name} available for hire. Perfect for industrial applications, warehouses, and commercial use. Fully maintained and certified. Ideal for businesses and contractors.`,
    Events: `Premium ${name} for hire. Perfect for weddings, parties, corporate events, and celebrations. High-quality and well-maintained. Professional setup available.`,
    Cleaning: `Professional ${name} available for hire. Perfect for deep cleaning, commercial cleaning, and maintenance. Industrial-grade and well-maintained. Ideal for businesses and homeowners.`,
    Electronics: `Professional ${name} for hire. Perfect for content creation, events, and business use. Latest model with all accessories. Full training and support available.`,
  };
  return descriptions[category] || `Quality ${name} available for hire. Well-maintained and ready to use.`;
}

// Generate owner ID (we'll use a dummy UUID for now)
const testOwnerId = '00000000-0000-0000-0000-000000000001';

async function generateListings() {
  console.log('Starting listing generation...');
  const listings = [];
  let count = 0;

  // Generate listings
  for (let i = 0; i < 1000; i++) {
    const category = Object.keys(categoryData)[i % Object.keys(categoryData).length];
    const items = categoryData[category];
    const item = items[Math.floor(Math.random() * items.length)];
    const location = locations[Math.floor(Math.random() * locations.length)];
    const rateIndex = Math.floor(Math.random() * item.rates.length);
    const dailyRate = item.rates[rateIndex];

    // Add some variation to the name
    const variations = ['Professional', 'Premium', 'Heavy Duty', 'Industrial', 'Commercial', 'Deluxe', 'Standard', 'Quality'];
    const variation = i % 3 === 0 ? `${variations[Math.floor(Math.random() * variations.length)]} ` : '';

    const listing = {
      owner_id: testOwnerId,
      title: `${variation}${item.name}`,
      description: generateDescription(item.name, category, item.specs),
      category: category,
      daily_rate: dailyRate,
      location: location.name,
      latitude: location.lat,
      longitude: location.lng,
      images: item.images,
      specifications: item.specs,
      status: 'active',
    };

    listings.push(listing);
    count++;
  }

  console.log(`Generated ${count} listings`);
  return listings;
}

async function insertListings() {
  try {
    // First, create a test owner profile
    console.log('Creating test owner profile...');
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: testOwnerId,
        email: 'testowner@example.com',
        full_name: 'Test Equipment Owner',
        company_name: 'Equipment Hire Ltd',
        phone: '+44 20 1234 5678',
        location: 'London, UK',
        is_business: true,
      }, { onConflict: 'id' });

    if (profileError) {
      console.log('Profile creation skipped (may already exist):', profileError.message);
    }

    console.log('Generating listings...');
    const listings = await generateListings();

    console.log('Inserting listings in batches...');
    const batchSize = 100;
    for (let i = 0; i < listings.length; i += batchSize) {
      const batch = listings.slice(i, i + batchSize);
      const { data, error } = await supabase
        .from('listings')
        .insert(batch)
        .select();

      if (error) {
        console.error(`Error inserting batch ${i / batchSize + 1}:`, error);
      } else {
        console.log(`Inserted batch ${i / batchSize + 1} (${data?.length || 0} listings)`);
      }
    }

    console.log('Successfully generated 1000 test listings!');
  } catch (error) {
    console.error('Error:', error);
  }
}

insertListings();
