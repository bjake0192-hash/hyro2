import { writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const baseUrl = "https://usehyro.com";
const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

// Define static pages with their SEO priorities and change frequencies
const pages = [
  // Homepage - Highest Priority
  { path: "", priority: "1.0", changefreq: "daily" },
  
  // Core Marketplace Pages - High Priority
  { path: "search", priority: "0.9", changefreq: "daily" },
  
  // Key Information Pages - High Priority
  { path: "how-it-works", priority: "0.8", changefreq: "monthly" },
  
  // Important Pages - Medium-High Priority
  { path: "about", priority: "0.7", changefreq: "monthly" },
  { path: "contact", priority: "0.7", changefreq: "monthly" },
  
  // Careers Page - Medium Priority
  { path: "careers", priority: "0.6", changefreq: "weekly" },
  
  // Authentication Pages - Lower Priority
  { path: "signup", priority: "0.4", changefreq: "monthly" },
  { path: "signin", priority: "0.3", changefreq: "monthly" },
  
  // Legal Pages - Lower Priority but Important
  { path: "terms", priority: "0.5", changefreq: "yearly" },
  { path: "privacy", priority: "0.5", changefreq: "yearly" },
  { path: "cookies", priority: "0.5", changefreq: "yearly" },
  { path: "acceptable-use", priority: "0.5", changefreq: "yearly" },
];

const urls = pages.map((page) => {
  const loc = `${baseUrl}/${page.path}`.replace(/\/+$/, "");
  return `  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`;
}).join("\n");

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls}
</urlset>`;

const filePath = join(__dirname, "public", "sitemap-static.xml");
writeFileSync(filePath, sitemap);

console.log("✅ Static sitemap generated at /public/sitemap-static.xml");
console.log(`📄 Generated ${pages.length} URLs`);
console.log(`📅 Last modified: ${today}`);
console.log("\n💡 Tip: Run 'node generate-dynamic-sitemaps.js' to generate dynamic sitemaps for listings, vendors, and careers");
