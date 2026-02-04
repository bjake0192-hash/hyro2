import { useState, useEffect } from 'react';
import { X, MapPin, Calendar, DollarSign, User, ExternalLink, MessageCircle, Star, AlertTriangle, CheckCircle, Users, Download, FileText } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import MapView from './MapView';
import RatingModal from './RatingModal';
import StarRating from './StarRating';
import AfterActionReportModal from './AfterActionReportModal';

type BookingDetailsProps = {
  booking: {
    id: string;
    start_date: string;
    end_date: string;
    total_amount: number;
    status: string;
    owner_id?: string;
    renter_id?: string;
    listing_id?: string;
    assigned_to?: string;
    customer_name?: string;
    customer_company?: string;
    customer_vat_number?: string;
    customer_phone?: string;
    customer_email?: string;
    delivery_address?: string;
    delivery_latitude?: number;
    delivery_longitude?: number;
    delivery_notes?: string;
    vendor_rating?: number;
    client_rating?: number;
    item_rating?: number;
    vendor_review?: string;
    client_review?: string;
    item_review?: string;
    vendor_cancellation_reason?: string;
    cancelled_at?: string;
    payment_status?: string;
    is_service?: boolean;
    type?: string;
    subtotal?: number;
    tax_amount?: number;
    discount_amount?: number;
    listing?: { title: string; daily_rate?: number; pickup_available?: boolean; pickup_address?: string };
    renter?: { full_name: string; email?: string; phone?: string };
    owner?: { company_name?: string; full_name?: string };
    assigned_user?: { id: string; full_name: string; email: string; logo_url?: string };
  };
  onClose: () => void;
  onOpenChat?: () => void;
  onOpenAssignedChat?: (userId: string, userName: string) => void;
  onRefresh?: () => void;
  noWrapper?: boolean; // If true, render only content without lightbox wrapper
  onRequestCancel?: () => void; // Callback for cancel button click
  showCancelButton?: boolean; // Whether to show cancel button in header
  triggerCancel?: number; // Increment this to trigger cancel modal from parent
  triggerComplete?: number; // Increment this to trigger complete action from parent
};

