import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useVat } from '../contexts/VatContext';
import { supabase } from '../lib/supabase';
import LocationAutocomplete from './LocationAutocomplete';
import AvailabilityCalendar from './AvailabilityCalendar';
import Lightbox from './Lightbox';
import { X, Sparkles, Tag, Upload, Search, CheckCircle, AlertCircle, MapPin, ChevronLeft, ChevronRight } from 'lucide-react';
import BrandedLoader from './BrandedLoader';

const DEFAULT_COMMISSION_RATE = 0.10;

type CreateListingProps = {
  onNavigate: (page: string) => void;
  editingId?: string;
  inModal?: boolean;
};

export default function CreateListing({ onNavigate, editingId, inModal = false }: CreateListingProps) {
  const { user, profile } = useAuth();
  const { isVatRegistered } = useVat();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(!!editingId);
  const [error, setError] = useState('');
  const isMountedRef = useRef(true);
  const navigationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const prevDailyRateRef = useRef<string>('');
  const prevCommissionRateRef = useRef<number>(DEFAULT_COMMISSION_RATE);
  const prevGlobalSettingsRef = useRef<string>('');
  const commissionAcceptedRef = useRef<boolean>(false);
  const prevFormDataTagsRef = useRef<string>('');
  const prevTitleRef = useRef<string>('');
  const prevDescriptionRef = useRef<string>('');
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (navigationTimeoutRef.current) {
        clearTimeout(navigationTimeoutRef.current);
      }
    };
  }, []);
  const [commissionRate, setCommissionRate] = useState<number>(DEFAULT_COMMISSION_RATE);
  const [commissionAccepted, setCommissionAccepted] = useState(false);
  const [globalCommissionSettings, setGlobalCommissionSettings] = useState<{
    effective_from: string;
    tiers: Array<{
      price_from?: number | null;
      price_to?: number | null;
      commission_rate?: number | null; // decimal (e.g., 0.1 for 10%)
    }>;
  } | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Construction',
    dailyRate: '',
    location: '',
    fullAddress: '', // Store full address separately
    imageUrls: [''],
    deliveryArea: 'local_30',
    requiresSpecialCircumstances: false,
    specialCircumstancesType: '' as 'driver' | 'operator' | 'certification' | '',
    allowSameDayBooking: false,
    minimumLeadTimeDays: 0,
    tags: [] as string[],
    registrationNumber: '',
    pickupAvailable: false,
    pickupAddress: '',
  });
  const [dvlaData, setDvlaData] = useState<any>(null);
  const [uploadedImages, setUploadedImages] = useState<File[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [aiEnriching, setAiEnriching] = useState(false);
  const [locationCoords, setLocationCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationIsValid, setLocationIsValid] = useState(false);
  const [useBusinessAddress, setUseBusinessAddress] = useState(false);
  const [lookingUpVehicle, setLookingUpVehicle] = useState(false);
  const [vehicleLookupError, setVehicleLookupError] = useState('');
  const [vehicleData, setVehicleData] = useState<any>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [assigningCategory, setAssigningCategory] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [certifications, setCertifications] = useState<{ id: string; name: string; description?: string }[]>([]);
  const [certificationSearch, setCertificationSearch] = useState('');
  const [showCertificationSuggestions, setShowCertificationSuggestions] = useState(false);
  const [filteredCertifications, setFilteredCertifications] = useState<{ id: string; name: string; description?: string }[]>([]);
  const [selectedCertificationId, setSelectedCertificationId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [isMobile, setIsMobile] = useState(false);
  const [similarListings, setSimilarListings] = useState<any[]>([]);
  const [loadingSimilarListings, setLoadingSimilarListings] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<number, string>>({});

  // Check if user is a vendor account (not corporate/pro/master)
  const isVendorAccount = profile && 
    (profile.account_type === 'vendor' || 
     (profile.is_business && profile.account_type !== 'corporate' && profile.account_type !== 'pro' && profile.account_type !== 'master'));

  const getGlobalCommissionForDailyRate = (dailyRate: number): number | null => {
    if (!globalCommissionSettings) return null;
    const today = new Date().toISOString().slice(0, 10);
    if (!globalCommissionSettings.effective_from || globalCommissionSettings.effective_from > today) return null;
    const tiers = Array.isArray(globalCommissionSettings.tiers) ? globalCommissionSettings.tiers : [];

    for (const tier of tiers) {
      const from = typeof tier.price_from === 'number' ? tier.price_from : null;
      const to = typeof tier.price_to === 'number' ? tier.price_to : null;
      const rate = typeof tier.commission_rate === 'number' ? tier.commission_rate : null;
      if (rate == null) continue;
      if (from == null && to == null) continue;
      const lowerOk = from == null ? true : dailyRate >= from;
      const upperOk = to == null ? true : dailyRate <= to;
      if (lowerOk && upperOk) return rate;
    }
    return null;
  };

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load global commission settings for business users (used for display + default commission calculation)
  useEffect(() => {
    const fetchGlobalCommission = async () => {
      try {
        if (!user || !profile?.is_business) {
          // Only clear settings if they were previously set - don't call setState if already null
          setGlobalCommissionSettings(prev => {
            if (prev === null) {
              return prev; // Already null, return same reference to prevent re-render
            }
            return null; // Was set, now clear it
          });
          return;
        }
        const { data, error } = await supabase
          .from('global_commission_settings')
          .select('effective_from, tiers')
          .eq('id', 1)
          .single();
        if (error) return;
        if (data) {
          const newSettings = {
            effective_from: data.effective_from,
            tiers: (data.tiers || []) as any[],
          };
          // Only update if settings actually changed to prevent re-renders
          setGlobalCommissionSettings(prev => {
            // If prev is null, definitely update
            if (prev === null) {
              return newSettings;
            }
            // Compare values - only update if different
            if (prev.effective_from === newSettings.effective_from) {
              const prevTiersStr = JSON.stringify(prev.tiers || []);
              const newTiersStr = JSON.stringify(newSettings.tiers || []);
              if (prevTiersStr === newTiersStr) {
                return prev; // Same values, return same reference to prevent re-render
              }
            }
            return newSettings; // Values changed, update
          });
        }
      } catch {
        // Ignore – fall back to DEFAULT_COMMISSION_RATE
      }
    };

    fetchGlobalCommission();
  }, [user?.id, profile?.is_business]); // Use user.id instead of user object to prevent re-renders

  // For new listings, derive commission from global structure if it's active and matches
  useEffect(() => {
    if (editingId) return;
    
    const dailyRateStr = formData.dailyRate || '';
    const dailyRate = parseFloat(dailyRateStr);
    const globalSettingsKey = `${globalCommissionSettings?.effective_from || ''}-${JSON.stringify(globalCommissionSettings?.tiers || [])}`;
    
    // Check if anything actually changed using refs
    const dailyRateChanged = prevDailyRateRef.current !== dailyRateStr;
    const settingsChanged = prevGlobalSettingsRef.current !== globalSettingsKey;
    
    if (!dailyRateChanged && !settingsChanged) {
      return; // Nothing changed, skip update
    }
    
    // Update refs
    prevDailyRateRef.current = dailyRateStr;
    prevGlobalSettingsRef.current = globalSettingsKey;
    
    if (!formData.dailyRate || isNaN(dailyRate) || dailyRate <= 0) {
      // Only update if rate actually changed
      if (prevCommissionRateRef.current !== DEFAULT_COMMISSION_RATE) {
        setCommissionRate(DEFAULT_COMMISSION_RATE);
        prevCommissionRateRef.current = DEFAULT_COMMISSION_RATE;
        // Only reset commissionAccepted if it was true - use ref to check without causing re-render
        if (commissionAcceptedRef.current === true) {
          commissionAcceptedRef.current = false;
          setCommissionAccepted(false);
        }
      }
      return;
    }
    
    const globalRate = getGlobalCommissionForDailyRate(dailyRate);
    const newRate = globalRate ?? DEFAULT_COMMISSION_RATE;
    
    // Only update if rate actually changed
    if (prevCommissionRateRef.current !== newRate) {
      setCommissionRate(newRate);
      prevCommissionRateRef.current = newRate;
      // Only reset commissionAccepted if it was previously accepted - use ref to check
      if (commissionAcceptedRef.current === true) {
        commissionAcceptedRef.current = false;
        setCommissionAccepted(false);
      }
    }
  // Only depend on primitive values to prevent infinite loops
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId, formData.dailyRate, globalCommissionSettings?.effective_from]);

  // Fetch similar listings for price comparison (Step 4)
  useEffect(() => {
    if (currentStep === 4 && formData.category && locationCoords && formData.dailyRate) {
      fetchSimilarListings();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, formData.category, locationCoords?.lat, locationCoords?.lng, formData.dailyRate]);

  const fetchSimilarListings = async () => {
    if (!locationCoords || !formData.category) return;
    
    try {
      setLoadingSimilarListings(true);
      const userCountry = profile?.country_code || 'GB';
      const { data, error } = await supabase
        .from('listings')
        .select('id, title, daily_rate, location, latitude, longitude, category')
        .eq('status', 'active')
        .eq('country_code', userCountry)
        .eq('is_deleted', false)
        .eq('category', formData.category)
        .neq('owner_id', user!.id) // Exclude user's own listings
        .limit(10);

      if (error) throw error;

      if (data && data.length > 0) {
        // Calculate distance and filter within reasonable range (50km)
        const listingsWithDistance = data
          .filter((listing) => listing.latitude && listing.longitude)
          .map((listing) => {
            const distance = calculateDistance(
              locationCoords.lat,
              locationCoords.lng,
              Number(listing.latitude),
              Number(listing.longitude)
            );
            return { ...listing, distance };
          })
          .filter((listing) => listing.distance <= 50)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 5);

        setSimilarListings(listingsWithDistance);
      } else {
        setSimilarListings([]);
      }
    } catch (err) {
      console.error('Error fetching similar listings:', err);
      setSimilarListings([]);
    } finally {
      setLoadingSimilarListings(false);
    }
  };

  // Calculate distance between two coordinates (Haversine formula)
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const deliveryAreas = [
    { value: 'local_30', label: 'Local (within 30 miles)' },
    { value: 'local_50', label: 'Local (within 50 miles)' },
    { value: 'regional_100', label: 'Regional (within 100 miles)' },
    { value: 'nationwide', label: 'Nationwide' },
  ];

  const leadTimeOptions = [
    { value: 1, label: '1 day' },
    { value: 2, label: '2 days' },
    { value: 3, label: '3 days' },
    { value: 4, label: '4 days' },
    { value: 5, label: '5 days' },
    { value: 6, label: '6 days' },
    { value: 7, label: '1 week' },
    { value: 14, label: '2 weeks' },
  ];

  // Load form state from localStorage on mount
  useEffect(() => {
    if (editingId) {
      fetchListing();
      return; // Don't load from localStorage when editing
    }

    // Check if draft was cancelled - if so, don't load it
    const wasCancelled = sessionStorage.getItem('createListing_cancelled');
    if (wasCancelled) {
      // Clear the cancellation flag and the draft
      sessionStorage.removeItem('createListing_cancelled');
      localStorage.removeItem('createListing_draft');
      return; // Start with fresh form
    }

    // Load saved form data from localStorage
    const savedData = localStorage.getItem('createListing_draft');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.formData) {
          setFormData(parsed.formData);
        }
        if (parsed.dvlaData) setDvlaData(parsed.dvlaData);
        if (parsed.locationCoords) setLocationCoords(parsed.locationCoords);
        if (parsed.newTag) setNewTag(parsed.newTag);
      } catch (e) {
        console.error('Failed to load saved form data:', e);
      }
    }
  }, [editingId]);

  // Save form state to localStorage whenever it changes (debounced)
  useEffect(() => {
    if (editingId) return; // Don't save drafts when editing

    // Check if tags changed using ref to prevent unnecessary re-renders
    const tagsStr = JSON.stringify(formData.tags || []);
    const tagsChanged = prevFormDataTagsRef.current !== tagsStr;
    
    // Update ref if tags changed
    if (tagsChanged) {
      prevFormDataTagsRef.current = tagsStr;
    }

    const timeoutId = setTimeout(() => {
      const dataToSave = {
        formData,
        dvlaData,
        locationCoords,
        newTag,
        timestamp: Date.now(),
      };
      localStorage.setItem('createListing_draft', JSON.stringify(dataToSave));
    }, 500); // Debounce: save 500ms after last change

    return () => clearTimeout(timeoutId);
    // Use individual formData properties instead of the object to prevent infinite re-renders
    // Removed JSON.stringify(formData.tags) from dependencies - using ref to track changes instead
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.title, formData.description, formData.category, formData.dailyRate, formData.location, formData.fullAddress, formData.imageUrls, formData.deliveryArea, formData.requiresSpecialCircumstances, formData.specialCircumstancesType, formData.allowSameDayBooking, formData.minimumLeadTimeDays, formData.registrationNumber, formData.pickupAvailable, formData.pickupAddress, dvlaData, locationCoords?.lat, locationCoords?.lng, newTag, editingId]);

  // Fetch categories from database
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data, error } = await supabase
          .from('categories')
          .select('name')
          .eq('is_active', true)
          .order('display_order', { ascending: true });
        
        if (error) throw error;
        
        if (data && data.length > 0) {
          const categoryNames = data.map(c => c.name);
          setCategories(categoryNames);
          // Set default category to first one if not editing and no category set
          if (!editingId && !formData.category) {
            setFormData(prev => ({ ...prev, category: categoryNames[0] || 'Tools' }));
          }
        } else {
          // Fallback to default categories
          const defaultCategories = [
            'Construction', 'Vehicles', 'Tools', 'Gardening', 'Industrial',
            'Events', 'Cleaning', 'Electronics'
          ];
          setCategories(defaultCategories);
        }
      } catch (err) {
        console.error('Error fetching categories:', err);
        // Fallback to default categories
        const defaultCategories = [
          'Construction', 'Vehicles', 'Tools', 'Gardening', 'Industrial',
          'Events', 'Cleaning', 'Electronics'
        ];
        setCategories(defaultCategories);
      }
    };
    
    fetchCategories();
  }, [editingId]);

  // Fetch certifications for autocomplete
  useEffect(() => {
    const fetchCertifications = async () => {
      try {
        const { data, error } = await supabase
          .from('certifications')
          .select('id, name, description')
          .eq('is_active', true)
          .order('name', { ascending: true });
        
        if (error) throw error;
        
        setCertifications(data || []);
      } catch (err) {
        console.error('Error fetching certifications:', err);
        setCertifications([]);
      }
    };
    
    fetchCertifications();
  }, []);

  // Filter certifications based on search
  useEffect(() => {
    if (!certificationSearch.trim()) {
      setFilteredCertifications(prev => prev.length === 0 ? prev : []);
      setShowCertificationSuggestions(false);
      return;
    }

    const searchLower = certificationSearch.toLowerCase();
    const filtered = certifications.filter(cert =>
      cert.name.toLowerCase().includes(searchLower) ||
      (cert.description && cert.description.toLowerCase().includes(searchLower))
    );
    
    // Only update if filtered results actually changed
    setFilteredCertifications(prev => {
      if (prev.length === filtered.length && 
          prev.every((p, i) => p.id === filtered[i]?.id)) {
        return prev; // Same results, return same reference
      }
      return filtered;
    });
    setShowCertificationSuggestions(filtered.length > 0);
  }, [certificationSearch, certifications.length]);

  // Auto-assign category using AI when title or description changes significantly
  useEffect(() => {
    if (editingId) return; // Don't auto-assign when editing
    
    const title = formData.title.trim();
    const description = formData.description.trim();
    
    // Only auto-assign if title has at least 3 words and category hasn't been manually changed recently
    if (title.length >= 10 && title.split(/\s+/).length >= 2 && categories.length > 0) {
      const timeoutId = setTimeout(async () => {
        try {
          setAssigningCategory(true);
          
          const { data: { session } } = await supabase.auth.getSession();
          
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/assign-category`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
              },
              body: JSON.stringify({
                title: title,
                description: description,
                tags: formData.tags,
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            if (data.category && categories.includes(data.category)) {
              setFormData(prev => ({ ...prev, category: data.category }));
            }
          }
        } catch (err) {
          console.error('Error assigning category:', err);
          // Silently fail - user can manually select category
        } finally {
          setAssigningCategory(false);
        }
      }, 1500); // Debounce: wait 1.5 seconds after user stops typing
      
      return () => clearTimeout(timeoutId);
    }
  }, [formData.title, formData.description, categories.length, editingId]);

  // Clear saved draft on successful submit or cancel
  const clearDraft = (wasCancelled = false) => {
    localStorage.removeItem('createListing_draft');
    // Mark as cancelled in sessionStorage so it doesn't reload on next open
    if (wasCancelled) {
      sessionStorage.setItem('createListing_cancelled', 'true');
    }
    // Reset form state to initial values
    setFormData({
      title: '',
      description: '',
      category: 'Construction',
      dailyRate: '',
      location: '',
      imageUrls: [''],
      deliveryArea: 'local_30',
      requiresSpecialCircumstances: false,
      specialCircumstancesType: '' as 'driver' | 'operator' | 'certification' | '',
      allowSameDayBooking: false,
      minimumLeadTimeDays: 0,
      tags: [] as string[],
      registrationNumber: '',
      pickupAvailable: false,
      pickupAddress: '',
    });
    setDvlaData(null);
    setLocationCoords(null);
    setLocationIsValid(false);
    setNewTag('');
    setUploadedImages([]);
    setVehicleData(null);
    setVehicleLookupError('');
    setCurrentStep(1);
    setSimilarListings([]);
  };

  // Clear draft when component unmounts (e.g., when modal closes)
  useEffect(() => {
    return () => {
      // Only clear if not editing and component is unmounting
      if (!editingId) {
        // Small delay to allow navigation to complete
        setTimeout(() => {
          const currentPath = window.location.pathname;
          // Only clear if we're no longer on the create listing page
          if (!currentPath.includes('/create-listing') && !currentPath.includes('/listings/create')) {
            clearDraft();
          }
        }, 100);
      }
    };
  }, [editingId]);

  const fetchListing = async () => {
    try {
      setLoadingData(true);
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('id', editingId)
        .single();

      if (error) throw error;

      if (data) {
        setCommissionRate(data.commission_rate ?? DEFAULT_COMMISSION_RATE);
        setFormData({
          title: data.title,
          description: data.description,
          category: data.category,
          dailyRate: data.daily_rate.toString(),
          location: data.location,
          imageUrls: data.images && data.images.length > 0 ? data.images : [''],
          deliveryArea: data.delivery_area || 'local_30',
          requiresSpecialCircumstances: data.requires_special_circumstances || false,
          specialCircumstancesType: data.special_circumstances_type || '',
          allowSameDayBooking: data.allow_same_day_booking || false,
          minimumLeadTimeDays: data.minimum_lead_time_days || 0,
          tags: data.tags || [],
          registrationNumber: data.registration_number || '',
          pickupAvailable: data.pickup_available || false,
          pickupAddress: data.pickup_address || '',
          fullAddress: data.pickup_address || '', // Use pickup address as full address if available
        });
        if (data.latitude && data.longitude) {
          setLocationCoords({ lat: data.latitude, lng: data.longitude });
          setLocationIsValid(true);
        } else {
          setLocationIsValid(false);
        }
        // Load DVLA data from specifications if it exists
        if (data.specifications && data.specifications.dvla) {
          setDvlaData(data.specifications.dvla);
        }
        // Load certification if editing and certification is selected
        if (data.required_certification_id) {
          const { data: certData } = await supabase
            .from('certifications')
            .select('name')
            .eq('id', data.required_certification_id)
            .single();
          
          if (certData) {
            setSelectedCertificationId(data.required_certification_id);
            setCertificationSearch(certData.name);
          }
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load listing');
    } finally {
      setLoadingData(false);
    }
  };

  // Geocode address to get coordinates if not already provided
  const geocodeAddress = async (address: string): Promise<{ lat: number; lng: number } | null> => {
    if (!address || !address.trim()) return null;
    
    // Check if Google Maps API is available
    if (typeof window !== 'undefined' && (window as any).google?.maps?.Geocoder) {
      return new Promise((resolve) => {
        const geocoder = new (window as any).google.maps.Geocoder();
        geocoder.geocode({ address }, (results: any, status: string) => {
          if (status === 'OK' && results && results[0]?.geometry?.location) {
            const lat = results[0].geometry.location.lat();
            const lng = results[0].geometry.location.lng();
            console.log(`[CreateListing] Geocoded "${address}" to coordinates: ${lat}, ${lng}`);
            resolve({ lat, lng });
          } else {
            console.warn(`[CreateListing] Geocoding failed for "${address}": ${status}`);
            resolve(null);
          }
        });
      });
    }
    
    return null;
  };

  const handleSaveAndClose = async () => {
    setError('');
    setLoading(true);

    try {
      // Validate minimum required fields for draft
      if (!formData.title.trim()) {
        setError('Please enter a title to save as draft');
        setLoading(false);
        return;
      }

      let imageUrls: string[] = [];

      // Upload new images if any
      if (uploadedImages.length > 0) {
        setUploadingImages(true);
        const uploadPromises = uploadedImages.map(async (file) => {
          const fileExt = file.name.split('.').pop();
          const fileName = `${user!.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

          const { data, error } = await supabase.storage
            .from('listing-images')
            .upload(fileName, file, {
              cacheControl: '3600',
              upsert: false
            });

          if (error) throw error;

          const { data: { publicUrl } } = supabase.storage
            .from('listing-images')
            .getPublicUrl(fileName);

          return publicUrl;
        });

        imageUrls = await Promise.all(uploadPromises);
        setUploadingImages(false);
      }

      // Add existing URL-based images
      const existingUrls = formData.imageUrls.filter((url) => url.trim() !== '');
      imageUrls = [...imageUrls, ...existingUrls];

      if (imageUrls.length === 0) {
        imageUrls.push('https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop');
      }

      const listingData: any = {
        owner_id: user!.id,
        title: formData.title,
        description: formData.description || 'Draft listing - description pending',
        category: formData.category,
        daily_rate: formData.dailyRate ? parseFloat(formData.dailyRate) : 0,
        location: formData.location || 'Location pending',
        latitude: locationCoords?.lat || null,
        longitude: locationCoords?.lng || null,
        images: imageUrls,
        status: 'inactive', // Save as inactive/draft
        country_code: profile?.country_code || 'GB',
        delivery_area: formData.deliveryArea,
        requires_special_circumstances: formData.requiresSpecialCircumstances,
        special_circumstances_type: formData.requiresSpecialCircumstances ? formData.specialCircumstancesType : null,
        required_certification_id: formData.specialCircumstancesType === 'certification' ? selectedCertificationId : null,
        allow_same_day_booking: formData.allowSameDayBooking,
        minimum_lead_time_days: formData.allowSameDayBooking ? 0 : formData.minimumLeadTimeDays,
        commission_rate: commissionRate,
        tags: formData.tags,
        specifications_text: formData.tags.join(' '),
        registration_number: formData.registrationNumber || null,
        specifications: dvlaData ? { dvla: dvlaData } : {},
        pickup_available: formData.pickupAvailable,
        pickup_address: formData.pickupAvailable ? (formData.fullAddress || formData.pickupAddress) : null,
      };

      const { error } = await supabase.from('listings').insert(listingData);

      if (error) throw error;

      // Clear saved draft on successful save
      clearDraft();
      onNavigate('listings');
    } catch (err: any) {
      setError(err.message || 'Failed to save draft');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    
    // Prevent multiple submissions
    if (loading || uploadingImages) {
      return;
    }
    
    // Check if already navigating
    if (!isMountedRef.current) {
      return;
    }
    
    setError('');

    if (!editingId && !commissionAccepted) {
      setError('Please confirm you accept the commission before creating your listing.');
      return;
    }
    
    // Check listing limit for vendor accounts (only when creating new listing, not editing)
    if (!editingId && isVendorAccount) {
      const { count, error: countError } = await supabase
        .from('listings')
        .select('*', { count: 'exact', head: true })
        .eq('owner_id', user!.id)
        .eq('is_deleted', false);
      
      if (countError) {
        console.error('Error checking listing count:', countError);
      } else {
        const listingCount = count || 0;
        if (listingCount >= 10) {
          if (isMountedRef.current) {
            setShowUpgradeModal(true);
          }
          return;
        }
      }
    }

    // Check again before setting loading state
    if (!isMountedRef.current) {
      return;
    }
    
    setLoading(true);

    try {
      let imageUrls: string[] = [];

      // Upload new images if any
      if (uploadedImages.length > 0) {
        setUploadingImages(true);
        const uploadPromises = uploadedImages.map(async (file) => {
          const fileExt = file.name.split('.').pop();
          const fileName = `${user!.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

          const { data, error } = await supabase.storage
            .from('listing-images')
            .upload(fileName, file, {
              cacheControl: '3600',
              upsert: false
            });

          if (error) throw error;

          const { data: { publicUrl } } = supabase.storage
            .from('listing-images')
            .getPublicUrl(fileName);

          return publicUrl;
        });

        imageUrls = await Promise.all(uploadPromises);
        setUploadingImages(false);
      }

      // Add existing URL-based images
      const existingUrls = formData.imageUrls.filter((url) => url.trim() !== '');
      imageUrls = [...imageUrls, ...existingUrls];

      if (imageUrls.length === 0) {
        imageUrls.push('https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop');
      }

      // Validate location is selected from autocomplete - MANDATORY
      if (!locationCoords || !locationCoords.lat || !locationCoords.lng) {
        setError('Please select a location from the dropdown suggestions. Autocomplete selection with valid coordinates is required.');
        setLoading(false);
        return;
      }

      // Ensure coordinates are valid numbers
      if (isNaN(locationCoords.lat) || isNaN(locationCoords.lng)) {
        setError('Invalid location coordinates. Please select a location from the dropdown suggestions.');
        setLoading(false);
        return;
      }

      // Validate certification is selected if certification type is required
      if (formData.specialCircumstancesType === 'certification' && !selectedCertificationId) {
        setError('Please select a certification from the dropdown suggestions.');
        setLoading(false);
        return;
      }

      // Use coordinates from autocomplete (no fallback geocoding)
      const finalCoords = locationCoords;

      const listingDataBase = {
        owner_id: user!.id,
        title: formData.title,
        description: formData.description,
        category: formData.category,
        daily_rate: parseFloat(formData.dailyRate),
        location: formData.location,
        latitude: finalCoords.lat,
        longitude: finalCoords.lng,
        images: imageUrls,
        status: 'active',
        country_code: profile?.country_code || 'GB',
        delivery_area: formData.deliveryArea,
        requires_special_circumstances: formData.requiresSpecialCircumstances,
        special_circumstances_type: formData.requiresSpecialCircumstances ? formData.specialCircumstancesType : null,
        required_certification_id: formData.specialCircumstancesType === 'certification' ? selectedCertificationId : null,
        allow_same_day_booking: formData.allowSameDayBooking,
        minimum_lead_time_days: formData.allowSameDayBooking ? 0 : formData.minimumLeadTimeDays,
        tags: formData.tags,
        specifications_text: formData.tags.join(' '),
        registration_number: formData.registrationNumber || null,
        specifications: dvlaData ? { dvla: dvlaData } : {},
        pickup_available: formData.pickupAvailable,
        pickup_address: formData.pickupAvailable ? (formData.fullAddress || formData.pickupAddress) : null,
      };

      let error;
      let result;
      if (editingId) {
        result = await supabase
          .from('listings')
          .update(listingDataBase)
          .eq('id', editingId)
          .select();
        error = result.error;
      } else {
        result = await supabase
          .from('listings')
          .insert({ ...listingDataBase, commission_rate: commissionRate })
          .select();
        error = result.error;
      }

      if (error) {
        console.error('Supabase error:', error);
        // Check for specific error types
        if (error.code === '23505') { // Unique constraint violation
          throw new Error('A listing with these details already exists. Please check your listings.');
        } else if (error.code === '23503') { // Foreign key violation
          throw new Error('Invalid data. Please check all fields are correct.');
        } else if (error.message?.includes('301') || error.message?.includes('redirect')) {
          throw new Error('Network redirect error. Please check your connection and try again.');
        }
        throw error;
      }

      // Verify the listing was actually created
      if (!result.data || (Array.isArray(result.data) && result.data.length === 0)) {
        throw new Error('Listing creation completed but no data was returned. Please check your listings.');
      }

      // CRITICAL FIX FOR REACT ERROR 301:
      // Set mounted to false IMMEDIATELY to prevent ALL state updates
      isMountedRef.current = false;
      
      // Clear localStorage (no React state updates)
      try {
        localStorage.removeItem('createListing_draft');
        if (!editingId) {
          sessionStorage.setItem('createListing_cancelled', 'true');
        }
      } catch (e) {
        // Ignore storage errors
      }
      
      // Check if mobile device directly (don't rely on state)
      const isMobileDevice = typeof window !== 'undefined' && window.innerWidth < 768;
      
      // ALWAYS use window.location.replace() for mobile/modal
      // This causes full page reload, completely bypassing React Router
      // React error 301 = "Cannot update during state transition"
      // Full page reload prevents ALL React state update issues
      if (inModal || isMobile || isMobileDevice) {
        // Use replace() instead of href to prevent back button issues
        window.location.replace('/listings');
        // Exit immediately - navigation will happen
        return;
      }
      
      // Desktop: try React Router, fallback to window.location
      try {
        onNavigate('listings');
      } catch (e) {
        window.location.replace('/listings');
      }
      
      return; // Exit function
    } catch (err: any) {
      console.error('Error creating listing:', err);
      
      // Only update state if component is still mounted and not navigating
      if (!isMountedRef.current) {
        return;
      }
      
      // Check if it's a React error (301) or navigation error
      const errorMessage = err.message || err.toString() || '';
      const errorString = String(errorMessage).toLowerCase();
      const isReactError = errorString.includes('301') || 
                          errorString.includes('cannot update') ||
                          errorString.includes('state transition') ||
                          errorString.includes('minified react error') ||
                          errorString.includes('rendering');
      
      if (isReactError || err.status === 301 || err.code === '301') {
        // For React errors, the listing might have been created successfully
        // Use window.location to navigate away and prevent further React errors
        console.warn('React navigation error detected. Listing may have been created successfully.');
        setTimeout(() => {
          window.location.href = '/listings';
        }, 100);
      } else if (errorString.includes('redirect')) {
        setError('Navigation error occurred. Your listing may have been created. Please check your listings page.');
      } else {
        setError(errorMessage || 'Failed to create listing. Please check all fields are completed correctly.');
      }
    } finally {
      // Only update state if component is still mounted and not navigating
      if (isMountedRef.current) {
        setLoading(false);
        setUploadingImages(false);
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(file => {
      const isValidType = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'].includes(file.type);
      const isValidSize = file.size <= 5242880; // 5MB
      return isValidType && isValidSize;
    });

    if (validFiles.length !== files.length) {
      setError('Some files were rejected. Images must be JPEG, PNG, WebP, or GIF and under 5MB.');
    }

    setUploadedImages(prev => [...prev, ...validFiles].slice(0, 5));
  };

  const removeUploadedImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
  };

  const addImageUrl = () => {
    setFormData({
      ...formData,
      imageUrls: [...formData.imageUrls, ''],
    });
  };

  const removeImageUrl = (index: number) => {
    setFormData({
      ...formData,
      imageUrls: formData.imageUrls.filter((_, i) => i !== index),
    });
  };

  const updateImageUrl = (index: number, value: string) => {
    const newUrls = [...formData.imageUrls];
    newUrls[index] = value;
    setFormData({ ...formData, imageUrls: newUrls });
  };

  const handleLocationChange = (address: string, lat?: number, lng?: number, city?: string) => {
    // Extract city/town name from address
    let townName = '';
    
    if (city) {
      // Use city from Google Places API if available
      townName = city;
    } else {
      // Fallback: Extract city from address
      // Strategy: Split by comma, look for the most likely city part
      // Skip country and postcode/zipcode
      const addressParts = address.split(',').map(part => part.trim());
      
      if (addressParts.length > 0) {
        // Iterate backwards
        for (let i = addressParts.length - 1; i >= 0; i--) {
          const part = addressParts[i];
          const upperPart = part.toUpperCase();
          
          // Skip Country
          const isCountry = ['UK', 'USA', 'US', 'GB', 'GBR', 'UNITED KINGDOM', 'ENGLAND', 'SCOTLAND', 'WALES'].includes(upperPart);
          if (isCountry) continue;
          
          // Skip Postcode/Zipcode (contains numbers, usually short)
          // UK postcode regex approximation: start with letter, contains number, usually < 8 chars
          // Simple heuristic: has number and length < 9
          const hasNumber = /\d/.test(part);
          const isShort = part.length < 9;
          const isPostcode = hasNumber && isShort;
          
          if (isPostcode) continue;
          
          // If we found a part that is neither country nor postcode, assume it's the city
          townName = part;
          
          // Extra cleanup: if the city part contains a postcode at the end, strip it
          // e.g. "London SW1A 2AA" -> "London"
          const postcodeMatch = townName.match(/\s+[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i);
          if (postcodeMatch) {
             townName = townName.substring(0, postcodeMatch.index).trim();
             // Remove trailing comma if any
             if (townName.endsWith(',')) townName = townName.slice(0, -1).trim();
          }
          
          break;
        }
        
        // Fallback: If we skipped everything (e.g. only had postcodes?), take the first part
        if (!townName && addressParts.length > 0) {
          townName = addressParts[0];
        }
      }
    }
    
    setFormData((prev) => ({ 
      ...prev, 
      location: townName, // Store only town/city name for display
      fullAddress: address, // Store full address separately
      // If pickup is enabled, set pickup address to the full address
      pickupAddress: prev.pickupAvailable ? address : prev.pickupAddress
    }));
    if (lat && lng) {
      setLocationCoords({ lat, lng });
      setLocationIsValid(true);
    } else {
      setLocationIsValid(false);
    }
  };

  const addTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim().toLowerCase())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, newTag.trim().toLowerCase()],
      });
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(tag => tag !== tagToRemove),
    });
  };

  const handleVehicleLookup = async () => {
    if (!formData.registrationNumber.trim()) {
      setVehicleLookupError('Please enter a registration number first');
      return;
    }

    // Clean the registration number (remove spaces, convert to uppercase)
    const regNumber = formData.registrationNumber.replace(/\s+/g, '').toUpperCase();

    try {
      setLookingUpVehicle(true);
      setVehicleLookupError('');
      setVehicleData(null);

      // Call DVLA API via Supabase Edge Function
      const { data: { session } } = await supabase.auth.getSession();
      
      // Get Supabase URL and key from environment with fallbacks (same as supabase.ts)
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI';
      
      console.log('[DVLA] Supabase URL:', supabaseUrl ? 'configured' : 'missing');
      console.log('[DVLA] Anon Key:', anonKey ? 'configured' : 'missing');
      
      console.log('[DVLA] Calling Edge Function:', `${supabaseUrl}/functions/v1/dvla-vehicle-lookup`);
      console.log('[DVLA] Registration number:', regNumber);
      
      let response: Response;
      try {
        response = await fetch(
          `${supabaseUrl}/functions/v1/dvla-vehicle-lookup`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session?.access_token || anonKey}`,
              'Content-Type': 'application/json',
              'apikey': anonKey,
            },
            body: JSON.stringify({
              registrationNumber: regNumber,
            }),
          }
        );
      } catch (fetchError: any) {
        console.error('[DVLA] Fetch error:', fetchError);
        throw new Error('Network error. Please check your internet connection and try again.');
      }

      console.log('[DVLA] Response status:', response.status);
      
      // Check if response is HTML (404 page) or not JSON
      const contentType = response.headers.get('content-type') || '';
      const isHtmlResponse = contentType.includes('text/html') || response.status === 404;
      
      if (!response.ok || isHtmlResponse) {
        // If Edge Function doesn't exist or returns HTML (404 page)
        if (isHtmlResponse || response.status === 404 || response.status >= 500) {
          const errorText = await response.text().catch(() => '');
          console.log('[DVLA] Edge Function unavailable (status:', response.status, ')');
          throw new Error('DVLA lookup service is not available. Please ensure the Edge Function is deployed or enter vehicle details manually.');
        }
        
        // Try to parse error response as JSON
        let errorData: any = {};
        try {
          const errorText = await response.text();
          if (errorText.trim().startsWith('<!DOCTYPE') || errorText.trim().startsWith('<html')) {
            throw new Error('DVLA lookup service is not available. Please ensure the Edge Function is deployed or enter vehicle details manually.');
          }
          errorData = JSON.parse(errorText);
        } catch (parseError) {
          errorData = { error: 'Failed to lookup vehicle. Please try again or enter details manually.' };
        }
        
        console.error('[DVLA] Edge Function error:', errorData);
        throw new Error(errorData.error || errorData.message || 'Failed to lookup vehicle');
      }

      const data = await response.json();
      console.log('[DVLA] Success! Vehicle data:', data);
      setVehicleData(data);
      populateVehicleData(data);
    } catch (err: any) {
      console.error('Vehicle lookup error:', err);
      const errorMessage = err.message || '';
      
      // Provide user-friendly error messages
      if (errorMessage.includes('not configured') || errorMessage.includes('not available')) {
        setVehicleLookupError('DVLA lookup service is not available. Please ensure the Edge Function is deployed or enter vehicle details manually.');
      } else if (errorMessage.includes('timeout')) {
        setVehicleLookupError('Request timed out. Please check your internet connection and try again.');
      } else if (errorMessage.includes('Failed to fetch') || err.name === 'TypeError' || errorMessage.includes('Network')) {
        setVehicleLookupError('Network error. Please check your internet connection and try again.');
      } else {
        setVehicleLookupError(errorMessage || 'Failed to lookup vehicle. Please enter details manually.');
      }
      setVehicleData(null);
    } finally {
      setLookingUpVehicle(false);
    }
  };


  const populateVehicleData = (data: any) => {
    // Store DVLA data for display and saving
    setDvlaData(data);

    // Auto-populate form fields based on DVLA data
    const updates: any = {};

    // Update title if empty or generic
    if (!formData.title.trim() && data.make && data.model) {
      updates.title = `${data.make} ${data.model}`;
    } else if (data.make && data.model && !formData.title.includes(data.make)) {
      // Append make/model if not already in title
      updates.title = `${formData.title} (${data.make} ${data.model})`;
    }

    // Update description with vehicle details (optional - user can edit)
    let descriptionParts = [];
    if (data.make) descriptionParts.push(`Make: ${data.make}`);
    if (data.model) descriptionParts.push(`Model: ${data.model}`);
    if (data.colour) descriptionParts.push(`Color: ${data.colour}`);
    if (data.fuelType) descriptionParts.push(`Fuel Type: ${data.fuelType}`);
    if (data.yearOfManufacture) descriptionParts.push(`Year: ${data.yearOfManufacture}`);
    if (data.engineCapacity) descriptionParts.push(`Engine: ${data.engineCapacity}cc`);
    if (data.co2Emissions) descriptionParts.push(`CO2: ${data.co2Emissions} g/km`);

    if (descriptionParts.length > 0 && !formData.description.trim()) {
      const vehicleDetails = descriptionParts.join(', ');
      updates.description = `Vehicle Details: ${vehicleDetails}`;
    }

    // Add tags based on vehicle data
    const newTags = [];
    if (data.make) newTags.push(data.make.toLowerCase());
    if (data.model) newTags.push(data.model.toLowerCase());
    if (data.fuelType) newTags.push(data.fuelType.toLowerCase().replace(/\s+/g, '-'));
    if (data.vehicleType) newTags.push(data.vehicleType.toLowerCase());
    if (data.yearOfManufacture) newTags.push(data.yearOfManufacture.toString());

    if (newTags.length > 0) {
      const uniqueTags = newTags.filter(tag => !formData.tags.includes(tag));
      if (uniqueTags.length > 0) {
        updates.tags = [...formData.tags, ...uniqueTags];
      }
    }

    // Update category if it's a vehicle
    if (data.vehicleType && formData.category !== 'Vehicles') {
      updates.category = 'Vehicles';
    }

    setFormData(prev => ({ ...prev, ...updates }));
  };

  const handleAIEnrich = async () => {
    if (!formData.title.trim()) {
      setError('Please enter a title first');
      return;
    }

    try {
      setAiEnriching(true);
      setError('');

      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/enrich-listing-with-ai`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            itemName: formData.title,
            category: formData.category,
            currentDescription: formData.description,
            location: formData.location,
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to enrich listing with AI');
      }

      const data = await response.json();

      // Update form with AI suggestions
      setFormData(prev => {
        const updatedData: any = { ...prev };

        // Add tags
        if (data.tags && data.tags.length > 0) {
          const newTags = data.tags.filter((tag: string) =>
            !prev.tags.includes(tag.toLowerCase())
          );
          updatedData.tags = [...prev.tags, ...newTags.map((t: string) => t.toLowerCase())];
        }

        // Update category if suggested
        if (data.suggestedCategory && !prev.category) {
          updatedData.category = data.suggestedCategory;
        }

        // Update description if empty or use AI-generated one
        if (!prev.description && data.description) {
          updatedData.description = data.description;
        }

        // Suggest pricing if not set
        if (!prev.dailyRate && data.suggestedPricing) {
          const avgPrice = (data.suggestedPricing.min + data.suggestedPricing.max) / 2;
          updatedData.dailyRate = Math.round(avgPrice).toString();

          // Show pricing reasoning to user
          if (data.suggestedPricing.reasoning) {
            setError(`AI Pricing Suggestion: ${data.suggestedPricing.reasoning}`);
            setTimeout(() => setError(''), 5000);
          }
        }

        return updatedData;
      });

    } catch (err: any) {
      console.error('AI enrichment error:', err);
      setError('Failed to enhance with AI. You can still add information manually.');
    } finally {
      setAiEnriching(false);
    }
  };

  // Read-only validation check (doesn't set state - safe to use in render)
  const isValidStep = (step: number): boolean => {
    // Step 8 (commission) is always the final step, regardless of category
    const maxStep = 8;
    if (step >= maxStep) return false;
    
    switch (step) {
      case 1:
        return !!(formData.title.trim() && formData.category);
      case 2:
        return true; // DVLA is optional
      case 3:
        return !!(formData.description.trim() && formData.tags.length > 0);
      case 4:
        return !!(formData.dailyRate && parseFloat(formData.dailyRate) > 0);
      case 5:
        return !!(locationCoords && formData.location.trim() && (!formData.pickupAvailable || formData.pickupAddress.trim()));
      case 6:
        return !!(uploadedImages.length > 0 || formData.imageUrls.some(url => url.trim() !== ''));
      case 7:
        // Step 7 is optional - only validate if user has selected certification type but hasn't selected a certification
        // Step 7 should always be enabled unless certification is specifically required
        const needsCert = formData.requiresSpecialCircumstances === true && 
                         formData.specialCircumstancesType === 'certification';
        if (needsCert && !selectedCertificationId) {
          // Certification is required but not selected
          return false;
        }
        // All other cases: step 7 is optional, always allow proceeding
        return true;
      case 8:
        return !!commissionAccepted;
      default:
        return false;
    }
  };

  // Step validation function that sets errors (only call on user actions, NOT during render)
  const canProceedToStep = (step: number): boolean => {
    // Step 8 (commission) is always the final step, regardless of category
    const maxStep = 8;
    if (step >= maxStep) return false;
    
    // Use read-only validation first
    if (!isValidStep(step)) {
      // Only set errors if validation fails
      switch (step) {
        case 1:
          if (!formData.title.trim()) {
            setValidationErrors(prev => ({ ...prev, [step]: 'Title is required' }));
          } else if (!formData.category) {
            setValidationErrors(prev => ({ ...prev, [step]: 'Category is required' }));
          }
          return false;
        case 3:
          if (!formData.description.trim()) {
            setValidationErrors(prev => ({ ...prev, [step]: 'Description is required' }));
          } else if (formData.tags.length === 0) {
            setValidationErrors(prev => ({ ...prev, [step]: 'At least one tag is required' }));
          }
          return false;
        case 4:
          setValidationErrors(prev => ({ ...prev, [step]: 'Daily rate must be greater than 0' }));
          return false;
        case 5:
          if (!locationCoords || !formData.location.trim()) {
            setValidationErrors(prev => ({ ...prev, [step]: 'Please select a valid location from the dropdown' }));
          } else if (formData.pickupAvailable && !formData.pickupAddress.trim()) {
            setValidationErrors(prev => ({ ...prev, [step]: 'Pickup address is required when pickup is enabled' }));
          }
          return false;
        case 6:
          setValidationErrors(prev => ({ ...prev, [step]: 'At least one image is required' }));
          return false;
        case 7:
          if (formData.requiresSpecialCircumstances && formData.specialCircumstancesType === 'certification' && !selectedCertificationId) {
            setValidationErrors(prev => ({ ...prev, [step]: 'Please select a certification' }));
          }
          return false;
        case 8:
          setValidationErrors(prev => ({ ...prev, [step]: 'You must accept the commission terms to continue' }));
          return false;
        default:
          return false;
      }
    }
    
    // Clear errors if validation passes
    setValidationErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[step];
      return newErrors;
    });
    return true;
  };

  const goToNextStep = () => {
    // Step 8 (commission) is always the final step, regardless of category
    const maxStep = 8;
    if (currentStep < maxStep && canProceedToStep(currentStep)) {
      let nextStep = currentStep + 1;
      // Skip step 2 (DVLA check) if category is not 'Vehicles'
      if (nextStep === 2 && formData.category !== 'Vehicles') {
        nextStep = 3;
      }
      setCurrentStep(nextStep);
    }
  };

  const goToPreviousStep = () => {
    if (currentStep > 1) {
      let prevStep = currentStep - 1;
      // Skip step 2 (DVLA check) if category is not 'Vehicles'
      if (prevStep === 2 && formData.category !== 'Vehicles') {
        prevStep = 1;
      }
      // Clear validation errors when going back
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[currentStep];
        return newErrors;
      });
      setCurrentStep(prevStep);
    }
  };

  // Render step-by-step wizard for mobile
  if (isMobile && inModal && !editingId) {
    return (
      <div className="w-full h-full flex flex-col">
        {/* Header */}
        <div className="flex-shrink-0 border-b border-slate-200 pb-4 mb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {formData.title.trim() ? `New Listing: ${formData.title}` : 'New Listing'}
          </h2>
          <div className="flex items-center gap-2 mt-2">
            {(() => {
              // Step 8 (commission) is always the final step, regardless of category
              const totalSteps = 8;
              const steps = formData.category === 'Vehicles' ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 3, 4, 5, 6, 7, 8];
              return steps.map((step) => {
                // For non-vehicles, map step numbers: 1->1, 3->2, 4->3, etc.
                const displayStep = formData.category === 'Vehicles' ? step : (step === 1 ? 1 : step - 1);
                const isCompleted = formData.category === 'Vehicles' 
                  ? step <= currentStep 
                  : (step === 1 ? currentStep >= 1 : step - 1 <= (currentStep > 2 ? currentStep - 1 : currentStep));
                return (
                  <div
                    key={step}
                    className={`flex-1 h-1.5 rounded-full ${
                      isCompleted ? 'bg-teal-600' : 'bg-slate-200'
                    }`}
                  />
                );
              });
            })()}
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Step {(() => {
              if (formData.category === 'Vehicles') return currentStep;
              return currentStep > 2 ? currentStep - 1 : currentStep;
            })()} of 8
          </p>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto pb-4">
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={formData.category}
                  onChange={(e) => {
                    setFormData({ ...formData, category: e.target.value });
                    setValidationErrors(prev => {
                      const newErrors = { ...prev };
                      delete newErrors[1];
                      return newErrors;
                    });
                  }}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Title <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => {
                      setFormData({ ...formData, title: e.target.value });
                      setValidationErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors[1];
                        return newErrors;
                      });
                    }}
                    className="flex-1 px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                    placeholder="e.g., Valtra T180"
                  />
                  <button
                    type="button"
                    onClick={handleAIEnrich}
                    disabled={aiEnriching || !formData.title.trim() || isVendorAccount}
                    className={`px-4 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 ${
                      isVendorAccount
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white hover:from-blue-600 hover:to-cyan-600 disabled:opacity-50'
                    }`}
                  >
                    {aiEnriching ? (
                      <>
                        <BrandedLoader show={true} message="Enhancing..." />
                        <span>Enhancing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>AI Enhance</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              {validationErrors[1] && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {validationErrors[1]}
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Registration Plate / Serial Number
                </label>
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={formData.registrationNumber}
                    onChange={(e) => {
                      setFormData({ ...formData, registrationNumber: e.target.value });
                      setVehicleLookupError('');
                      setVehicleData(null);
                      setDvlaData(null);
                    }}
                    className="flex-1 px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 text-slate-900 uppercase"
                    placeholder="e.g., AB12 CDE"
                    maxLength={8}
                  />
                  <button
                    type="button"
                    onClick={handleVehicleLookup}
                    disabled={lookingUpVehicle || !formData.registrationNumber.trim() || isVendorAccount}
                    className={`px-4 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 ${
                      isVendorAccount
                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white hover:from-teal-700 hover:to-cyan-700 disabled:opacity-50'
                    }`}
                  >
                    {lookingUpVehicle ? (
                      <>
                        <BrandedLoader show={true} message="Looking up..." />
                        <span>Looking up...</span>
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" />
                        <span>DVLA Autofill</span>
                      </>
                    )}
                  </button>
                </div>
                {vehicleData && (
                  <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div className="flex items-start gap-2">
                      <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-green-900 mb-1">Vehicle Found!</p>
                        <p className="text-xs text-green-700">Vehicle details have been autofilled.</p>
                      </div>
                    </div>
                  </div>
                )}
                {vehicleLookupError && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-red-900">Lookup Failed</p>
                        <p className="text-xs text-red-800 mt-1">{vehicleLookupError}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              {dvlaData && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <h3 className="text-base font-semibold text-slate-900 mb-3">Vehicle Details (DVLA)</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {dvlaData.make && (
                      <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase mb-1">Make</label>
                        <input type="text" value={dvlaData.make} readOnly className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 text-sm" />
                      </div>
                    )}
                    {dvlaData.model && (
                      <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase mb-1">Model</label>
                        <input type="text" value={dvlaData.model} readOnly className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 text-sm" />
                      </div>
                    )}
                    {dvlaData.colour && (
                      <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase mb-1">Color</label>
                        <input type="text" value={dvlaData.colour} readOnly className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 text-sm" />
                      </div>
                    )}
                    {dvlaData.fuelType && (
                      <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase mb-1">Fuel Type</label>
                        <input type="text" value={dvlaData.fuelType} readOnly className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 text-sm" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={6}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                  placeholder="Describe your equipment, its condition, specifications, etc."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Search Tags <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-col gap-2 mb-3">
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                    className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 text-slate-900"
                    placeholder="e.g., 180hp, tractor, agriculture"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 flex items-center justify-center gap-2"
                  >
                    <Tag className="w-4 h-4" />
                    <span>Add Tag</span>
                  </button>
                </div>
                {formData.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          className="ml-2 hover:text-blue-900"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {validationErrors[3] && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {validationErrors[3]}
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Daily Rate (£) <span className="text-red-500">*</span>
                  {isVatRegistered && (
                    <span className="text-xs text-slate-500 font-normal ml-2">(not incl. VAT)</span>
                  )}
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={formData.dailyRate}
                  onChange={(e) => setFormData({ ...formData, dailyRate: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                  placeholder={isVatRegistered ? "Enter price excl. VAT" : "50.00"}
                />
              </div>
              {similarListings.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm font-semibold text-blue-900 mb-2">
                    Similar listings in your area are advertised around:
                  </p>
                  <div className="space-y-1">
                    {similarListings.map((listing, idx) => (
                      <div key={listing.id} className="flex justify-between text-sm">
                        <span className="text-blue-700">{listing.title}</span>
                        <span className="font-semibold text-blue-900">£{Number(listing.daily_rate).toFixed(0)}/day</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {loadingSimilarListings && (
                <div className="text-sm text-slate-500">Loading similar listings...</div>
              )}
              {validationErrors[4] && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {validationErrors[4]}
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 5 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Location <span className="text-red-500">*</span>
                </label>
                {profile && (profile.address_line1 || profile.address) && (
                  <button
                    type="button"
                    onClick={async () => {
                      const businessAddress = profile.address || `${profile.address_line1 || ''} ${profile.address_line2 || ''}`.trim();
                      if (businessAddress) {
                        const coords = await geocodeAddress(businessAddress);
                        if (coords) {
                          handleLocationChange(businessAddress, coords.lat, coords.lng);
                          setLocationIsValid(true);
                        }
                      }
                    }}
                    className="mb-2 px-4 py-2 text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 flex items-center gap-2"
                  >
                    <MapPin className="w-4 h-4" />
                    Use Business Location
                  </button>
                )}
                <LocationAutocomplete
                  value={formData.location}
                  onChange={(address, lat, lng, city) => {
                    handleLocationChange(address, lat, lng, city);
                    setLocationIsValid(!!lat && !!lng);
                  }}
                  isValid={locationIsValid}
                  required={true}
                  placeholder="e.g., London, Manchester, Birmingham"
                  className="w-full pl-10 px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                />
                {!locationIsValid && formData.location && (
                  <p className="text-xs text-red-500 mt-1">Please select a location from the dropdown suggestions</p>
                )}
              </div>
              <div className="bg-slate-50 p-4 rounded-lg">
                <div className="flex items-start space-x-3">
                  <input
                    type="checkbox"
                    id="pickupAvailable"
                    checked={formData.pickupAvailable}
                    onChange={(e) => setFormData({ ...formData, pickupAvailable: e.target.checked })}
                    className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                  />
                  <div className="flex-1">
                    <label htmlFor="pickupAvailable" className="block text-sm font-medium text-slate-900 cursor-pointer">
                      Pickup Available
                    </label>
                    <p className="text-sm text-slate-600 mt-1">
                      Allow clients to pick up the equipment from your location
                    </p>
                  </div>
                </div>
                {formData.pickupAvailable && (
                  <div className="mt-3 ml-8">
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Pickup Address <span className="text-red-500">*</span>
                    </label>
                    <div className="text-sm text-slate-600 mb-2 p-2 bg-slate-50 rounded border border-slate-200">
                      {formData.fullAddress || formData.location || 'No address selected'}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Full address will only be shown to clients after booking confirmation. Only town name will be displayed in listing.
                    </p>
                  </div>
                )}
              </div>
              {validationErrors[5] && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {validationErrors[5]}
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 6 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Images <span className="text-red-500">*</span>
                </label>
                {uploadedImages.length + formData.imageUrls.filter(u => u).length < 5 && (
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer hover:bg-slate-50">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-10 h-10 text-slate-400 mb-2" />
                      <p className="text-sm text-slate-600 font-medium">Click to upload photos</p>
                      <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WebP, or GIF (max 5MB)</p>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                      multiple
                      onChange={handleImageUpload}
                    />
                  </label>
                )}
                {uploadedImages.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    {uploadedImages.map((file, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={URL.createObjectURL(file)}
                          alt={`Upload ${index + 1}`}
                          className="w-full h-32 object-cover rounded-lg border border-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeUploadedImage(index)}
                          className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {validationErrors[6] && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {validationErrors[6]}
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 7 && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-lg space-y-4">
                <div className="flex items-start space-x-3">
                  <input
                    type="checkbox"
                    id="sameDayBooking"
                    checked={formData.allowSameDayBooking}
                    onChange={(e) => setFormData({ ...formData, allowSameDayBooking: e.target.checked, minimumLeadTimeDays: e.target.checked ? 0 : 1 })}
                    className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                  />
                  <div className="flex-1">
                    <label htmlFor="sameDayBooking" className="block text-sm font-medium text-slate-900 cursor-pointer">
                      Allow Same-Day Bookings
                    </label>
                    <p className="text-sm text-slate-600 mt-1">
                      If enabled, clients can book this item on the same day before 10 AM.
                    </p>
                  </div>
                </div>
                {!formData.allowSameDayBooking && (
                  <div className="ml-8">
                    <label className="block text-sm font-medium text-slate-900 mb-2">
                      Minimum Lead Time
                    </label>
                    <select
                      value={formData.minimumLeadTimeDays}
                      onChange={(e) => setFormData({ ...formData, minimumLeadTimeDays: parseInt(e.target.value) })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900"
                    >
                      {leadTimeOptions.map(option => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="bg-slate-50 p-4 rounded-lg space-y-4">
                <div className="flex items-start space-x-3">
                  <input
                    type="checkbox"
                    id="specialCircumstances"
                    checked={formData.requiresSpecialCircumstances}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      requiresSpecialCircumstances: e.target.checked,
                      specialCircumstancesType: e.target.checked ? formData.specialCircumstancesType : '' // Clear type when unchecked
                    })}
                    className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                  />
                  <div className="flex-1">
                    <label htmlFor="specialCircumstances" className="block text-sm font-medium text-slate-900 cursor-pointer">
                      Special Circumstances Required
                    </label>
                    <p className="text-sm text-slate-600 mt-1">
                      Choose this if the item must have an operator/driver/certification
                    </p>
                  </div>
                </div>
                {formData.requiresSpecialCircumstances && (
                  <div className="ml-8 space-y-3">
                    <div className="flex items-center space-x-3">
                      <input
                        type="radio"
                        id="driver"
                        name="specialCircumstances"
                        value="driver"
                        checked={formData.specialCircumstancesType === 'driver'}
                        onChange={(e) => setFormData({ ...formData, specialCircumstancesType: e.target.value as 'driver' })}
                        className="w-4 h-4 text-slate-900 border-slate-300 focus:ring-2 focus:ring-slate-900"
                      />
                      <label htmlFor="driver" className="text-sm font-medium text-slate-900 cursor-pointer">Driver Required</label>
                    </div>
                    <div className="flex items-center space-x-3">
                      <input
                        type="radio"
                        id="operator"
                        name="specialCircumstances"
                        value="operator"
                        checked={formData.specialCircumstancesType === 'operator'}
                        onChange={(e) => setFormData({ ...formData, specialCircumstancesType: e.target.value as 'operator' })}
                        className="w-4 h-4 text-slate-900 border-slate-300 focus:ring-2 focus:ring-slate-900"
                      />
                      <label htmlFor="operator" className="text-sm font-medium text-slate-900 cursor-pointer">Operator Required</label>
                    </div>
                    <div className="flex items-center space-x-3">
                      <input
                        type="radio"
                        id="certification"
                        name="specialCircumstances"
                        value="certification"
                        checked={formData.specialCircumstancesType === 'certification'}
                        onChange={(e) => setFormData({ ...formData, specialCircumstancesType: e.target.value as 'certification' })}
                        className="w-4 h-4 text-slate-900 border-slate-300 focus:ring-2 focus:ring-slate-900"
                      />
                      <label htmlFor="certification" className="text-sm font-medium text-slate-900 cursor-pointer">Client Certification Required</label>
                    </div>
                    {formData.specialCircumstancesType === 'certification' && (
                      <div className="mt-3">
                        <input
                          type="text"
                          value={certificationSearch}
                          onChange={(e) => {
                            setCertificationSearch(e.target.value);
                            if (!e.target.value.trim()) {
                              setSelectedCertificationId(null);
                            }
                          }}
                          placeholder="Search for certification..."
                          className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 text-slate-900"
                        />
                        {showCertificationSuggestions && filteredCertifications.length > 0 && (
                          <div className="mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                            {filteredCertifications.map((cert) => (
                              <button
                                key={cert.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCertificationId(cert.id);
                                  setCertificationSearch(cert.name);
                                  setShowCertificationSuggestions(false);
                                }}
                                className="w-full text-left px-4 py-3 hover:bg-slate-50 border-b border-slate-100 last:border-b-0"
                              >
                                <div className="font-medium text-slate-900">{cert.name}</div>
                                {cert.description && (
                                  <div className="text-xs text-slate-600 mt-1">{cert.description}</div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                        {formData.specialCircumstancesType === 'certification' && !selectedCertificationId && (
                          <p className="text-xs text-red-500 mt-1">Please select a certification</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {validationErrors[7] && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-800">{validationErrors[7]}</p>
                </div>
              )}
            </div>
          )}

          {currentStep === 8 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">Commission & Terms</h3>
                {formData.dailyRate && parseFloat(formData.dailyRate) > 0 ? (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 space-y-4">
                    <p className="text-sm text-slate-700">
                      This listing will be subject to{' '}
                      <span className="font-semibold text-slate-900">
                        {(() => {
                          const pct = (commissionRate * 100);
                          const formatted = pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2);
                          return formatted.replace(/\.?0+$/, '');
                        })()}%
                      </span>{' '}
                      commission. Please review the breakdown below:
                    </p>
                    <div className="space-y-3 text-sm bg-white rounded-lg p-4 border border-blue-300">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">Your Charge (Per Day):</span>
                        <span className="font-semibold text-slate-900">
                          £{parseFloat(formData.dailyRate).toFixed(2)}
                          {isVatRegistered && <span className="text-xs text-slate-500 font-normal ml-1">(Excl. VAT)</span>}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">Platform Commission:</span>
                        <span className="font-semibold text-red-600">
                          £{(parseFloat(formData.dailyRate) * commissionRate).toFixed(2)}
                        </span>
                      </div>
                      <div className="border-t border-blue-300 pt-3 flex justify-between items-center">
                        <span className="text-slate-900 font-semibold">Total Payable to You:</span>
                        <span className="font-bold text-green-600 text-lg">
                          £{(parseFloat(formData.dailyRate) * (1 - commissionRate)).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="bg-white border border-blue-300 rounded-lg p-4">
                      <label 
                        htmlFor="commission-acceptance-mobile"
                        className="flex items-start gap-3 cursor-pointer"
                      >
                        <input
                          id="commission-acceptance-mobile"
                          type="checkbox"
                          checked={commissionAccepted}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            console.log('[Step 8 Mobile] Commission checkbox changed:', checked, {
                              previous: commissionAccepted,
                              new: checked,
                              refValue: commissionAcceptedRef.current,
                              'Will update state to': checked
                            });
                            // Update ref first
                            commissionAcceptedRef.current = checked;
                            // Then update state
                            setCommissionAccepted(checked);
                            // Clear validation errors for step 8
                            setValidationErrors(prev => {
                              const newErrors = { ...prev };
                              delete newErrors[8];
                              return newErrors;
                            });
                          }}
                          className="mt-1 w-6 h-6 min-w-[24px] min-h-[24px] text-slate-900 border-2 border-slate-300 rounded focus:ring-2 focus:ring-blue-500 cursor-pointer flex-shrink-0"
                          style={{ 
                            WebkitTapHighlightColor: 'transparent',
                            touchAction: 'manipulation',
                            pointerEvents: 'auto'
                          }}
                        />
                        <span className="text-sm text-slate-700 flex-1">
                          I confirm that I understand and accept the{' '}
                          <span className="font-semibold text-slate-900">
                            {(() => {
                              const pct = (commissionRate * 100);
                              const formatted = pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2);
                              return formatted.replace(/\.?0+$/, '');
                            })()}%
                          </span>{' '}
                          commission rate for this listing. I understand that this commission will be deducted from each booking payment.
                        </span>
                      </label>
                    </div>
                    {validationErrors[8] && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-sm text-red-800 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          {validationErrors[8]}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-sm text-yellow-800">
                      Please go back and set a daily rate to see commission details.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Validation Error Display */}
        {validationErrors[currentStep] && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <p className="text-sm text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {validationErrors[currentStep]}
            </p>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex-shrink-0 border-t border-slate-200 pt-4 mt-4 flex gap-3">
          {currentStep > 1 && (
            <button
              type="button"
              onClick={() => {
                setValidationErrors(prev => {
                  const newErrors = { ...prev };
                  delete newErrors[currentStep];
                  return newErrors;
                });
                goToPreviousStep();
              }}
              className="px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 flex items-center justify-center gap-2"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Previous</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveAndClose}
            disabled={loading}
            className="flex-1 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            {loading ? 'Saving...' : 'Save and Close'}
          </button>
          {(() => {
            // Step 8 (commission) is always the final step, regardless of category
            const maxStep = 8;
            if (currentStep < maxStep) {
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (!canProceedToStep(currentStep)) {
                      // Error already set in canProceedToStep
                      return;
                    }
                    goToNextStep();
                  }}
                  disabled={currentStep === 7 
                    ? (formData.requiresSpecialCircumstances && formData.specialCircumstancesType === 'certification' && !selectedCertificationId)
                    : !isValidStep(currentStep)}
                  className="flex-1 px-4 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <span>Next</span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              );
            } else {
              return (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    // Prevent multiple submissions
                    if (loading || uploadingImages) {
                      return;
                    }
                    
                    // For step 8, check ref value directly to avoid React state timing issues
                    const commissionCheck = currentStep === 8 
                      ? commissionAcceptedRef.current 
                      : commissionAccepted;
                    
                    // Validate step (for step 8, skip canProceedToStep and check commission directly)
                    if (currentStep === 8) {
                      if (!commissionCheck) {
                        console.log('[Step 8 Mobile] Blocked: commission not accepted', { commissionCheck });
                        setValidationErrors(prev => ({ ...prev, [currentStep]: 'You must accept the commission terms to create the listing' }));
                        return;
                      }
                      console.log('[Step 8 Mobile] Commission check passed, proceeding to submit');
                    } else {
                      if (!canProceedToStep(currentStep)) {
                        console.log('[Step 8 Mobile] Blocked: canProceedToStep returned false');
                        return;
                      }
                    }
                    
                    console.log('[Step 8 Mobile] Calling handleSubmit...');
                    
                    // Call handleSubmit - wrap to catch React errors
                    // Use setTimeout to ensure it runs outside React's render cycle
                    setTimeout(() => {
                      console.log('[Step 8 Mobile] Inside setTimeout, calling handleSubmit');
                      handleSubmit().catch((error: any) => {
                        console.error('Submit error:', error);
                        
                        // Check if it's a React error (301)
                        const errorStr = String(error?.message || error || '').toLowerCase();
                        const isReactError = errorStr.includes('301') || 
                                            errorStr.includes('cannot update') ||
                                            errorStr.includes('state transition') ||
                                            errorStr.includes('minified react error') ||
                                            errorStr.includes('rendering');
                        
                        if (isReactError) {
                          // For React errors, navigate away immediately using window.location
                          console.warn('React error 301 detected, navigating away...');
                          window.location.replace('/listings');
                          return;
                        }
                        
                        // For other errors, reset loading state if still mounted
                        if (isMountedRef.current) {
                          setLoading(false);
                          setUploadingImages(false);
                        }
                      });
                    }, 0);
                  }}
                  disabled={(() => {
                    // For step 8, use ref value directly to avoid React state timing issues
                    const commissionCheck = currentStep === 8 
                      ? commissionAcceptedRef.current 
                      : commissionAccepted;
                    const isValid = currentStep === 8 
                      ? commissionCheck 
                      : isValidStep(currentStep);
                    const isDisabled = loading || uploadingImages || !isValid || !commissionCheck;
                    if (currentStep === 8) {
                      console.log('[Step 8 Mobile] Create Listing button disabled check:', {
                        loading,
                        uploadingImages,
                        isValid,
                        commissionAccepted,
                        refValue: commissionAcceptedRef.current,
                        commissionCheck,
                        isDisabled,
                        'Button will be': isDisabled ? 'DISABLED' : 'ENABLED'
                      });
                    }
                    return isDisabled;
                  })()}
                  className="flex-1 px-4 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <BrandedLoader show={true} message="Creating..." />
                      <span>Creating...</span>
                    </>
                  ) : (
                    'Create Listing'
                  )}
                </button>
              );
            }
          })()}
        </div>
      </div>
    );
  }

  // Desktop version (existing form)
  return (
    <div className={inModal ? "w-full" : "min-h-screen bg-slate-50"}>
      <div className={inModal ? "w-full" : "max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8"}>
        {!inModal && (
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">{editingId ? 'Edit Listing' : 'Create New Listing'}</h1>
          <p className="text-slate-600 mt-1">{editingId ? 'Update your equipment details' : 'List your equipment for hire'}</p>
        </div>
        )}
        {inModal && (
          <div className="mb-4">
            <h1 className="text-2xl font-bold text-slate-900">{editingId ? 'Edit Listing' : 'Create New Listing'}</h1>
            <p className="text-slate-600 mt-1 text-sm">{editingId ? 'Update your equipment details' : 'List your equipment for hire'}</p>
          </div>
        )}

        {error && (
          <div className={`${inModal ? 'mb-4' : 'mb-6'} p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm`}>
            {error}
          </div>
        )}

        {loadingData && (
          <>
            <BrandedLoader show={true} message="Loading listing data..." />
            <div className={`${inModal ? 'mb-4' : 'mb-6'}`} />
          </>
        )}

        <form onSubmit={handleSubmit} className={`${inModal ? 'bg-transparent' : 'bg-white rounded-xl shadow-sm border border-slate-200'} ${inModal ? 'p-0' : 'p-6'} space-y-6`}>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Title <span className="text-red-500">*</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2 sm:space-x-2">
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="flex-1 px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900 text-base"
                placeholder="e.g., Valtra T180"
              />
              <div className="relative group">
                <button
                  type="button"
                  onClick={handleAIEnrich}
                  disabled={aiEnriching || !formData.title.trim() || isVendorAccount}
                  className={`w-full sm:w-auto px-4 py-3 rounded-lg font-semibold transition-all flex items-center justify-center space-x-2 whitespace-nowrap ${
                    isVendorAccount
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white hover:from-blue-600 hover:to-cyan-600 disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                {aiEnriching ? (
                  <>
                    <BrandedLoader show={true} message="Enhancing with AI..." />
                    <span className="hidden sm:inline">Enhancing...</span>
                    <span className="sm:hidden">Enhancing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span className="hidden sm:inline">AI Enhance</span>
                    <span className="sm:hidden">AI</span>
                  </>
                )}
                </button>
                {isVendorAccount && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-[9999] shadow-lg">
                    This is a corporate account feature. Please upgrade to use.
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Click "AI Enhance" to automatically add relevant tags and specifications based on the item name
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Registration Plate / Serial Number
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={formData.registrationNumber}
                onChange={(e) => {
                  setFormData({ ...formData, registrationNumber: e.target.value });
                  setVehicleLookupError('');
                  setVehicleData(null);
                  setDvlaData(null);
                }}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && formData.registrationNumber.trim()) {
                    e.preventDefault();
                    handleVehicleLookup();
                  }
                }}
                className="flex-1 px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-slate-900 uppercase text-base"
                placeholder="e.g., AB12 CDE"
                maxLength={8}
              />
              <div className="relative group">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isVendorAccount) {
                      setShowUpgradeModal(true);
                      return;
                    }
                    handleVehicleLookup();
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  disabled={lookingUpVehicle || !formData.registrationNumber.trim() || isVendorAccount}
                  className={`w-full sm:w-auto px-6 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation ${
                    isVendorAccount
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white hover:from-teal-700 hover:to-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                {lookingUpVehicle ? (
                  <>
                    <BrandedLoader show={true} message="Looking up vehicle..." />
                    <span className="hidden sm:inline">Looking up...</span>
                    <span className="sm:hidden">Looking up...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span className="hidden sm:inline">DVLA Autofill</span>
                    <span className="sm:hidden">Autofill</span>
                  </>
                )}
                </button>
                {isVendorAccount && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-[9999] shadow-lg">
                    This is a corporate account feature. Please upgrade to use.
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Autofill vehicle details
            </p>
            
            {vehicleData && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-green-900 mb-1">Vehicle Found!</p>
                    <p className="text-xs text-green-700">Vehicle details have been autofilled below.</p>
          </div>
                </div>
              </div>
            )}

            {vehicleLookupError && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-red-900">Lookup Failed</p>
                    <p className="text-xs text-red-800 mt-1">{vehicleLookupError}</p>
                  </div>
                </div>
              </div>
            )}

            <p className="text-xs text-slate-500 mt-2">
              Optional - Enter UK registration number and click "DVLA Autofill" to auto-fill vehicle details. For your internal tracking only.
            </p>
          </div>

          {/* DVLA Vehicle Details (Read-only, shown after lookup) */}
          {dvlaData && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Vehicle Details (DVLA)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {dvlaData.make && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Make</label>
                    <input
                      type="text"
                      value={dvlaData.make}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.model && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Model</label>
                    <input
                      type="text"
                      value={dvlaData.model}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.colour && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Color</label>
                    <input
                      type="text"
                      value={dvlaData.colour}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.fuelType && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Fuel Type</label>
                    <input
                      type="text"
                      value={dvlaData.fuelType}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.yearOfManufacture && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Year of Manufacture</label>
                    <input
                      type="text"
                      value={dvlaData.yearOfManufacture}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.engineCapacity && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Engine Capacity</label>
                    <input
                      type="text"
                      value={`${dvlaData.engineCapacity}cc`}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.co2Emissions && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">CO2 Emissions</label>
                    <input
                      type="text"
                      value={`${dvlaData.co2Emissions} g/km`}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
                {dvlaData.vehicleType && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Vehicle Type</label>
                    <input
                      type="text"
                      value={dvlaData.vehicleType}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 cursor-not-allowed"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={4}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
              placeholder="Describe your equipment, its condition, specifications, etc."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Search Tags
            </label>
            <p className="text-sm text-slate-500 mb-3">
              Add tags to help customers find your listing. Include specifications, type, brand, model, etc.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 sm:space-x-2 mb-3">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900 text-base"
                placeholder="e.g., 180hp, tractor, agriculture"
              />
              <button
                type="button"
                onClick={addTag}
                className="w-full sm:w-auto px-4 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors flex items-center justify-center space-x-2"
              >
                <Tag className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
            {formData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {formData.tags.map((tag, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="ml-2 hover:text-blue-900"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Category <span className="text-red-500">*</span>
                {assigningCategory && (
                  <span className="ml-2 text-xs text-blue-600 flex items-center gap-1 inline-flex">
                    <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    AI assigning...
                  </span>
                )}
              </label>
              <select
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                disabled={categories.length === 0}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900 disabled:bg-slate-100 disabled:cursor-not-allowed"
              >
                {categories.length === 0 ? (
                  <option>Loading categories...</option>
                ) : (
                  categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Daily Rate (£) <span className="text-red-500">*</span>
                {isVatRegistered && (
                  <span className="text-xs text-slate-500 font-normal ml-2">(not incl. VAT)</span>
                )}
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.dailyRate}
                onChange={(e) => setFormData({ ...formData, dailyRate: e.target.value })}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                placeholder={isVatRegistered ? "Enter price excl. VAT" : "50.00"}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Location <span className="text-red-500">*</span>
            </label>
            {profile && (profile.address_line1 || profile.address || profile.business_address) && (
              <label className="flex items-center gap-2 mb-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useBusinessAddress}
                  onChange={async (e) => {
                    const checked = e.target.checked;
                    setUseBusinessAddress(checked);
                    
                    if (checked) {
                      // Use business address from profile
                      const businessAddress = profile.business_address || profile.address || `${profile.address_line1 || ''} ${profile.address_line2 || ''}`.trim();
                      if (businessAddress) {
                        // Extract city/town from business address
                        const addressParts = businessAddress.split(',').map(part => part.trim());
                        let cityName = '';
                        
                        // Try to find city - usually second-to-last or last part
                        if (addressParts.length >= 2) {
                          const lastPart = addressParts[addressParts.length - 1].toUpperCase();
                          const isCountryCode = lastPart.length <= 3 || 
                            ['UK', 'USA', 'US', 'GB', 'GBR'].includes(lastPart);
                          
                          if (isCountryCode && addressParts.length >= 3) {
                            cityName = addressParts[addressParts.length - 2];
                          } else {
                            cityName = addressParts.length >= 3 
                              ? addressParts[addressParts.length - 2] 
                              : addressParts[addressParts.length - 1];
                          }
                        } else {
                          cityName = addressParts[0];
                        }
                        
                        // Geocode the business address to get coordinates
                        const coords = await geocodeAddress(businessAddress);
                        if (coords) {
                          setFormData((prev) => ({
                            ...prev,
                            location: cityName,
                            fullAddress: businessAddress,
                            pickupAddress: prev.pickupAvailable ? businessAddress : prev.pickupAddress
                          }));
                          setLocationCoords(coords);
                          setLocationIsValid(true);
                        } else {
                          // Still set the address even if geocoding fails
                          setFormData((prev) => ({
                            ...prev,
                            location: cityName,
                            fullAddress: businessAddress,
                            pickupAddress: prev.pickupAvailable ? businessAddress : prev.pickupAddress
                          }));
                          setLocationIsValid(false);
                        }
                        
                        // If pickup is enabled, also populate pickup address
                        if (formData.pickupAvailable) {
                          setFormData((prev) => ({
                            ...prev,
                            pickupAddress: businessAddress
                          }));
                        }
                      }
                    } else {
                      // Clear location when unchecked
                      setFormData((prev) => ({
                        ...prev,
                        location: '',
                        fullAddress: ''
                      }));
                      setLocationCoords(null);
                      setLocationIsValid(false);
                    }
                  }}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Use Business Address
                </span>
              </label>
            )}
            {!useBusinessAddress && (
              <LocationAutocomplete
                value={formData.location}
                onChange={(address, lat, lng, city) => {
                  handleLocationChange(address, lat, lng, city);
                  setLocationIsValid(!!lat && !!lng);
                }}
                isValid={locationIsValid}
                required={true}
                placeholder="e.g., London, Manchester, Birmingham"
                className="w-full pl-10 px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
              />
            )}
            {useBusinessAddress && (
              <div className="w-full px-4 py-3 border border-slate-300 rounded-lg bg-slate-50 text-slate-700">
                <p className="text-sm font-medium">{formData.location || 'Business address'}</p>
                <p className="text-xs text-slate-500 mt-1">Using your business address from account settings</p>
              </div>
            )}
            {!locationIsValid && formData.location && (
              <p className="text-xs text-red-500 mt-1">
                Please select a location from the dropdown suggestions
              </p>
            )}
            {locationIsValid && (
              <p className="text-xs text-green-600 mt-1">
                ✓ Location selected with coordinates
              </p>
            )}
            {!formData.location && (
              <p className="text-xs text-slate-500 mt-2">
                Select from suggestions to enable map location
              </p>
            )}
            <div className="mt-4 bg-slate-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <input
                  type="checkbox"
                  id="pickupAvailableDesktop"
                  checked={formData.pickupAvailable}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFormData((prev) => ({
                      ...prev,
                      pickupAvailable: checked,
                      pickupAddress: checked && useBusinessAddress && prev.fullAddress ? prev.fullAddress : (checked ? prev.pickupAddress : prev.pickupAddress)
                    }));
                  }}
                  className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                />
                <div className="flex-1">
                  <label htmlFor="pickupAvailableDesktop" className="block text-sm font-medium text-slate-900 cursor-pointer">
                    Pickup Available
                  </label>
                  <p className="text-sm text-slate-600 mt-1">
                    Allow clients to pick up the equipment from your location. The pickup address will only be shown to clients after booking confirmation.
                  </p>
                </div>
              </div>
              {formData.pickupAvailable && (
                <div className="mt-3 ml-8">
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Pickup Address <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required={formData.pickupAvailable}
                    value={formData.pickupAddress}
                    onChange={(e) => setFormData({ ...formData, pickupAddress: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900 disabled:bg-slate-100 disabled:cursor-not-allowed"
                    placeholder={useBusinessAddress ? "Full business address (auto-populated)" : "Enter full pickup address (will only be shown to clients after booking confirmation)"}
                    disabled={useBusinessAddress}
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    {useBusinessAddress 
                      ? "Using your business address from account settings" 
                      : "This address will only be visible to clients after they complete a booking"}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Availability Area <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={formData.deliveryArea}
              onChange={(e) => setFormData({ ...formData, deliveryArea: e.target.value })}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
            >
              {deliveryAreas.map((area) => (
                <option key={area.value} value={area.value}>
                  {area.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-2">
              Specify how far from your location this item is available
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Images
            </label>
            <p className="text-sm text-slate-500 mb-3">
              Upload photos of your equipment (max 5 images, 5MB each)
            </p>

            {uploadedImages.length + formData.imageUrls.filter(u => u).length < 5 && (
              <div className="mb-4">
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-10 h-10 text-slate-400 mb-2" />
                    <p className="text-sm text-slate-600 font-medium">Click to upload photos</p>
                    <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WebP, or GIF (max 5MB)</p>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                    multiple
                    onChange={handleImageUpload}
                  />
                </label>
              </div>
            )}

            {uploadedImages.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-slate-700 mb-2">Uploaded Photos ({uploadedImages.length})</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {uploadedImages.map((file, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`Upload ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg border border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => removeUploadedImage(index)}
                        className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                        {(file.size / 1024 / 1024).toFixed(1)}MB
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <details className="mb-2">
              <summary className="text-sm text-slate-600 cursor-pointer hover:text-slate-900 mb-3">
                Or add image URLs instead
              </summary>
              <div className="space-y-3 mt-3">
                {formData.imageUrls.map((url, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <input
                      type="url"
                      value={url}
                      onChange={(e) => updateImageUrl(index, e.target.value)}
                      className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900"
                      placeholder="https://example.com/image.jpg"
                    />
                    {formData.imageUrls.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeImageUrl(index)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                ))}
                {formData.imageUrls.length < 5 && (
                  <button
                    type="button"
                    onClick={addImageUrl}
                    className="text-sm text-slate-700 hover:text-slate-900 font-medium"
                  >
                    + Add another URL
                  </button>
                )}
              </div>
            </details>
          </div>

          <div className="border-t border-slate-200 pt-6 space-y-6">
            <h3 className="text-lg font-semibold text-slate-900">Booking Options</h3>

            <div className="bg-slate-50 p-4 rounded-lg space-y-4">
              <div className="flex items-start space-x-3">
                <input
                  type="checkbox"
                  id="sameDayBooking"
                  checked={formData.allowSameDayBooking}
                  onChange={(e) => setFormData({ ...formData, allowSameDayBooking: e.target.checked, minimumLeadTimeDays: e.target.checked ? 0 : 1 })}
                  className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                />
                <div className="flex-1">
                  <label htmlFor="sameDayBooking" className="block text-sm font-medium text-slate-900 cursor-pointer">
                    Allow Same-Day Bookings
                  </label>
                  <p className="text-sm text-slate-600 mt-1">
                    If enabled, clients can book this item on the same day before 10 AM.
                  </p>
                </div>
              </div>

              {!formData.allowSameDayBooking && (
                <div className="ml-8 space-y-3 border-l-2 border-slate-300 pl-4">
                  <label htmlFor="leadTime" className="block text-sm font-medium text-slate-900">
                    Minimum Lead Time
                  </label>
                  <select
                    id="leadTime"
                    value={formData.minimumLeadTimeDays}
                    onChange={(e) => setFormData({ ...formData, minimumLeadTimeDays: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  >
                    {leadTimeOptions.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-sm text-slate-600">
                    Clients must book at least this far in advance. The item will be unavailable for dates within this period from today.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-slate-50 p-4 rounded-lg space-y-4">
              <div className="flex items-start space-x-3">
                <input
                  type="checkbox"
                  id="specialCircumstances"
                  checked={formData.requiresSpecialCircumstances}
                  onChange={(e) => setFormData({ ...formData, requiresSpecialCircumstances: e.target.checked, specialCircumstancesType: e.target.checked ? formData.specialCircumstancesType : '' })}
                  className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                />
                <div className="flex-1">
                  <label htmlFor="specialCircumstances" className="block text-sm font-medium text-slate-900 cursor-pointer">
                    Special Circumstances Required
                  </label>
                  <p className="text-sm text-slate-600 mt-1">
                    Choose this if the item must have an operator/driver/certification
                  </p>
                </div>
              </div>

              {formData.requiresSpecialCircumstances && (
                <div className="ml-8 space-y-3 border-l-2 border-slate-300 pl-4">
                  <div className="flex items-center space-x-3">
                    <input
                      type="radio"
                      id="driver"
                      name="specialCircumstances"
                      value="driver"
                      checked={formData.specialCircumstancesType === 'driver'}
                      onChange={(e) => setFormData({ ...formData, specialCircumstancesType: e.target.value as 'driver' })}
                      className="w-4 h-4 text-slate-900 border-slate-300 focus:ring-2 focus:ring-slate-900"
                    />
                    <label htmlFor="driver" className="text-sm font-medium text-slate-900 cursor-pointer">
                      Driver Required
                    </label>
                  </div>
                  <div className="flex items-center space-x-3">
                    <input
                      type="radio"
                      id="operator"
                      name="specialCircumstances"
                      value="operator"
                      checked={formData.specialCircumstancesType === 'operator'}
                      onChange={(e) => setFormData({ ...formData, specialCircumstancesType: e.target.value as 'operator' })}
                      className="w-4 h-4 text-slate-900 border-slate-300 focus:ring-2 focus:ring-slate-900"
                    />
                    <label htmlFor="operator" className="text-sm font-medium text-slate-900 cursor-pointer">
                      Operator Required
                    </label>
                  </div>
                  <div className="flex items-center space-x-3">
                    <input
                      type="radio"
                      id="certification"
                      name="specialCircumstances"
                      value="certification"
                      checked={formData.specialCircumstancesType === 'certification'}
                      onChange={(e) => setFormData({ ...formData, specialCircumstancesType: e.target.value as 'certification' })}
                      className="w-4 h-4 text-slate-900 border-slate-300 focus:ring-2 focus:ring-slate-900"
                    />
                    <label htmlFor="certification" className="text-sm font-medium text-slate-900 cursor-pointer">
                      Client Certification Required
                    </label>
                  </div>
                  {formData.specialCircumstancesType === 'certification' && (
                    <div className="mt-3 ml-7">
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Select Certification <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={certificationSearch}
                          onChange={(e) => {
                            setCertificationSearch(e.target.value);
                            if (!e.target.value.trim()) {
                              setSelectedCertificationId(null);
                            }
                          }}
                          onFocus={() => {
                            if (certificationSearch.trim() && filteredCertifications.length > 0) {
                              setShowCertificationSuggestions(true);
                            }
                          }}
                          placeholder="Search for certification (e.g., CSCS, CPCS, IPAF)..."
                          className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900 text-base"
                        />
                        {selectedCertificationId && (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-sm text-slate-600">
                              Selected: {certifications.find(c => c.id === selectedCertificationId)?.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCertificationId(null);
                                setCertificationSearch('');
                              }}
                              className="text-xs text-red-600 hover:text-red-700 underline"
                            >
                              Clear
                            </button>
                          </div>
                        )}
                        {showCertificationSuggestions && filteredCertifications.length > 0 && (
                          <div className="absolute z-[100] w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                            {filteredCertifications.map((cert) => (
                              <button
                                key={cert.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCertificationId(cert.id);
                                  setCertificationSearch(cert.name);
                                  setShowCertificationSuggestions(false);
                                }}
                                className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0"
                              >
                                <div className="font-medium text-slate-900">{cert.name}</div>
                                {cert.description && (
                                  <div className="text-xs text-slate-600 mt-1">{cert.description}</div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {formData.dailyRate && parseFloat(formData.dailyRate) > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-slate-700 mb-3">
                This listing will be subject to{' '}
                <span className="font-semibold text-slate-900">
                  {(() => {
                    const pct = (commissionRate * 100);
                    const formatted = pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2);
                    return formatted.replace(/\.?0+$/, '');
                  })()}%
                </span>{' '}
                commission, please see a breakdown below;
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Your Charge:</span>
                  <span className="font-semibold text-slate-900">
                    £{parseFloat(formData.dailyRate).toFixed(2)}{' '}
                    <span className="text-xs text-slate-500 font-normal">(Per Day Excl. VAT)</span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Our Commission:</span>
                  <span className="font-semibold text-red-600">£{(parseFloat(formData.dailyRate) * commissionRate).toFixed(2)}</span>
                </div>
                <div className="border-t border-blue-300 pt-2 flex justify-between">
                  <span className="text-slate-900 font-semibold">Total Payable to You:</span>
                  <span className="font-bold text-green-600 text-lg">£{(parseFloat(formData.dailyRate) * (1 - commissionRate)).toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          {!editingId && formData.dailyRate && parseFloat(formData.dailyRate) > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={commissionAccepted}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    commissionAcceptedRef.current = checked;
                    setCommissionAccepted(checked);
                  }}
                  className="mt-1 w-4 h-4 text-slate-900 border-slate-300 rounded focus:ring-2 focus:ring-slate-900"
                />
                <span className="text-sm text-slate-700">
                  I confirm I accept the{' '}
                  <span className="font-semibold text-slate-900">
                    {(() => {
                      const pct = (commissionRate * 100);
                      const formatted = pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2);
                      return formatted.replace(/\.?0+$/, '');
                    })()}%
                  </span>{' '}
                  commission for this listing.
                </span>
              </label>
            </div>
          )}

          <div className={`flex ${inModal ? 'flex-col sm:flex-row' : 'space-x-4'} ${inModal ? 'gap-3' : ''} pt-4 ${inModal ? 'sticky bottom-0 bg-white border-t border-slate-200 -mx-6 px-6 py-4' : ''}`}>
            <button
              type="button"
              onClick={() => {
                clearDraft(true); // Pass true to indicate cancellation
                onNavigate('listings');
              }}
              className={`${inModal ? 'w-full sm:w-auto sm:flex-1' : 'flex-1'} px-6 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || loadingData || uploadingImages || (!editingId && !commissionAccepted)}
              className={`${inModal ? 'w-full sm:w-auto sm:flex-1' : 'flex-1'} bg-slate-900 text-white px-6 py-3 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center`}
            >
              {uploadingImages ? (
                <>
                  <BrandedLoader show={true} message="Uploading images..." />
                  <span className="hidden sm:inline">Uploading images...</span>
                  <span className="sm:hidden">Uploading...</span>
                </>
              ) : loading ? (
                <>
                  <BrandedLoader show={true} message={editingId ? 'Updating listing...' : 'Creating listing...'} />
                  {editingId ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                editingId ? 'Update Listing' : 'Create Listing'
              )}
            </button>
          </div>
        </form>

        {editingId && (
          <div className="mt-6">
            <AvailabilityCalendar listingId={editingId} />
          </div>
        )}
      </div>

      {/* Upgrade Modal */}
      <Lightbox
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        title="Listing Limit Reached"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-6 h-6 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                You've reached your listing limit
              </h3>
              <p className="text-slate-600 mb-4">
                Vendor accounts are limited to 10 listings. To add more listings and unlock premium features like AI enhancement and DVLA search, please upgrade to a Corporate or Pro account.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    setShowUpgradeModal(false);
                    onNavigate('upgrade');
                  }}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all"
                >
                  Upgrade Now
                </button>
                <button
                  onClick={() => setShowUpgradeModal(false)}
                  className="flex-1 px-6 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </Lightbox>
    </div>
  );
}
