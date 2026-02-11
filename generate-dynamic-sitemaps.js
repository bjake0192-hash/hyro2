/**
 * Generate Dynamic Sitemaps for Listings, Vendors, and Careers
 * 
 * This script generates dynamic sitemaps by querying your Supabase database.
 * Run this script regularly (e.g., via cron job) to keep sitemaps up-to-date.
 * 
 * Usage:
 *   node generate-dynamic-sitemaps.js
 * 
 * Requirements:
 *   - Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables
 *   - Or create a .env file with these values
 */

import { createClient } from '@supabase/supabase-js';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const baseUrl = "https://usehyro.com";
const today = new Date().toISOString().split('T')[0];

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  console.error('   Set them as environment variables or in a .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Generate Listings Sitemap
 */
async function generateListingsSitemap() {
  try {
    console.log('📦 Fetching active listings...');
    
    const { data: listings, error } = await supabase
      .from('listings')
      .select('id, title, slug, images, updated_at, created_at')
      .eq('status', 'active')
      .eq('is_deleted', false)
      .order('updated_at', { ascending: false })
      .limit(50000); // Google allows up to 50,000 URLs per sitemap

    if (error) {
      console.error('❌ Error fetching listings:', error);
      return;
    }

    if (!listings || listings.length === 0) {
      console.log('⚠️  No active listings found');
      return;
    }

    console.log(`✅ Found ${listings.length} active listings`);

    const urls = listings.map((listing) => {
      const lastmod = listing.updated_at 
        ? new Date(listing.updated_at).toISOString().split('T')[0]
        : today;
      
      const mainImage = listing.images && Array.isArray(listing.images) && listing.images.length > 0
        ? listing.images[0]
        : null;

      let urlEntry = `  <url>
    <loc>${baseUrl}/listings/${listing.slug || listing.id}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>`;

      if (mainImage) {
        const imageUrl = mainImage.startsWith('http') ? mainImage : `${baseUrl}/${mainImage}`;
        // Escape XML special characters in URL (especially & in query strings)
        const escapedImageUrl = escapeXml(imageUrl);
        urlEntry += `
    <image:image>
      <image:loc>${escapedImageUrl}</image:loc>
      <image:title>${escapeXml(listing.title || 'Equipment Listing')}</image:title>
    </image:image>`;
      }

      urlEntry += `
  </url>`;

      return urlEntry;
    }).join('\n');

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls}
</urlset>`;

    const filePath = join(__dirname, 'public', 'sitemap-listings.xml');
    writeFileSync(filePath, sitemap);
    console.log(`✅ Generated sitemap-listings.xml with ${listings.length} listings`);
  } catch (error) {
    console.error('❌ Error generating listings sitemap:', error);
  }
}

/**
 * Generate Vendors Sitemap
 */
async function generateVendorsSitemap() {
  try {
    console.log('👥 Fetching vendors with active listings...');
    
    // Get vendors who have at least one active listing
    const { data: vendors, error } = await supabase
      .from('profiles')
      .select(`
        id,
        updated_at,
        listings!inner(id)
      `)
      .eq('listings.status', 'active')
      .eq('listings.is_deleted', false)
      .not('account_type', 'eq', 'client')
      .limit(50000);

    if (error) {
      console.error('❌ Error fetching vendors:', error);
      return;
    }

    // Deduplicate vendors (since inner join returns multiple rows per vendor)
    const uniqueVendors = Array.from(
      new Map(vendors?.map(v => [v.id, v]) || []).values()
    );

    if (uniqueVendors.length === 0) {
      console.log('⚠️  No vendors with active listings found');
      return;
    }

    console.log(`✅ Found ${uniqueVendors.length} vendors with active listings`);

    const urls = uniqueVendors.map((vendor) => {
      const lastmod = vendor.updated_at 
        ? new Date(vendor.updated_at).toISOString().split('T')[0]
        : today;

      return `  <url>
    <loc>${baseUrl}/vendor/${vendor.id}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`;
    }).join('\n');

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls}
</urlset>`;

    const filePath = join(__dirname, 'public', 'sitemap-vendors.xml');
    writeFileSync(filePath, sitemap);
    console.log(`✅ Generated sitemap-vendors.xml with ${uniqueVendors.length} vendors`);
  } catch (error) {
    console.error('❌ Error generating vendors sitemap:', error);
  }
}

