// src/components/EditListing.tsx
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";

type ListingEditable = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: string;
  daily_rate: number;
  requires_special_circumstances: boolean;
  allow_same_day_booking: boolean;
  minimum_lead_time_days: number;
  images: string[] | null;
};

const BUCKET = "listing-images";

// Validation schema
const listingSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  category: z.string().min(1, "Category is required"),
  daily_rate: z
    .string()
    .refine((val) => !isNaN(Number(val)) && Number(val) >= 0, "Daily rate must be a positive number"),
  requires_special_circumstances: z.boolean(),
  allow_same_day_booking: z.boolean(),
  minimum_lead_time_days: z.number().min(0, "Minimum lead time cannot be negative"),
});

export default function EditListing() {
  const { id: listingId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof listingSchema>>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "",
      daily_rate: "",
      requires_special_circumstances: false,
      allow_same_day_booking: false,
      minimum_lead_time_days: 0,
    },
  });

  // Helper: derive storage path from public URL
  const getPathFromPublicUrl = (url: string) => {
    try {
      const marker = `/public/${BUCKET}/`;
      const idx = url.indexOf(marker);
      if (idx === -1) return null;
      return decodeURIComponent(url.slice(idx + marker.length));
    } catch {
      return null;
    }
  };

  // Fetch listing
  const fetchListing = useCallback(async () => {
    if (!listingId) return;

    setLoading(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;

      if (!session) throw new Error("You must be signed in.");

      const { data, error } = await supabase
        .from<ListingEditable>("listings")
        .select("*")
        .eq("id", listingId)
        .single();

      if (error || !data) throw new Error("Listing not found.");

      if (data.owner_id !== session.user.id) throw new Error("Not authorized to edit this listing.");

      // populate form
      setValue("title", data.title);
      setValue("description", data.description);
      setValue("category", data.category);
      setValue("daily_rate", data.daily_rate.toString());
      setValue("requires_special_circumstances", data.requires_special_circumstances);
      setValue("allow_same_day_booking", data.allow_same_day_booking);
      setValue("minimum_lead_time_days", data.minimum_lead_time_days ?? 0);

      setImages(data.images ?? []);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to load listing.");
    } finally {
      setLoading(false);
    }
  }, [listingId, setValue]);

  useEffect(() => {
    fetchListing();
  }, [fetchListing]);

  // Image upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !listingId) return;

    setUploadingImages(true);

    try {
      const uploadedUrls: string[] = [];

      for (const file of Array.from(files)) {
        const ext = file.name.split(".").pop() ?? "jpg";
        const filePath = `${listingId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

        if (uploadError) {
          toast.error(uploadError.message);
          continue;
        }

        const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
        if (publicData?.publicUrl) uploadedUrls.push(publicData.publicUrl);
      }

      if (uploadedUrls.length) setImages((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      toast.error("Error uploading images.");
    } finally {
      setUploadingImages(false);
      if (e.target) e.target.value = "";
    }
  };

  // Remove image
  const removeImage = async (index: number) => {
    const url = images[index];
    const path = getPathFromPublicUrl(url);

    setImages((prev) => prev.filter((_, i) => i !== index));

    if (!path) return;
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error) console.error("Remove error:", error);
  };

  const moveImage = (from: number, to: number) => {
    setImages((prev) => {
      const arr = [...prev];
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return arr;
    });
  };

  // Submit handler
  const onSubmit = async (data: z.infer<typeof listingSchema>) => {
    if (!listingId) return;

    try {
      const payload = {
        ...data,
        daily_rate: Number(data.daily_rate),
        images,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase.from("listings").update(payload).eq("id", listingId);
      if (error) throw error;

      toast.success("Listing updated successfully.");
      navigate(`/listings/${listingId}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to save listing.");
    }
  };

  if (loading) return <div className="p-6 max-w-3xl mx-auto">Loading listing…</div>;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <button
        onClick={() => navigate("/listings")}
        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 transition"
      >
        ← Back to Listings
      </button>

      <h1 className="text-2xl font-semibold">Edit Listing</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Controller
          name="title"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium">Title</div>
              <input {...field} className="mt-1 block w-full rounded border px-3 py-2" />
              {errors.title && <p className="text-red-600 text-sm">{errors.title.message}</p>}
            </label>
          )}
        />

        <Controller
          name="description"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium">Description</div>
              <textarea {...field} rows={5} className="mt-1 block w-full rounded border px-3 py-2" />
              {errors.description && <p className="text-red-600 text-sm">{errors.description.message}</p>}
            </label>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Controller
            name="category"
            control={control}
            render={({ field }) => (
              <label className="block">
                <div className="text-sm font-medium">Category</div>
                <input {...field} className="mt-1 block w-full rounded border px-3 py-2" />
                {errors.category && <p className="text-red-600 text-sm">{errors.category.message}</p>}
              </label>
            )}
          />
          <Controller
            name="daily_rate"
            control={control}
            render={({ field }) => (
              <label className="block">
                <div className="text-sm font-medium">Daily Rate</div>
                <input {...field} className="mt-1 block w-full rounded border px-3 py-2" />
                {errors.daily_rate && <p className="text-red-600 text-sm">{errors.daily_rate.message}</p>}
              </label>
            )}
          />
        </div>

        <div className="flex gap-4 items-center">
          <Controller
            name="requires_special_circumstances"
            control={control}
            render={({ field }) => (
              <label className="flex items-center gap-2">
                <input type="checkbox" {...field} checked={field.value} />
                <span className="text-sm">Requires special circumstances</span>
              </label>
            )}
          />
          <Controller
            name="allow_same_day_booking"
            control={control}
            render={({ field }) => (
              <label className="flex items-center gap-2">
                <input type="checkbox" {...field} checked={field.value} />
                <span className="text-sm">Allow same-day booking</span>
              </label>
            )}
          />
        </div>

        <Controller
          name="minimum_lead_time_days"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium">Minimum lead time (days)</div>
              <input
                type="number"
                {...field}
                className="mt-1 block w-32 rounded border px-3 py-2"
                min={0}
              />
              {errors.minimum_lead_time_days && (
                <p className="text-red-600 text-sm">{errors.minimum_lead_time_days.message}</p>
              )}
            </label>
          )}
        />

        {/* Image upload */}
        <div>
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium">Images</div>
            <div className="text-xs text-gray-500">Upload photos (multiple supported)</div>
          </div>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleImageUpload}
            className="mt-2"
          />
          {uploadingImages && <p className="text-sm text-gray-600 mt-1">Uploading images…</p>}

          <div className="mt-3 grid grid-cols-3 gap-3">
            {images.map((url, idx) => (
              <div key={idx} className="relative">
                <img src={url} alt={`img-${idx}`} className="w-full h-32 object-cover rounded border" />
                <div className="absolute top-2 right-2 flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveImage(idx, Math.max(0, idx - 1))}
                    disabled={idx === 0}
                    className="px-2 py-1 rounded bg-white/80"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => moveImage(idx, Math.min(images.length - 1, idx + 1))}
                    disabled={idx === images.length - 1}
                    className="px-2 py-1 rounded bg-white/80"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="px-2 py-1 rounded bg-black/60 text-white"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 transition"
          >
            {isSubmitting ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2 rounded border hover:bg-gray-100 transition"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}