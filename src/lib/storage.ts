import { supabase } from "./supabase";

const PRIVATE_BUCKETS = new Set(["business-assets", "after-action-reports"]);
const SIGNED_URL_TTL_SECONDS = 60 * 60;

export function parseStorageRef(urlOrPath: string | null | undefined): { bucket: string; path: string } | null {
  if (!urlOrPath) return null;

  if (!urlOrPath.startsWith("http")) {
    const trimmed = urlOrPath.replace(/^\/+/, "");
    const [bucket, ...rest] = trimmed.split("/");
    if (PRIVATE_BUCKETS.has(bucket) && rest.length > 0) {
      return { bucket, path: rest.join("/") };
    }
    return null;
  }

  try {
    const parsed = new URL(urlOrPath);
    const match = parsed.pathname.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);
    if (!match) return null;
    return { bucket: match[1], path: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

export async function resolveStorageUrl(urlOrPath: string | null | undefined): Promise<string | null> {
  if (!urlOrPath) return null;

  const ref = parseStorageRef(urlOrPath);
  if (!ref || !PRIVATE_BUCKETS.has(ref.bucket)) {
    return urlOrPath;
  }

  const { data, error } = await supabase.storage
    .from(ref.bucket)
    .createSignedUrl(ref.path, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    console.warn("Failed to sign storage URL", ref, error?.message);
    return urlOrPath;
  }

  return data.signedUrl;
}

export async function resolveStorageUrls<T extends Record<string, any>>(
  rows: T[],
  keys: (keyof T)[]
): Promise<T[]> {
  return Promise.all(
    rows.map(async (row) => {
      const next = { ...row };
      for (const key of keys) {
        const value = next[key];
        if (typeof value === "string") {
          (next as any)[key] = await resolveStorageUrl(value);
        }
      }
      return next;
    })
  );
}

export function storagePathFromUpload(bucket: string, path: string): string {
  return `${bucket}/${path}`;
}