/**
 * Generate Careers Sitemap
 */
async function generateCareersSitemap() {
  try {
    console.log('💼 Fetching active vacancies...');
    
    const { data: vacancies, error } = await supabase
      .from('vacancies')
      .select('id, title, updated_at, created_at')
      .eq('status', 'active')
      .order('updated_at', { ascending: false })
      .limit(50000);

    if (error) {
      console.error('❌ Error fetching vacancies:', error);
      return;
    }

    if (!vacancies || vacancies.length === 0) {
      console.log('⚠️  No active vacancies found');
      // Still include the main careers page
      const urls = [
        `  <url>
    <loc>${baseUrl}/careers</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`
      ];
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls.join('\n')}
</urlset>`;
      const filePath = join(__dirname, 'public', 'sitemap-careers.xml');
      writeFileSync(filePath, sitemap);
      console.log(`✅ Generated sitemap-careers.xml with main careers page only`);
      return;
    }

    console.log(`✅ Found ${vacancies.length} active vacancies`);

    // Start with main careers page
    const urls = [
      `  <url>
    <loc>${baseUrl}/careers</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`
    ];

    // Add individual vacancy pages
    vacancies.forEach((vacancy) => {
      const lastmod = vacancy.updated_at 
        ? new Date(vacancy.updated_at).toISOString().split('T')[0]
        : vacancy.created_at
        ? new Date(vacancy.created_at).toISOString().split('T')[0]
        : today;
      
      urls.push(`  <url>
    <loc>${baseUrl}/careers/${vacancy.id}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
    });

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls.join('\n')}
</urlset>`;

    const filePath = join(__dirname, 'public', 'sitemap-careers.xml');
    writeFileSync(filePath, sitemap);
    console.log(`✅ Generated sitemap-careers.xml`);
  } catch (error) {
    console.error('❌ Error generating careers sitemap:', error);
  }
}

/**
 * Update sitemap index with current dates
 */
function updateSitemapIndex() {
  try {
    const sitemapIndex = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
              xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
              xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
              http://www.sitemaps.org/schemas/sitemap/0.9/siteindex.xsd">
  
  <!-- Static Pages Sitemap -->
  <sitemap>
    <loc>${baseUrl}/sitemap-static.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  
  <!-- Listings Sitemap (Dynamic) -->
  <sitemap>
    <loc>${baseUrl}/sitemap-listings.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  
  <!-- Vendors Sitemap (Dynamic) -->
  <sitemap>
    <loc>${baseUrl}/sitemap-vendors.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  
  <!-- Careers/Vacancies Sitemap (Dynamic) -->
  <sitemap>
    <loc>${baseUrl}/sitemap-careers.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  
</sitemapindex>`;

    const filePath = join(__dirname, 'public', 'sitemap.xml');
    writeFileSync(filePath, sitemapIndex);
    console.log('✅ Updated sitemap.xml index');
  } catch (error) {
    console.error('❌ Error updating sitemap index:', error);
  }
}

/**
 * Escape XML special characters
 */
function escapeXml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Main execution
 */
async function main() {
  console.log('🚀 Starting dynamic sitemap generation...\n');
  
  await generateListingsSitemap();
  console.log('');
  
  await generateVendorsSitemap();
  console.log('');
  
  await generateCareersSitemap();
  console.log('');
  
  updateSitemapIndex();
  
  console.log('\n✅ All sitemaps generated successfully!');
  console.log('📅 Generated on:', today);
}

main().catch(console.error);