export default function BookingDetails({ booking, onClose, onOpenChat, onOpenAssignedChat, onRefresh, noWrapper = false, onRequestCancel, showCancelButton, triggerCancel, triggerComplete }: BookingDetailsProps) {
  const { user, profile } = useAuth();
  
  // Early return if booking is not provided
  if (!booking) {
    return null;
  }
  
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingType, setRatingType] = useState<'vendor' | 'client' | 'item'>('vendor');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelStep, setCancelStep] = useState(1);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelConfirmation, setCancelConfirmation] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [childAccounts, setChildAccounts] = useState<any[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignedUserInfo, setAssignedUserInfo] = useState<any>(null);
  const [showAfterActionReport, setShowAfterActionReport] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);
  const [isInsured, setIsInsured] = useState(false);
  const [insuranceCertificate, setInsuranceCertificate] = useState<any>(null);
  const [listingCategoryName, setListingCategoryName] = useState<string | null>(null);
  // Local state for booking to update in real-time
  const [localBooking, setLocalBooking] = useState(booking);
  const hasCoordinates = localBooking?.delivery_latitude && localBooking?.delivery_longitude;

  // Compute these values early to avoid initialization issues
  const isVendor = user?.id === localBooking?.owner_id;
  const isClient = user?.id === localBooking?.renter_id;
  const isChildAccount = user?.id === localBooking?.assigned_to;

  // Update local booking when prop changes
  useEffect(() => {
    setLocalBooking(booking);
  }, [booking]);

  // Watch for cancel trigger from parent (when header button is clicked)
  useEffect(() => {
    if (triggerCancel && triggerCancel > 0) {
      setShowCancelModal(true);
    }
  }, [triggerCancel]);

  // Watch for complete trigger from parent (when header button is clicked)
  useEffect(() => {
    if (triggerComplete && triggerComplete > 0 && canMarkComplete) {
      handleMarkComplete();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerComplete]);

  // Fetch full booking details on mount to ensure customer fields are loaded (especially for manual bookings)
  useEffect(() => {
    const fetchFullBooking = async () => {
      if (!booking?.id) return;
      
      try {
        const { data: fullBooking, error } = await supabase
          .from('bookings')
          .select(`
            *,
            customer_name,
            customer_email,
            customer_phone,
            customer_company,
            customer_vat_number,
            subtotal,
            tax_amount,
            discount_amount,
            listing:listings(title, daily_rate, pickup_available, pickup_address, category),
            renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings, account_type, is_business, id),
            owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
            assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
          `)
          .eq('id', booking.id)
          .single();
        
        if (error) {
          console.error('Error fetching full booking:', error);
          return;
        }
        
        if (fullBooking) {
          console.log('Full booking fetched:', {
            id: fullBooking.id,
            payment_status: fullBooking.payment_status,
            customer_name: fullBooking.customer_name,
            customer_email: fullBooking.customer_email,
            customer_phone: fullBooking.customer_phone,
            customer_company: fullBooking.customer_company,
            customer_vat_number: fullBooking.customer_vat_number,
            allFields: fullBooking,
          });
          setLocalBooking(fullBooking as any);
          
          // Store category name for insurance check
          if ((fullBooking as any).listing?.category) {
            setListingCategoryName((fullBooking as any).listing.category);
          }
        }
      } catch (error) {
        console.error('Error in fetchFullBooking:', error);
      }
    };
    
    fetchFullBooking();
  }, [booking?.id]);

  // Fetch invoice/receipt URL if available
  useEffect(() => {
    const fetchInvoiceUrl = async () => {
      if (!localBooking?.id || !user?.id) return;
      
      try {
        // Check user_files for invoice/receipt
        const { data: files, error } = await supabase
          .from('user_files')
          .select('file_url, file_type')
          .eq('related_booking_id', localBooking.id)
          .in('file_type', ['invoice', 'receipt'])
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        if (files?.file_url) {
          setInvoiceUrl(files.file_url);
        } else if (error && error.code !== 'PGRST116') {
          // PGRST116 is "no rows returned" which is fine
          console.error('Error fetching invoice:', error);
        }
      } catch (error) {
        // No invoice found yet, that's okay
        console.log('No invoice/receipt found for this booking yet');
      }
    };
    
    fetchInvoiceUrl();
  }, [localBooking?.id, user?.id]);

  // Check if renter has valid insurance for the listing category
  useEffect(() => {
    const checkInsurance = async () => {
      // Only check insurance if:
      // 1. User is the vendor/owner (they need to see if client is insured)
      // 2. We have a renter_id and category name
      if (!isVendor || !localBooking?.renter_id || !listingCategoryName) {
        setIsInsured(false);
        return;
      }

      try {
        // First, get the category ID from the category name
        const { data: categoryData, error: categoryError } = await supabase
          .from('categories')
          .select('id')
          .eq('name', listingCategoryName)
          .eq('is_active', true)
          .maybeSingle();

        if (categoryError || !categoryData) {
          console.error('Error fetching category:', categoryError);
          setIsInsured(false);
          return;
        }

        const categoryId = categoryData.id;

        // Use the RPC function to check insurance
        const { data, error } = await supabase.rpc('has_valid_insurance_for_category', {
          p_user_id: localBooking.renter_id,
          p_category_id: categoryId,
        });

        if (error) {
          console.error('Error checking insurance:', error);
          setIsInsured(false);
          return;
        }

        if (data) {
          // Also fetch the certificate details for viewing
          const { data: certData, error: certError } = await supabase
            .from('insurance_certificates')
            .select('*')
            .eq('user_id', localBooking.renter_id)
            .eq('status', 'approved')
            .gte('expiry_date', new Date().toISOString().split('T')[0])
            .lte('start_date', new Date().toISOString().split('T')[0])
            .contains('category_coverage', [categoryId])
            .order('expiry_date', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (certData) {
            setInsuranceCertificate(certData);
          }
        }

        setIsInsured(data || false);
      } catch (err: any) {
        console.error('Error in checkInsurance:', err);
        setIsInsured(false);
      }
    };

    checkInsurance();
  }, [isVendor, localBooking?.renter_id, listingCategoryName]);

  const handleDownloadInvoice = async () => {
    if (!localBooking?.id || !user?.id) return;
    
    // If we already have the URL, just open it
    if (invoiceUrl) {
      window.open(invoiceUrl, '_blank');
      return;
    }
    
    setDownloadingInvoice(true);
    try {
      // Check user_files for invoice/receipt (refresh in case it was just created)
      const { data: files, error: filesError } = await supabase
        .from('user_files')
        .select('file_url, file_type')
        .eq('related_booking_id', localBooking.id)
        .in('file_type', ['invoice', 'receipt'])
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (files?.file_url) {
        window.open(files.file_url, '_blank');
        setInvoiceUrl(files.file_url);
        setDownloadingInvoice(false);
        return;
      }
      
      // If no file found, inform user
      alert('Invoice/receipt not found. It should be generated automatically when the booking is confirmed. Please contact support if this issue persists.');
    } catch (error: any) {
      console.error('Error downloading invoice:', error);
      alert('Failed to download invoice/receipt. Please try again later.');
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const isCompleted = localBooking?.status === 'completed';
  const isActive = localBooking?.status === 'active' || (localBooking?.start_date && new Date(localBooking.start_date) <= new Date() && localBooking?.end_date && new Date(localBooking.end_date) >= new Date());
  const isCorporateAccount = (profile as any)?.is_corporate_account || profile?.account_type === 'corporate';
  const isMaintenance = localBooking?.payment_status === 'service' || localBooking?.is_service || localBooking?.type === 'service';
  // Check for manual booking - also check if renter_id equals owner_id (which indicates manual booking)
  const isManualBooking = localBooking?.payment_status === 'manual' || 
    (localBooking?.renter_id === localBooking?.owner_id && localBooking?.customer_name);
  
  // Debug logging for manual bookings
  useEffect(() => {
    if (isManualBooking && isVendor) {
      console.log('Manual Booking Debug:', {
        payment_status: localBooking?.payment_status,
        isManualBooking,
        isVendor,
        isClient,
        customer_name: localBooking?.customer_name,
        customer_email: localBooking?.customer_email,
        customer_phone: localBooking?.customer_phone,
        renter_id: localBooking?.renter_id,
        owner_id: localBooking?.owner_id,
        renter_full_name: localBooking?.renter?.full_name,
        owner_full_name: localBooking?.owner?.full_name,
        allCustomerFields: {
          customer_name: localBooking?.customer_name,
          customer_email: localBooking?.customer_email,
          customer_phone: localBooking?.customer_phone,
          customer_company: localBooking?.customer_company,
        },
      });
    }
  }, [isManualBooking, isVendor, localBooking]);
  
  // Check if we can mark as complete (on or after the last day of the booking)
  // Exclude maintenance bookings - they don't use AAR
  // Allow both vendors and child accounts (assigned users) to mark as complete
  const canMarkComplete = (() => {
    if (!localBooking?.end_date) {
      console.log('canMarkComplete: No end_date');
      return false;
    }
    
    // Get today's date components (year, month, day) in local timezone
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDay = today.getDate();
    
    // Parse end_date string properly to avoid timezone issues
    // If it's a date string like "2024-01-15", parse it as local date
    let endDate: Date;
    const endDateStr = String(localBooking.end_date);
    
    try {
      if (endDateStr.includes('T')) {
        // Has time component, parse normally but adjust to local timezone
        endDate = new Date(endDateStr);
        // If parsing resulted in invalid date, try date-only parsing
        if (isNaN(endDate.getTime())) {
          const dateOnly = endDateStr.split('T')[0];
          const parts = dateOnly.split('-');
          if (parts.length === 3) {
            endDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
          } else {
            console.error('canMarkComplete: Invalid date format', endDateStr);
            return false;
          }
        }
      } else {
        // Date-only string, parse as local date to avoid UTC conversion
        const dateParts = endDateStr.split('-');
        if (dateParts.length === 3) {
          endDate = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
        } else {
          endDate = new Date(endDateStr);
          if (isNaN(endDate.getTime())) {
            console.error('canMarkComplete: Invalid date format', endDateStr);
            return false;
          }
        }
      }
    } catch (error) {
      console.error('canMarkComplete: Error parsing date', error, endDateStr);
      return false;
    }
    
    const endYear = endDate.getFullYear();
    const endMonth = endDate.getMonth();
    const endDay = endDate.getDate();
    
    // Check if today is on or after the end date (compare date components, not timestamps)
    const isOnOrAfterEndDate = 
      todayYear > endYear ||
      (todayYear === endYear && todayMonth > endMonth) ||
      (todayYear === endYear && todayMonth === endMonth && todayDay >= endDay);
    
    // Allow completion if booking is past end date and not already completed/cancelled
    // Status can be 'confirmed', 'active', or even 'pending' if past end date
    const isValidStatus = localBooking.status === 'confirmed' || 
                          localBooking.status === 'active' || 
                          localBooking.status === 'pending';
    
    const result = (isVendor || isChildAccount) && 
      !isMaintenance &&
      isValidStatus &&
      !isCompleted &&
      localBooking.status !== 'cancelled' &&
      isOnOrAfterEndDate;
    
    // Debug logging - log key values separately for visibility
    console.log('=== canMarkComplete CHECK ===');
    console.log('isVendor:', isVendor);
    console.log('isChildAccount:', isChildAccount);
    console.log('isMaintenance:', isMaintenance);
    console.log('status:', localBooking.status);
    console.log('isCompleted:', isCompleted);
    console.log('isCancelled:', localBooking.status === 'cancelled');
    console.log('isValidStatus:', isValidStatus);
    console.log('isOnOrAfterEndDate:', isOnOrAfterEndDate, '← CHECK THIS');
    console.log('end_date:', localBooking.end_date);
    console.log('today:', `${todayYear}-${String(todayMonth + 1).padStart(2, '0')}-${String(todayDay).padStart(2, '0')}`);
    console.log('endDateParsed:', `${endYear}-${String(endMonth + 1).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`);
    console.log('FINAL RESULT:', result);
    console.log('=============================');
    
    return result;
  })();

  // Fetch assigned user info if assigned_to exists but assigned_user doesn't
  useEffect(() => {
    if (localBooking.assigned_to) {
      if (localBooking.assigned_user) {
        setAssignedUserInfo(localBooking.assigned_user);
      } else {
        fetchAssignedUser();
      }
    } else {
      setAssignedUserInfo(null);
    }
  }, [localBooking.assigned_to, localBooking.assigned_user]);

  // Fetch child accounts for corporate users
  useEffect(() => {
    if (isCorporateAccount && isVendor && user?.id) {
      fetchChildAccounts();
    }
  }, [isCorporateAccount, isVendor, user?.id]);

  const fetchAssignedUser = async () => {
    if (!localBooking.assigned_to) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, logo_url')
        .eq('id', localBooking.assigned_to)
        .single();

      if (error) throw error;
      if (data) {
        setAssignedUserInfo(data);
        // Update local booking with assigned user info
        setLocalBooking((prev: any) => ({
          ...prev,
          assigned_user: data,
          assigned_to: data.id
        }));
      }
    } catch (error) {
      console.error('Error fetching assigned user:', error);
    }
  };

  const fetchChildAccounts = async () => {
    setLoadingChildren(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, business_name, company_name')
        .eq('parent_account_id', user!.id)
        .order('full_name');

      if (error) throw error;
      setChildAccounts(data || []);
    } catch (error) {
      console.error('Error fetching child accounts:', error);
    } finally {
      setLoadingChildren(false);
    }
  };

  const handleAssignToChild = async (childId: string) => {
    try {
      setAssigning(true);
      
      // Update the booking in the database
      const { data: updatedBooking, error } = await supabase
        .from('bookings')
        .update({ assigned_to: childId })
        .eq('id', localBooking.id)
        .select(`
          *,
          listing:listings(title),
          renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings),
          owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `)
        .single();

      if (error) {
        console.error('Database error:', error);
        throw error;
      }

      // Verify the update was successful
      if (!updatedBooking) {
        throw new Error('Booking update returned no data');
      }

      // Update assigned user info
      const assignedChild = childAccounts.find(c => c.id === childId);
      if (assignedChild) {
        const assignedUser = {
          id: assignedChild.id,
          full_name: assignedChild.full_name || assignedChild.business_name || assignedChild.company_name,
          email: assignedChild.email,
          logo_url: null
        };
        setAssignedUserInfo(assignedUser);
        
        // Update local booking state with the full updated booking data
        setLocalBooking(updatedBooking as any);
      } else {
        // If we have the assigned_user from the query, use that
        if (updatedBooking.assigned_user) {
          setAssignedUserInfo(updatedBooking.assigned_user);
        }
        setLocalBooking(updatedBooking as any);
      }

      // Call onRefresh to update parent component
      if (onRefresh) {
        await onRefresh();
      }
      
      setShowAssignModal(false);
    } catch (error: any) {
      console.error('Error assigning booking:', error);
      alert(`Failed to assign booking to child account: ${error?.message || 'Unknown error'}`);
    } finally {
      setAssigning(false);
    }
  };

  const handleUnassign = async () => {
    try {
      setAssigning(true);
      const { error } = await supabase
        .from('bookings')
        .update({ assigned_to: null })
        .eq('id', localBooking.id);

      if (error) throw error;

      // Update local state immediately
      setAssignedUserInfo(null);
      setLocalBooking((prev: any) => ({
        ...prev,
        assigned_to: null,
        assigned_user: null
      }));

      if (onRefresh) {
        onRefresh();
      }
      setShowAssignModal(false);
    } catch (error) {
      console.error('Error unassigning booking:', error);
      alert('Failed to unassign booking');
    } finally {
      setAssigning(false);
    }
  };

  // Rating permissions:
  // - Only client (not child account) can rate vendor and item
  // - Only owner (not child account) can rate client
  // - Child accounts cannot view or rate anyone
  // - Prevent self-rating: vendors cannot rate themselves or their own items
  // - Prevent self-rating: clients cannot rate themselves
  const canRateVendor = isClient && !isVendor && !isChildAccount && isCompleted && !localBooking.vendor_rating;
  const canRateClient = isVendor && !isClient && !isChildAccount && isCompleted && !localBooking.client_rating;
  const canRateItem = isClient && !isVendor && !isChildAccount && isCompleted && !localBooking.item_rating;

  const handleOpenRating = (type: 'vendor' | 'client' | 'item') => {
    setRatingType(type);
    setShowRatingModal(true);
  };

  const handleRatingSuccess = () => {
    if (onRefresh) {
      onRefresh();
    }
  };

  const handleMarkComplete = () => {
    if (!canMarkComplete) return;
    // Open After Action Report modal instead of directly marking complete
    setShowAfterActionReport(true);
  };

  const handleAfterActionReportSubmit = async () => {
    // The AfterActionReportModal will handle:
    // - Creating the report
    // - Marking booking as complete
    // - Generating PDF
    // - Saving to user_files
    // - Creating notifications
    // - Sending email
    
    // Update local state
    setLocalBooking((prev: any) => ({
      ...prev,
      status: 'completed'
    }));

    if (onRefresh) {
      onRefresh();
    }
    
    setShowAfterActionReport(false);
  };

  const handleCancelBooking = async () => {
    if (cancelStep === 1) {
      setCancelStep(2);
      return;
    }

    if (cancelStep === 2) {
      if (cancelReason.trim().length < 50) {
        alert('Please provide a detailed reason (minimum 50 characters)');
        return;
      }
      setCancelStep(3);
      return;
    }

    if (cancelStep === 3) {
      if (cancelConfirmation.toLowerCase() !== 'i understand the consequences') {
        alert('Please type the exact confirmation phrase');
        return;
      }

      try {
        setCancelling(true);
        const { error } = await supabase
          .from('bookings')
          .update({
            status: 'cancelled',
            vendor_cancellation_reason: cancelReason,
            cancelled_at: new Date().toISOString(),
            cancelled_by: user!.id
          })
          .eq('id', localBooking.id);

        if (error) throw error;

        await supabase.from('notifications').insert({
          user_id: localBooking.renter_id,
          type: 'booking_cancelled',
          title: 'Booking Cancelled by Vendor',
          message: `Your booking for ${localBooking.listing?.title || 'an item'} has been cancelled by the vendor. Reason: ${cancelReason.substring(0, 100)}...`,
          related_id: localBooking.id,
          read: false
        });

        alert('Booking has been cancelled. The customer will be notified.');
        if (onRefresh) onRefresh();
        onClose();
      } catch (error) {
        console.error('Error cancelling booking:', error);
        alert('Failed to cancel booking');
      } finally {
        setCancelling(false);
      }
    }
  };

  const resetCancelModal = () => {
    setShowCancelModal(false);
    setCancelStep(1);
    setCancelReason('');
    setCancelConfirmation('');
  };

  const openInGoogleMaps = () => {
    if (hasCoordinates) {
      const url = `https://www.google.com/maps/search/?api=1&query=${localBooking.delivery_latitude},${localBooking.delivery_longitude}`;
      window.open(url, '_blank');
    }
  };

  const handleChatClick = () => {
    if (onOpenChat) {
      onOpenChat();
    } else if (isChildAccount && localBooking?.renter_id && onOpenAssignedChat) {
      // For child accounts, chat with the renter (client)
      onOpenAssignedChat(
        localBooking.renter_id,
        localBooking.renter?.full_name || 'Client'
      );
    }
  };

  const handleCancelClick = () => {
    setShowCancelModal(true);
    if (onRequestCancel) {
      onRequestCancel();
    }
  };

  const showChatButton = onOpenChat || (isChildAccount && isActive && localBooking?.renter_id && onOpenAssignedChat);
  const showCancelBtn = showCancelButton !== undefined ? showCancelButton : (isVendor && (localBooking.status === 'pending' || localBooking.status === 'confirmed'));

  const content = (
    <>
      {!noWrapper && (
        <div className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white px-4 sm:px-6 py-3 sm:py-4 rounded-t-xl flex items-center justify-between sticky top-0 z-10 shadow-lg gap-2">
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-base sm:text-lg font-semibold truncate">Booking Details</h3>
              <p className="text-xs sm:text-sm text-blue-100">#{localBooking.id.slice(0, 8)}</p>
            </div>
            {/* Chat and Cancel buttons on the left */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              {showChatButton && (
                <button
                  onClick={handleChatClick}
                  className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 bg-white text-blue-600 rounded-lg text-xs sm:text-sm font-medium hover:bg-blue-50 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden md:inline">{isChildAccount ? 'Chat with Client' : 'Chat'}</span>
                  <span className="md:hidden">Chat</span>
                </button>
              )}
              {showCancelBtn && (
                <button
                  onClick={handleCancelClick}
                  className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 bg-red-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-red-600 transition-colors"
                >
                  <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden md:inline">Cancel</span>
                  <span className="md:hidden">Cancel</span>
                </button>
              )}
            </div>
          </div>
          {/* Right side buttons: Assign, Complete, Close */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 flex-wrap justify-end">
            {isCorporateAccount && isVendor && !isCompleted && !isMaintenance && (
              <button
                onClick={() => setShowAssignModal(true)}
                className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 bg-purple-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-purple-600 transition-colors"
              >
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden lg:inline">{localBooking.assigned_to ? 'Change Assignment' : 'Assign to Team'}</span>
                <span className="lg:hidden">{localBooking.assigned_to ? 'Change' : 'Assign'}</span>
              </button>
            )}
            {canMarkComplete && (
              <button
                onClick={handleMarkComplete}
                disabled={completing}
                className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 bg-green-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {completing ? (
                  <>
                    <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span className="hidden md:inline">Completing...</span>
                    <span className="md:hidden">...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="hidden md:inline">Mark Complete</span>
                    <span className="md:hidden">Complete</span>
                  </>
                )}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      )}


      <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
          {/* Show assigned user info at the top if booking is assigned */}
          {localBooking.assigned_to && (localBooking.assigned_user || assignedUserInfo) && (
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 sm:p-5 border-2 border-green-200 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 bg-green-200 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0 shadow-md">
                    {(localBooking.assigned_user || assignedUserInfo)?.logo_url ? (
                      <img 
                        src={(localBooking.assigned_user || assignedUserInfo)?.logo_url} 
                        alt={(localBooking.assigned_user || assignedUserInfo)?.full_name} 
                        className="w-full h-full object-cover" 
                      />
                    ) : (
                      <User className="w-6 h-6 sm:w-8 sm:h-8 text-green-700" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-green-700 uppercase tracking-wide">Assigned To</p>
                    <h4 className="font-semibold text-slate-900 text-base sm:text-lg truncate">
                      {(localBooking.assigned_user || assignedUserInfo)?.full_name || 'Loading...'}
                    </h4>
                    {(localBooking.assigned_user || assignedUserInfo)?.email && (
                      <p className="text-xs text-gray-600 mt-1 truncate">
                        {(localBooking.assigned_user || assignedUserInfo)?.email}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isCorporateAccount && isVendor && !isCompleted && !isMaintenance && (
                    <>
                      <button
                        onClick={() => setShowAssignModal(true)}
                        className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-purple-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-purple-600 transition-colors shadow-sm"
                      >
                        <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span className="hidden sm:inline">Change Assignment</span>
                        <span className="sm:hidden">Change</span>
                      </button>
                      <button
                        onClick={async () => {
                          if (confirm('Are you sure you want to remove the assignment?')) {
                            await handleUnassign();
                          }
                        }}
                        className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-red-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-red-600 transition-colors shadow-sm"
                      >
                        <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span className="hidden sm:inline">Remove</span>
                        <span className="sm:hidden">Remove</span>
                      </button>
                    </>
                  )}
                  {onOpenAssignedChat && (localBooking.assigned_user || assignedUserInfo) && !isChildAccount && (
                    <button
                      onClick={() => onOpenAssignedChat(
                        (localBooking.assigned_user || assignedUserInfo)!.id, 
                        (localBooking.assigned_user || assignedUserInfo)!.full_name
                      )}
                      className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-green-600 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-green-700 transition-colors shadow-sm"
                    >
                      <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      Chat
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-4 sm:p-5 border-2 border-blue-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h4 className="font-semibold text-slate-900 text-base sm:text-lg truncate">
                {localBooking.listing?.title || 'Listing'}
              </h4>
              <span
                className={`text-xs px-3 py-1.5 rounded-full font-semibold whitespace-nowrap ${
                  localBooking.status === 'confirmed'
                    ? 'bg-green-100 text-green-700'
                    : localBooking.status === 'pending'
                    ? 'bg-yellow-100 text-yellow-700'
                    : localBooking.status === 'completed'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {localBooking.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3 bg-white/60 rounded-lg p-3">
                <Calendar className={`w-5 h-5 mt-0.5 flex-shrink-0 ${isMaintenance ? 'text-amber-600' : 'text-blue-600'}`} />
                <div className="min-w-0">
                  <p className="text-xs text-slate-600 mb-1">{isMaintenance ? 'Maintenance date(s)' : 'Rental Period'}</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {new Date(localBooking.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {new Date(localBooking.end_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 bg-white/60 rounded-lg p-3">
                <DollarSign className={`w-5 h-5 mt-0.5 flex-shrink-0 ${isMaintenance ? 'text-red-600' : 'text-green-600'}`} />
                <div className="min-w-0">
                  <p className="text-xs text-slate-600 mb-1">{isMaintenance ? 'Estimated cost' : 'Total Amount'}</p>
                  <p className={`text-lg sm:text-xl font-bold ${isMaintenance ? 'text-red-600' : 'text-slate-900'}`}>
                    {isMaintenance ? '-' : ''}£{Number(localBooking.total_amount).toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Breakdown */}
          {!isMaintenance && (localBooking.subtotal !== undefined || localBooking.tax_amount !== undefined || localBooking.discount_amount !== undefined) && (
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl border-2 border-slate-200 p-4 sm:p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <DollarSign className="w-5 h-5 text-slate-700 flex-shrink-0" />
                <h4 className="font-semibold text-slate-900 text-base sm:text-lg">Pricing Breakdown</h4>
              </div>
              <div className="space-y-2.5 bg-white/60 rounded-lg p-3 sm:p-4">
                {localBooking.subtotal !== undefined && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-200">
                    <span className="text-sm text-slate-600">Subtotal</span>
                    <span className="text-sm font-semibold text-slate-900">£{Number(localBooking.subtotal).toFixed(2)}</span>
                  </div>
                )}
                {localBooking.discount_amount !== undefined && Number(localBooking.discount_amount) > 0 && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-200">
                    <span className="text-sm text-slate-600">Discount</span>
                    <span className="text-sm font-semibold text-green-600">-£{Number(localBooking.discount_amount).toFixed(2)}</span>
                  </div>
                )}
                {localBooking.tax_amount !== undefined && Number(localBooking.tax_amount) > 0 && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-200">
                    <span className="text-xs sm:text-sm text-slate-600">VAT (20% - included in price)</span>
                    <span className="text-sm font-semibold text-slate-900">£{Number(localBooking.tax_amount).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 mt-2">
                  <span className="text-sm sm:text-base font-semibold text-slate-900">Total Amount (incl. VAT)</span>
                  <span className="text-base sm:text-lg font-bold text-slate-900">£{Number(localBooking.total_amount).toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border-2 border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-slate-700 flex-shrink-0" />
                <h4 className="font-semibold text-slate-900 text-base sm:text-lg">
                  {isMaintenance 
                    ? (isVendor ? 'Maintenance facilitator' : 'Maintenance facilitator')
                    : (isManualBooking && isVendor
                        ? 'Customer Information'  // For manual bookings, vendor always sees customer info
                        : (isClient ? 'Vendor Information' : 'Customer Information'))
                  }
                </h4>
              </div>
              {/* Insurance Indicator - Only show for vendors viewing client info */}
              {isVendor && !isClient && isInsured && (
                <button
                  onClick={() => {
                    if (insuranceCertificate?.certificate_file_url) {
                      window.open(insuranceCertificate.certificate_file_url, '_blank');
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition-colors group"
                  title={insuranceCertificate ? "View Insurance Certificate" : "Client has valid insurance"}
                >
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-xs font-medium text-green-700">Insured</span>
                </button>
              )}
            </div>
            <div className="space-y-3 sm:space-y-2.5">
              <div>
                <p className="text-xs text-slate-600">Name</p>
                <div className="flex items-center gap-2">
                  {(() => {
                    // For manual bookings viewed by vendor, ALWAYS show customer_name, never renter
                    if (isManualBooking && isVendor) {
                      const customerName = localBooking.customer_name;
                      console.log('Manual booking name check:', { customerName, isManualBooking, isVendor });
                      return <p className="text-sm font-medium text-slate-900">{customerName || 'Customer name not provided'}</p>;
                    }
                    // For clients, show vendor info
                    if (isClient) {
                      return <p className="text-sm font-medium text-slate-900">{localBooking.owner?.company_name || localBooking.owner?.full_name || 'N/A'}</p>;
                    }
                    // For regular bookings, show customer_name or renter name
                    const renterName = localBooking.customer_name || localBooking.renter?.full_name || 'N/A';
                    const renterId = localBooking.renter_id;
                    const isRenterVendor = localBooking.renter?.account_type === 'vendor' || localBooking.renter?.is_business;
                    
                    // If renter is a vendor, make it a link
                    if (isRenterVendor && renterId && !isManualBooking) {
                      return (
                        <a
                          href={`/vendor/${renterId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                        >
                          {renterName}
                        </a>
                      );
                    }
                    
                    return <p className="text-sm font-medium text-slate-900">{renterName}</p>;
                  })()}
                  {/* Show client rating next to name for vendors only */}
                  {isVendor && !isClient && localBooking.renter?.average_client_rating != null && localBooking.renter.average_client_rating > 0 && localBooking.renter?.total_client_ratings != null && localBooking.renter.total_client_ratings > 0 && (
                    <StarRating
                      rating={localBooking.renter.average_client_rating}
                      totalRatings={localBooking.renter.total_client_ratings}
                      size="sm"
                      subtle={true}
                    />
                  )}
                </div>
              </div>
              {isClient ? (
                <>
                  {localBooking.owner?.company_name && (
                    <div>
                      <p className="text-xs text-slate-600">Company</p>
                      <p className="text-sm font-medium text-slate-900">
                        {localBooking.owner.company_name}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* For child accounts, only show name and company, hide email, phone, and VAT */}
                  {/* For manual bookings, always use customer_* fields, never fall back to renter */}
                  {!isChildAccount && (
                    <>
                      {isManualBooking ? (
                        // For manual bookings, always show email field (even if empty)
                        <div>
                          <p className="text-xs text-slate-600">Email</p>
                          <p className="text-sm font-medium text-slate-900">
                            {localBooking.customer_email || 'Not provided'}
                          </p>
                        </div>
                      ) : (
                        // For regular bookings, show customer_email or renter email
                        (localBooking.customer_email || localBooking.renter?.email) && (
                          <div>
                            <p className="text-xs text-slate-600">Email</p>
                            <p className="text-sm font-medium text-slate-900">
                              {localBooking.customer_email || localBooking.renter?.email}
                            </p>
                          </div>
                        )
                      )}
                      {isManualBooking ? (
                        // For manual bookings, always show phone field (even if empty)
                        <div>
                          <p className="text-xs text-slate-600">Phone</p>
                          <p className="text-sm font-medium text-slate-900">
                            {localBooking.customer_phone || 'Not provided'}
                          </p>
                        </div>
                      ) : (
                        // For regular bookings, show customer_phone or renter phone
                        (localBooking.customer_phone || localBooking.renter?.phone) && (
                          <div>
                            <p className="text-xs text-slate-600">Phone</p>
                            <p className="text-sm font-medium text-slate-900">
                              {localBooking.customer_phone || localBooking.renter?.phone}
                            </p>
                          </div>
                        )
                      )}
                    </>
                  )}
                  {isManualBooking ? (
                    // For manual bookings, always show company field (even if empty)
                    <div>
                      <p className="text-xs text-slate-600">Company</p>
                      <p className="text-sm font-medium text-slate-900">
                        {localBooking.customer_company || 'Not provided'}
                      </p>
                    </div>
                  ) : (
                    // For regular bookings, only show if it exists
                    localBooking.customer_company && (
                      <div>
                        <p className="text-xs text-slate-600">Company</p>
                        <p className="text-sm font-medium text-slate-900">{localBooking.customer_company}</p>
                      </div>
                    )
                  )}
                  {!isChildAccount && (isManualBooking ? (
                    // For manual bookings, always show VAT number field (even if empty)
                    <div>
                      <p className="text-xs text-slate-600">VAT Number</p>
                      <p className="text-sm font-medium text-slate-900">
                        {localBooking.customer_vat_number || 'Not provided'}
                      </p>
                    </div>
                  ) : (
                    // For regular bookings, only show if it exists
                    localBooking.customer_vat_number && (
                      <div>
                        <p className="text-xs text-slate-600">VAT Number</p>
                        <p className="text-sm font-medium text-slate-900">{localBooking.customer_vat_number}</p>
                      </div>
                    )
                  ))}
                </>
              )}
            </div>
          </div>

          <div className={`bg-white rounded-xl border-2 p-4 sm:p-5 shadow-sm ${isMaintenance ? 'border-amber-200' : 'border-blue-200'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <MapPin className={`w-5 h-5 flex-shrink-0 ${isMaintenance ? 'text-amber-600' : 'text-blue-600'}`} />
                <h4 className="font-semibold text-slate-900 text-base sm:text-lg">{isMaintenance ? 'Address of maintenance' : 'Delivery Location'}</h4>
              </div>
              {hasCoordinates && (
                <button
                  onClick={openInGoogleMaps}
                  className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-colors text-xs sm:text-sm font-medium shadow-sm ${
                    isMaintenance 
                      ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                      : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Open in Maps</span>
                </button>
              )}
            </div>

            {(localBooking.delivery_address || (localBooking.listing?.pickup_available && localBooking.listing?.pickup_address && !localBooking.delivery_address)) ? (
              <>
                <div className="mb-4">
                  <p className="text-xs text-slate-600 mb-1">
                    {localBooking.delivery_address ? 'Delivery Address' : 'Pickup Address'}
                  </p>
                  <p className="text-sm font-medium text-slate-900">
                    {localBooking.delivery_address 
                      ? localBooking.delivery_address 
                      : (isCompleted && isClient 
                          ? "Booking Completed, Address No Longer Available" 
                          : localBooking.listing?.pickup_address)}
                  </p>
                  {!localBooking.delivery_address && localBooking.listing?.pickup_available && localBooking.listing?.pickup_address && !isCompleted && (
                    <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      Pickup Available - You can collect the equipment from this address
                    </p>
                  )}
                </div>

                {hasCoordinates && !(isCompleted && isClient && !localBooking.delivery_address) && (
                  <div className={`h-48 sm:h-64 rounded-lg overflow-hidden border-2 mb-4 shadow-sm ${isMaintenance ? 'border-amber-200' : 'border-blue-200'}`}>
                    <MapView
                      listings={[]}
                      center={{
                        lat: localBooking.delivery_latitude!,
                        lng: localBooking.delivery_longitude!,
                      }}
                      zoom={16}
                      onMarkerClick={() => {}}
                      selectedListingId={null}
                      deliveryMarker={{
                        lat: localBooking.delivery_latitude!,
                        lng: localBooking.delivery_longitude!,
                      }}
                    />
                  </div>
                )}

                {localBooking.delivery_notes && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">{isMaintenance ? 'Maintenance Notes' : 'Delivery Instructions'}</p>
                    <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">
                      {localBooking.delivery_notes}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">No delivery address provided</p>
            )}
          </div>

          {localBooking.status === 'cancelled' && localBooking.vendor_cancellation_reason && (
            <div className="bg-red-50 rounded-xl border-2 border-red-200 p-4 sm:p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3 sm:mb-4">
                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
                <h4 className="font-semibold text-red-900 text-base sm:text-lg">Booking Cancelled</h4>
              </div>
              <div className="space-y-3">
                {localBooking.cancelled_at && (
                  <p className="text-xs sm:text-sm text-red-700">
                    Cancelled on {new Date(localBooking.cancelled_at).toLocaleString('en-GB')}
                  </p>
                )}
                <div>
                  <p className="text-xs sm:text-sm text-red-700 font-medium mb-2">Vendor's Reason:</p>
                  <p className="text-sm sm:text-base text-red-900 bg-white p-3 sm:p-4 rounded-lg border border-red-200">
                    {localBooking.vendor_cancellation_reason}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Ratings & Reviews - Only show for owner and client, not child accounts */}
          {!isChildAccount && isCompleted && (canRateVendor || canRateClient || canRateItem || localBooking.vendor_rating || localBooking.client_rating || localBooking.item_rating) && (
            <div className="bg-gradient-to-br from-yellow-50 to-amber-50 rounded-xl border-2 border-yellow-200 p-4 sm:p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4 sm:mb-5">
                <Star className="w-5 h-5 text-yellow-600 flex-shrink-0" />
                <h4 className="font-semibold text-slate-900 text-base sm:text-lg">Ratings & Reviews</h4>
              </div>

              <div className="space-y-3 sm:space-y-4">
                {/* Client can rate vendor and item */}
                {isClient && (
                  <>
                    {canRateVendor ? (
                      <button
                        onClick={() => handleOpenRating('vendor')}
                        className="w-full py-2.5 sm:py-3 px-3 sm:px-4 bg-white border-2 border-yellow-300 text-slate-900 rounded-lg text-sm sm:text-base font-semibold hover:bg-yellow-50 transition-colors shadow-sm"
                      >
                        Rate Vendor: {localBooking.owner?.company_name || localBooking.owner?.full_name || 'Vendor'}
                      </button>
                    ) : localBooking.vendor_rating ? (
                      <div className="bg-white rounded-lg p-3 sm:p-4 border border-yellow-200 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                          <span className="text-sm font-medium text-slate-700">Your Vendor Rating</span>
                          <StarRating rating={localBooking.vendor_rating} />
                        </div>
                        {localBooking.vendor_review && (
                          <p className="text-sm text-slate-600 italic mt-2">"{localBooking.vendor_review}"</p>
                        )}
                      </div>
                    ) : null}

                    {canRateItem ? (
                      <button
                        onClick={() => handleOpenRating('item')}
                        className="w-full py-2.5 sm:py-3 px-3 sm:px-4 bg-white border-2 border-yellow-300 text-slate-900 rounded-lg text-sm sm:text-base font-semibold hover:bg-yellow-50 transition-colors shadow-sm"
                      >
                        Rate Item: {booking.listing?.title || 'Item'}
                      </button>
                    ) : localBooking.item_rating ? (
                      <div className="bg-white rounded-lg p-3 sm:p-4 border border-yellow-200 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                          <span className="text-sm font-medium text-slate-700">Your Item Rating</span>
                          <StarRating rating={localBooking.item_rating} />
                        </div>
                        {localBooking.item_review && (
                          <p className="text-sm text-slate-600 italic mt-2">"{localBooking.item_review}"</p>
                        )}
                      </div>
                    ) : null}
                  </>
                )}

                {/* Owner (not child account) can rate client */}
                {isVendor && (
                  <>
                    {canRateClient ? (
                      <button
                        onClick={() => handleOpenRating('client')}
                        className="w-full py-2.5 sm:py-3 px-3 sm:px-4 bg-white border-2 border-yellow-300 text-slate-900 rounded-lg text-sm sm:text-base font-semibold hover:bg-yellow-50 transition-colors shadow-sm"
                      >
                        Rate Client: {booking.customer_name || booking.renter?.full_name || 'Client'}
                      </button>
                    ) : localBooking.client_rating ? (
                      <div className="bg-white rounded-lg p-3 sm:p-4 border border-yellow-200 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                          <span className="text-sm font-medium text-slate-700">Your Client Rating</span>
                          <StarRating rating={localBooking.client_rating} />
                        </div>
                        {localBooking.client_review && (
                          <p className="text-sm text-slate-600 italic mt-2">"{localBooking.client_review}"</p>
                        )}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </>
  );

  const modals = (
    <>
      {showRatingModal && (
        <RatingModal
          bookingId={localBooking.id}
          ratingType={ratingType}
          targetName={
            ratingType === 'vendor'
              ? booking.owner?.company_name || booking.owner?.full_name || 'Vendor'
              : ratingType === 'client'
              ? booking.customer_name || booking.renter?.full_name || 'Client'
              : booking.listing?.title || 'Item'
          }
          onClose={() => setShowRatingModal(false)}
          onSuccess={handleRatingSuccess}
        />
      )}

      {showCancelModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="bg-red-600 text-white px-4 sm:px-6 py-3 sm:py-4 rounded-t-xl flex items-center justify-between sticky top-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold">Cancel Booking - Step {cancelStep} of 3</h3>
                  <p className="text-xs sm:text-sm text-red-100">Extreme Circumstances Only</p>
                </div>
              </div>
              <button
                onClick={resetCancelModal}
                disabled={cancelling}
                className="p-1.5 sm:p-2 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50 flex-shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {cancelStep === 1 && (
                <>
                  <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
                    <h4 className="font-bold text-red-900 mb-2">Warning: Cancelling affects your reputation</h4>
                    <ul className="text-sm text-red-800 space-y-1 list-disc list-inside">
                      <li>Your vendor rating will be negatively impacted</li>
                      <li>The customer will be notified immediately</li>
                      <li>Frequent cancellations may result in account restrictions</li>
                      <li>This action cannot be undone</li>
                    </ul>
                  </div>
                  <p className="text-sm text-slate-700 font-medium">
                    Only proceed if you have an extreme circumstance that prevents you from fulfilling this booking.
                  </p>
                  <div className="flex gap-3">
                    <button
                      onClick={resetCancelModal}
                      className="flex-1 px-4 py-3 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 transition-colors"
                    >
                      Go Back
                    </button>
                    <button
                      onClick={handleCancelBooking}
                      className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
                    >
                      Continue
                    </button>
                  </div>
                </>
              )}

              {cancelStep === 2 && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Explain your extreme circumstance (minimum 50 characters)
                    </label>
                    <textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Provide a detailed explanation of why you must cancel this booking. This will be shared with the customer and may be reviewed by our team."
                      className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-red-500 min-h-32 text-sm"
                      maxLength={500}
                    />
                    <p className="text-xs text-slate-600 mt-1">
                      {cancelReason.length}/500 characters (minimum 50)
                    </p>
                  </div>
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <p className="text-xs text-yellow-900">
                      <strong>Note:</strong> Your explanation will be visible to the customer and our support team.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setCancelStep(1)}
                      className="flex-1 px-4 py-3 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleCancelBooking}
                      disabled={cancelReason.length < 50}
                      className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Continue
                    </button>
                  </div>
                </>
              )}

              {cancelStep === 3 && (
                <>
                  <div className="bg-red-100 border-2 border-red-300 rounded-lg p-4">
                    <h4 className="font-bold text-red-900 mb-2">Final Confirmation Required</h4>
                    <p className="text-sm text-red-800 mb-3">
                      You are about to cancel this booking. This will:
                    </p>
                    <ul className="text-sm text-red-800 space-y-1 list-disc list-inside mb-3">
                      <li>Immediately notify the customer</li>
                      <li>Lower your vendor reliability score</li>
                      <li>Be recorded in your account history</li>
                      <li>May affect future booking requests</li>
                    </ul>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Type the following phrase to confirm:
                    </label>
                    <p className="text-sm font-mono bg-slate-100 p-2 rounded mb-2 text-red-700 font-bold">
                      I understand the consequences
                    </p>
                    <input
                      type="text"
                      value={cancelConfirmation}
                      onChange={(e) => setCancelConfirmation(e.target.value)}
                      placeholder="Type the phrase exactly as shown above"
                      className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-red-500 text-sm"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setCancelStep(2)}
                      disabled={cancelling}
                      className="flex-1 px-4 py-3 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 transition-colors disabled:opacity-50"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleCancelBooking}
                      disabled={cancelling || cancelConfirmation.toLowerCase() !== 'i understand the consequences'}
                      className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {cancelling ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign to Child Account Modal */}
      {showAssignModal && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !assigning) {
              setShowAssignModal(false);
            }
          }}
        >
          <div 
            className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-purple-600 text-white px-4 sm:px-6 py-3 sm:py-4 rounded-t-xl flex items-center justify-between sticky top-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <Users className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold">Assign Booking to Team Member</h3>
                  <p className="text-xs sm:text-sm text-purple-100">Select a child account to assign this booking</p>
                </div>
              </div>
              <button
                onClick={() => setShowAssignModal(false)}
                disabled={assigning}
                className="p-1.5 sm:p-2 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50 flex-shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6">
              {loadingChildren ? (
                <div className="text-center py-8">
                  <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  <p className="text-sm text-gray-600">Loading team members...</p>
                </div>
              ) : childAccounts.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-600">No child accounts found.</p>
                  <p className="text-xs text-gray-500 mt-1">Create child accounts in Team Management.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {booking.assigned_to && (
                    <button
                      onClick={handleUnassign}
                      disabled={assigning}
                      className="w-full p-4 bg-red-50 border-2 border-red-300 rounded-lg hover:bg-red-100 transition-colors text-left disabled:opacity-50"
                    >
                      <div className="font-semibold text-red-900">Unassign</div>
                      <div className="text-xs text-red-600">Remove assignment from current team member</div>
                    </button>
                  )}
                  
                  {childAccounts.map((child) => (
                    <button
                      key={child.id}
                      onClick={() => handleAssignToChild(child.id)}
                      disabled={assigning || booking.assigned_to === child.id}
                      className={`w-full p-4 border-2 rounded-lg transition-colors text-left disabled:opacity-50 ${
                        booking.assigned_to === child.id
                          ? 'bg-purple-50 border-purple-300 cursor-not-allowed'
                          : 'bg-white border-gray-200 hover:border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-gray-900">
                            {child.business_name || child.company_name || child.full_name}
                          </div>
                          {child.email && (
                            <div className="text-xs text-gray-600 mt-1">{child.email}</div>
                          )}
                        </div>
                        {booking.assigned_to === child.id && (
                          <div className="text-purple-600 font-semibold text-sm">Currently Assigned</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setShowAssignModal(false)}
                  disabled={assigning}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* After Action Report Modal */}
      {showAfterActionReport && localBooking.listing && (
        <AfterActionReportModal
          bookingId={localBooking.id}
          listingId={localBooking.listing_id || ''}
          vendorId={localBooking.owner_id || ''}
          renterId={localBooking.renter_id || ''}
          listingTitle={localBooking.listing.title || 'Listing'}
          onClose={() => setShowAfterActionReport(false)}
          onSubmit={handleAfterActionReportSubmit}
        />
      )}
    </>
  );

  if (noWrapper) {
    return (
      <>
        {content}
        {modals}
      </>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-0 sm:p-4">
      <div className="bg-white rounded-none sm:rounded-xl shadow-2xl w-full h-full sm:h-auto sm:max-w-3xl sm:max-h-[90vh] overflow-y-auto">
        {content}
      </div>
      {modals}
    </div>
  );
} 
