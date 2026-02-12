// src/components/EditListing.tsx
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { X, Tag, ChevronLeft, ChevronRight } from "lucide-react";
import { createSlug } from '../lib/utils';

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
  tags?: string[] | null;
  delivery_area?: string | null;
};

const BUCKET = "listing-images";

const deliveryAreas = [
  { value: 'local_30', label: 'Local (within 30 miles)' },
  { value: 'local_50', label: 'Local (within 50 miles)' },
  { value: 'regional_100', label: 'Regional (within 100 miles)' },
  { value: 'nationwide', label: 'Nationwide' },
];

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
  delivery_area: z.string().min(1, "Delivery area is required"),
});

export default function EditListing() {
  const { id: listingId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");

  const {
    control,
    handleSubmit,
    setValue,
    reset, // Added reset here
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
      delivery_area: "local_30",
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

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(listingId);

      let query = supabase
        .from("listings")
        .select("*, slug"); // Removed .single() here to allow query chaining

      if (isUuid) {
        query = query.eq("id", listingId);
      } else {
        query = query.eq("slug", listingId);
      }

      const { data, error } = await query.single(); // Called .single() here instead

      if (error || !data) throw new Error("Listing not found.");

      if (data.owner_id !== session.user.id) throw new Error("Not authorized to edit this listing.");

      // populate form
      // We use reset() here instead of setValue for each field.
      // reset() populates the entire form state, including default values,
      // which prevents fields from being considered "blank" if they haven't been touched.
      // This ensures that when we submit, we send all the values, not just the modified ones.
      const formData = {
        title: data.title,
        description: data.description,
        category: data.category,
        daily_rate: data.daily_rate.toString(),
        requires_special_circumstances: data.requires_special_circumstances,
        allow_same_day_booking: data.allow_same_day_booking,
        minimum_lead_time_days: data.minimum_lead_time_days ?? 0,
        delivery_area: data.delivery_area || "local_30",
      };
      
      // reset the form with the fetched data
      // This is crucial: it sets the "default values" for the form to these values
      // So if a field isn't touched, it still has this value.
      // And importantly, it doesn't clear other fields when one changes.
      // Using setValue one by one can sometimes lead to race conditions or incomplete form state
      // if not handled carefully with re-renders. reset() is the preferred way to load data.
      // We also pass the values to keep them as default values for isDirty checks.
      reset(formData); 
      
      setImages(data.images ?? []);
      setTags(data.tags ?? []);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to load listing.");
    } finally {
      setLoading(false);
    }
  }, [listingId, reset]); // Changed dependency from setValue to reset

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

  // Tag management
  const addTag = () => {
    const trimmedTag = newTag.trim().toLowerCase();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags((prev) => [...prev, trimmedTag]);
      setNewTag("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((tag) => tag !== tagToRemove));
  };

  // Submit handler
  const onSubmit = async (data: z.infer<typeof listingSchema>) => {
    if (!listingId) return;

    try {
      const payload = {
        ...data,
        daily_rate: Number(data.daily_rate),
        images,
        tags,
        delivery_area: data.delivery_area,
        specifications_text: tags.join(' '),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase.from("listings").update(payload).eq("id", listingId);
      if (error) throw error;

      toast.success("Listing updated successfully.");
      navigate(`/listing/${createSlug(data.title, listingId)}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to save listing.");
    }
  };

  if (loading) return <div className="p-4 sm:p-6 max-w-3xl mx-auto">Loading listing…</div>;

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4 sm:space-y-6">
      <button
        onClick={() => navigate("/listings")}
        className="px-3 py-2 sm:px-4 sm:py-2 bg-gray-200 rounded-lg hover:bg-gray-300 transition text-sm sm:text-base touch-target"
      >
        ← Back to Listings
      </button>

      <h1 className="text-xl sm:text-2xl font-semibold">Edit Listing</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
        <Controller
          name="title"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium mb-1">Title</div>
              <input 
                {...field} 
                className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 sm:py-2 text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
              />
              {errors.title && <p className="text-red-600 text-sm mt-1">{errors.title.message}</p>}
            </label>
          )}
        />

        <Controller
          name="description"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium mb-1">Description</div>
              <textarea 
                {...field} 
                rows={5} 
                className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 sm:py-2 text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y" 
              />
              {errors.description && <p className="text-red-600 text-sm mt-1">{errors.description.message}</p>}
            </label>
          )}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Controller
            name="category"
            control={control}
            render={({ field }) => (
              <label className="block">
                <div className="text-sm font-medium mb-1">Category</div>
                <input 
                  {...field} 
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 sm:py-2 text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
                />
                {errors.category && <p className="text-red-600 text-sm mt-1">{errors.category.message}</p>}
              </label>
            )}
          />
          <Controller
            name="daily_rate"
            control={control}
            render={({ field }) => (
              <label className="block">
                <div className="text-sm font-medium mb-1">Daily Rate (£)</div>
                <input 
                  {...field} 
                  type="number"
                  step="0.01"
                  min="0"
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 sm:py-2 text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
                />
                {errors.daily_rate && <p className="text-red-600 text-sm mt-1">{errors.daily_rate.message}</p>}
              </label>
            )}
          />
        </div>

        {/* Tags Section */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Search Tags
          </label>
          <p className="text-sm text-gray-600 mb-3">
            Add tags to help customers find your listing. Include specifications, type, brand, model, etc.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 mb-3">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
              className="flex-1 px-3 py-2.5 sm:py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
              placeholder="e.g., 180hp, tractor, agriculture"
            />
            <button
              type="button"
              onClick={addTag}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 touch-target"
            >
              <Tag className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag, index) => (
                <span
                  key={index}
                  className="inline-flex items-center px-3 py-1.5 bg-blue-100 text-blue-800 rounded-full text-sm font-medium"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="ml-2 hover:text-blue-900 touch-target"
                    aria-label={`Remove ${tag} tag`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Delivery Area / Distance */}
        <Controller
          name="delivery_area"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium mb-1">Availability Area / Distance</div>
              <select
                {...field}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2.5 sm:py-2 text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
              >
                {deliveryAreas.map((area) => (
                  <option key={area.value} value={area.value}>
                    {area.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-2">
                Specify how far from your location this item is available
              </p>
              {errors.delivery_area && (
                <p className="text-red-600 text-sm mt-1">{errors.delivery_area.message}</p>
              )}
            </label>
          )}
        />

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
          <Controller
            name="requires_special_circumstances"
            control={control}
            render={({ field }) => (
              <label className="flex items-center gap-2 cursor-pointer touch-target">
                <input 
                  type="checkbox" 
                  {...field} 
                  value={undefined} // Pass undefined for value on checkboxes
                  checked={field.value} 
                  className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm sm:text-base">Requires special circumstances</span>
              </label>
            )}
          />
          <Controller
            name="allow_same_day_booking"
            control={control}
            render={({ field }) => (
              <label className="flex items-center gap-2 cursor-pointer touch-target">
                <input 
                  type="checkbox" 
                  {...field} 
                  value={undefined} // Pass undefined for value on checkboxes
                  checked={field.value} 
                  className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm sm:text-base">Allow same-day booking</span>
              </label>
            )}
          />
        </div>

        <Controller
          name="minimum_lead_time_days"
          control={control}
          render={({ field }) => (
            <label className="block">
              <div className="text-sm font-medium mb-1">Minimum lead time (days)</div>
              <input
                type="number"
                {...field}
                className="block w-full sm:w-32 rounded-lg border border-gray-300 px-3 py-2.5 sm:py-2 text-base focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                min={0}
              />
              {errors.minimum_lead_time_days && (
                <p className="text-red-600 text-sm mt-1">{errors.minimum_lead_time_days.message}</p>
              )}
            </label>
          )}
        />

        {/* Image upload */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2">
            <div className="text-sm font-medium mb-1 sm:mb-0">Images</div>
            <div className="text-xs text-gray-500">Upload photos (multiple supported)</div>
          </div>
          <label className="block">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
            />
          </label>
          {uploadingImages && <p className="text-sm text-gray-600 mt-2">Uploading images…</p>}

          {images.length > 0 && (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {images.map((url, idx) => (
                <div key={idx} className="relative group">
                  <img 
                    src={url} 
                    alt={`img-${idx}`} 
                    className="w-full h-32 sm:h-40 object-cover rounded-lg border border-gray-200" 
                  />
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => moveImage(idx, Math.max(0, idx - 1))}
                      disabled={idx === 0}
                      className="px-2 py-1.5 rounded-lg bg-white/90 hover:bg-white shadow-md disabled:opacity-50 disabled:cursor-not-allowed touch-target"
                      aria-label="Move image left"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImage(idx, Math.min(images.length - 1, idx + 1))}
                      disabled={idx === images.length - 1}
                      className="px-2 py-1.5 rounded-lg bg-white/90 hover:bg-white shadow-md disabled:opacity-50 disabled:cursor-not-allowed touch-target"
                      aria-label="Move image right"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="px-2 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-white shadow-md touch-target"
                      aria-label="Remove image"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded">
                    {idx + 1}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-200">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto px-6 py-3 rounded-lg bg-green-600 text-white hover:bg-green-700 transition font-medium text-base touch-target disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto px-6 py-3 rounded-lg border border-gray-300 hover:bg-gray-50 transition font-medium text-base touch-target"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}