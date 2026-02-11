import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Converts a string into a URL-friendly slug
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')     // Replace spaces with -
    .replace(/[^\w-]+/g, '')   // Remove all non-word chars
    .replace(/--+/g, '-');    // Replace multiple - with single -
}

/**
 * Creates a slug from a title and an ID
 * Format: slugified-title + id (matches user request ipad3492)
 */
export function createSlug(title: string, id: string): string {
  if (!title) return id;
  return `${slugify(title)}${id}`;
}

/**
 * Extracts the original ID from a slug
 * Assumes the ID is a 36-character UUID at the end of the string
 */
export function getIdFromSlug(slug: string | undefined): string {
  if (!slug) return '';
  
  // UUIDs are 36 characters long
  if (slug.length >= 36) {
    const potentialId = slug.slice(-36);
    // Check if it's a valid UUID
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(potentialId);
    if (isUuid) return potentialId;
  }
  
  return slug;
}
