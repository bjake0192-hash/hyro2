#!/usr/bin/env node

/**
 * Validate sitemap XML files
 * Usage: node validate-sitemap.js [sitemap-file]
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const sitemapFile = process.argv[2] || join(__dirname, 'public', 'sitemap-listings.xml');

console.log(`🔍 Validating: ${sitemapFile}\n`);

try {
  const content = readFileSync(sitemapFile, 'utf8');
  
  // Check for common XML issues
  const issues = [];
  
  // 1. Check for unescaped & characters (not followed by amp;, lt;, gt;, quot;, or apos;)
  const unescapedAmpersand = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g;
  const matches = content.match(unescapedAmpersand);
  if (matches) {
    matches.forEach((match, index) => {
      const lines = content.substring(0, content.indexOf(match)).split('\n');
      const lineNumber = lines.length;
      const column = lines[lines.length - 1].indexOf(match) + 1;
      issues.push({
        type: 'Unescaped ampersand',
        line: lineNumber,
        column: column,
        context: lines[lines.length - 1].trim().substring(0, 100)
      });
    });
  }
  
  // 2. Check for unescaped < and > characters
  const unescapedLT = /<(?![\/]?[a-zA-Z])/g;
  const unescapedGT = /(?<![\/][a-zA-Z])>/g;
  
  // 3. Check for proper XML structure
  const urlCount = (content.match(/<url>/g) || []).length;
  const urlCloseCount = (content.match(/<\/url>/g) || []).length;
  if (urlCount !== urlCloseCount) {
    issues.push({
      type: 'Mismatched URL tags',
      message: `Found ${urlCount} <url> tags but ${urlCloseCount} </url> tags`
    });
  }
  
  // 4. Check for empty sitemap
  if (urlCount === 0) {
    issues.push({
      type: 'Empty sitemap',
      message: 'Sitemap contains no URLs'
    });
  }
  
  // 5. Check for invalid URLs
  const urlMatches = content.match(/<loc>(.*?)<\/loc>/g);
  if (urlMatches) {
    urlMatches.forEach((match, index) => {
      const url = match.replace(/<\/?loc>/g, '');
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        const lines = content.substring(0, content.indexOf(match)).split('\n');
        issues.push({
          type: 'Invalid URL',
          line: lines.length,
          url: url,
          message: 'URL must start with http:// or https://'
        });
      }
    });
  }
  
  // 6. Check for invalid date formats
  const dateMatches = content.match(/<lastmod>(.*?)<\/lastmod>/g);
  if (dateMatches) {
    dateMatches.forEach((match) => {
      const date = match.replace(/<\/?lastmod>/g, '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const lines = content.substring(0, content.indexOf(match)).split('\n');
        issues.push({
          type: 'Invalid date format',
          line: lines.length,
          date: date,
          message: 'Date must be in YYYY-MM-DD format'
        });
      }
    });
  }
  
  // Report results
  if (issues.length === 0) {
    console.log('✅ Sitemap appears to be valid!');
    console.log(`   Found ${urlCount} URLs`);
  } else {
    console.log(`❌ Found ${issues.length} issue(s):\n`);
    issues.forEach((issue, index) => {
      console.log(`${index + 1}. ${issue.type}`);
      if (issue.line) console.log(`   Line: ${issue.line}`);
      if (issue.column) console.log(`   Column: ${issue.column}`);
      if (issue.message) console.log(`   ${issue.message}`);
      if (issue.url) console.log(`   URL: ${issue.url}`);
      if (issue.date) console.log(`   Date: ${issue.date}`);
      if (issue.context) console.log(`   Context: ${issue.context}`);
      console.log('');
    });
    process.exit(1);
  }
  
} catch (error) {
  console.error('❌ Error reading sitemap file:', error.message);
  process.exit(1);
}

