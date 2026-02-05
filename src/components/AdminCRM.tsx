import { useState, useEffect } from 'react';
import { Users, DollarSign, ShoppingCart, UserPlus, Search, Edit, Trash2, Save, X, TrendingUp, Calendar, Tag, Activity, Shield, Flag, MessageSquare, BarChart3, Settings, Building2, Wrench, Briefcase, FileText, Mail, Phone, Award, CheckCircle, XCircle, Eye, Package, Share2, LayoutTemplate, Star, HelpCircle, ChevronRight, Sparkles, UserCog, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import DiscountCodeManager from './DiscountCodeManager';
import SystemMonitoring from './admin/SystemMonitoring';
import UserActivityLogs from './admin/UserActivityLogs';
import FinancialOversight from './admin/FinancialOversight';
import ContentModeration from './admin/ContentModeration';
import SecurityCompliance from './admin/SecurityCompliance';
import CommunicationOversight from './admin/CommunicationOversight';
import AnalyticsReporting from './admin/AnalyticsReporting';
import PlatformConfiguration from './admin/PlatformConfiguration';
import CorporateAccountManagement from './admin/CorporateAccountManagement';
import MaintenanceOperations from './admin/MaintenanceOperations';
import CommissionManagement from './admin/CommissionManagement';
import SocialMediaManager from './admin/SocialMediaManager';
import EmailBroadcastManager from './admin/EmailBroadcastManager';
import HelpdeskManager from './admin/HelpdeskManager';
import RichTextEditor from './RichTextEditor';

type AdminCRMProps = {
  onNavigate: (page: string, data?: string) => void;
};

function TabButton({ icon, label, tab, activeTab, onClick }: { icon: React.ReactNode; label: string; tab: string; activeTab: string; onClick: (tab: any) => void }) {
  return (
    <button
      onClick={() => onClick(tab)}
      className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${
        activeTab === tab
          ? 'bg-slate-900 text-white'
          : 'bg-white text-slate-700 hover:bg-slate-100'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{label.split(' ')[0]}</span>
    </button>
  );
}

type User = {
  id: string;
  email: string;
  full_name: string;
  business_name?: string;
  phone?: string;
  is_admin: boolean;
  is_corporate_account: boolean;
  is_master_admin: boolean;
  is_business?: boolean;
  is_test_account?: boolean;
  account_type: 'master' | 'admin' | 'corporate' | 'child' | 'vendor' | 'client';
  parent_account_id?: string;
  created_at: string;
};

type Booking = {
  id: string;
  listing_id: string;
  renter_id: string;
  owner_id: string;
  start_date: string;
  end_date: string;
  total_amount: number;
  platform_fee_amount: number;
  status: string;
  created_at: string;
  listing?: { title: string };
  renter?: { email: string; full_name: string };
  owner?: { email: string; full_name: string };
};

type FinancialStats = {
  total_platform_fees: number;
  total_bookings: number;
  total_booking_value: number;
  active_bookings: number;
  completed_bookings: number;
  monthly_fees: { month: string; total: number }[];
};

type Vacancy = {
  id: string;
  title: string;
  description: string;
  location: string;
  department?: string;
  employment_type: string;
  salary_range?: string;
  requirements?: string;
  responsibilities?: string;
  application_deadline?: string;
  status: 'active' | 'inactive' | 'closed';
  created_by?: string;
  created_at: string;
  updated_at: string;
};

export default function AdminCRM({ onNavigate }: AdminCRMProps) {
  const { user, profile, refreshProfile } = useAuth();
  
  // Debug: Log profile when it changes
  useEffect(() => {
    if (profile && (profile.account_type === 'admin' || (profile as any).is_admin)) {
      console.log('🔍 Admin Profile Debug:', {
        id: profile.id,
        account_type: profile.account_type,
        is_admin: (profile as any).is_admin,
        admin_tab_permissions: (profile as any).admin_tab_permissions,
        admin_tab_permissions_type: typeof (profile as any).admin_tab_permissions,
        admin_tab_permissions_stringified: JSON.stringify((profile as any).admin_tab_permissions)
      });
    }
  }, [profile]);
  // Determine default tab based on user type
  const getDefaultTab = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return 'list';
    // Master admin sees monitoring, regular admin sees welcome
    if (profile?.is_master_admin) return 'monitoring';
    if (profile?.account_type === 'admin' || profile?.is_admin) return 'welcome';
    return 'monitoring';
  };

  const [activeTab, setActiveTab] = useState<'welcome' | 'monitoring' | 'users' | 'bookings' | 'finances' | 'discounts' | 'activity' | 'moderation' | 'security' | 'communication' | 'analytics' | 'configuration' | 'corporate' | 'maintenance' | 'vacancies' | 'accreditations' | 'pending-approvals' | 'commission' | 'certifications' | 'listings' | 'social-media' | 'investor-news' | 'testimonials' | 'faqs' | 'email-broadcast' | 'test-accounts' | 'additional-services' | 'admin-users' | 'onboarding' | 'helpdesk' | 'list'>(
    getDefaultTab()
  );

  // Get allowed tabs based on user permissions
  const getAllowedTabs = (): string[] => {
    if (!profile) return [];
    
    // Master admin sees all tabs
    if (profile.is_master_admin) {
      return [
        'monitoring', 'users', 'bookings', 'finances', 'discounts', 'activity', 
        'moderation', 'security', 'communication', 'analytics', 'configuration', 
        'corporate', 'maintenance', 'vacancies', 'accreditations', 'pending-approvals', 
        'commission', 'certifications', 'listings', 'social-media', 'investor-news', 
        'testimonials', 'faqs', 'email-broadcast', 'test-accounts', 'additional-services',
        'admin-users', 'onboarding', 'helpdesk'
      ];
    }
    
    // Admin account type or regular admin sees only their allowed tabs
    if (profile.account_type === 'admin' || profile.is_admin) {
      let permissions = (profile as any).admin_tab_permissions;
      
      // Handle case where permissions might be stored as JSON string
      if (typeof permissions === 'string') {
        try {
          permissions = JSON.parse(permissions);
        } catch (e) {
          console.error('Failed to parse admin_tab_permissions as JSON:', e);
          permissions = null;
        }
      }
      
      console.log('Admin permissions check:', {
        account_type: profile.account_type,
        is_admin: profile.is_admin,
        admin_tab_permissions: permissions,
        admin_tab_permissions_stringified: JSON.stringify(permissions),
        permissionsType: typeof permissions,
        isArray: Array.isArray(permissions),
        permissionsLength: Array.isArray(permissions) ? permissions.length : 0,
        rawPermissions: (profile as any).admin_tab_permissions,
        rawPermissions_stringified: JSON.stringify((profile as any).admin_tab_permissions)
      });
      
      if (permissions && Array.isArray(permissions) && permissions.length > 0) {
        // Ensure all permissions are strings and trim whitespace
        const normalizedPermissions = permissions.map(p => String(p).trim()).filter(p => p.length > 0);
        console.log('✅ Returning permissions:', JSON.stringify(normalizedPermissions), 'Length:', normalizedPermissions.length);
        // Log each permission individually
        normalizedPermissions.forEach((perm, idx) => {
          console.log(`  Permission ${idx}:`, perm, 'Type:', typeof perm);
        });
        return normalizedPermissions;
      }
      // If admin but no permissions set yet, return empty array
      console.log('❌ No valid permissions found, returning empty array');
      return [];
    }
    
    return [];
  };

  const allowedTabs = getAllowedTabs();
  const isMasterAdmin = profile?.is_master_admin;
  const canAccessTab = (tabId: string): boolean => {
    if (isMasterAdmin) return true;
    
    // Get fresh permissions to avoid stale closure issues
    const currentAllowedTabs = getAllowedTabs();
    
    // Normalize tab IDs for comparison (trim whitespace, handle case)
    const normalizedTabId = tabId.trim().toLowerCase();
    const normalizedAllowedTabs = currentAllowedTabs.map(t => String(t).trim().toLowerCase());
    const hasAccess = normalizedAllowedTabs.includes(normalizedTabId);
    
    // Only log when checking actual tabs (not during initial render of all tabs)
    if (profile && (profile.account_type === 'admin' || (profile as any).is_admin) && !isMasterAdmin && tabId !== 'welcome' && tabId !== 'list') {
      console.log(`🔍 canAccessTab check for "${tabId}":`, {
        tabId,
        normalizedTabId,
        allowedTabs: JSON.stringify(currentAllowedTabs),
        allowedTabsArray: currentAllowedTabs,
        normalizedAllowedTabs: JSON.stringify(normalizedAllowedTabs),
        hasAccess,
        includesCheck: normalizedAllowedTabs.includes(normalizedTabId),
        profilePermissions: JSON.stringify((profile as any).admin_tab_permissions),
        profilePermissionsArray: (profile as any).admin_tab_permissions,
        // Check each permission individually
        permissionsCheck: currentAllowedTabs.map(p => ({ 
          perm: p, 
          normalizedPerm: String(p).trim().toLowerCase(),
          matches: String(p).trim().toLowerCase() === normalizedTabId,
          type: typeof p 
        }))
      });
    }
    return hasAccess;
  };

  // Define all available tabs for the welcome page
  const allTabs = [
    { id: 'monitoring', label: 'Monitoring' },
    { id: 'users', label: 'Users' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'finances', label: 'Finances' },
    { id: 'activity', label: 'Activity' },
    { id: 'moderation', label: 'Moderation' },
    { id: 'security', label: 'Security' },
    { id: 'communication', label: 'Communication' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'configuration', label: 'Config' },
    { id: 'corporate', label: 'Corporate' },
    { id: 'discounts', label: 'Discounts' },
    { id: 'maintenance', label: 'Maintenance' },
    { id: 'vacancies', label: 'Vacancies' },
    { id: 'accreditations', label: 'Accreditations' },
    { id: 'pending-approvals', label: 'Pending Approvals' },
    { id: 'commission', label: 'Commission' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'listings', label: 'Listings' },
    { id: 'social-media', label: 'Social Media' },
    { id: 'investor-news', label: 'Investor News' },
    { id: 'testimonials', label: 'Testimonials' },
    { id: 'faqs', label: 'FAQs' },
    { id: 'email-broadcast', label: 'Email Broadcast' },
    { id: 'test-accounts', label: 'Test Accounts' },
    { id: 'additional-services', label: 'Additional Services' },
    { id: 'admin-users', label: 'Admin Users' },
      { id: 'onboarding', label: 'Onboarding' },
      { id: 'helpdesk', label: 'Helpdesk' },
    ];
  const [users, setUsers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [financialStats, setFinancialStats] = useState<FinancialStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [testAccountsSearchQuery, setTestAccountsSearchQuery] = useState('');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [testAccounts, setTestAccounts] = useState<User[]>([]);
  const [loadingTestAccounts, setLoadingTestAccounts] = useState(false);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [showCreateVacancy, setShowCreateVacancy] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState<Vacancy | null>(null);
  const [viewingApplications, setViewingApplications] = useState<Vacancy | null>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [loadingApplications, setLoadingApplications] = useState(false);
  
  // Accreditations state
  const [accreditations, setAccreditations] = useState<any[]>([]);
  const [showCreateAccreditation, setShowCreateAccreditation] = useState(false);
  const [editingAccreditation, setEditingAccreditation] = useState<any>(null);
  const [newAccreditation, setNewAccreditation] = useState({
    name: '',
    description: '',
    icon_url: '',
    icon_name: '',
    available_for: ['corporate', 'pro'] as string[],
  });
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  
  // Certifications state
  const [certifications, setCertifications] = useState<any[]>([]);
  const [showCreateCertification, setShowCreateCertification] = useState(false);
  const [editingCertification, setEditingCertification] = useState<any>(null);
  const [loadingCertifications, setLoadingCertifications] = useState(false);
  const [newCertification, setNewCertification] = useState({
    name: '',
    description: '',
  });

  // Listings state
  const [listings, setListings] = useState<any[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [listingsSearchQuery, setListingsSearchQuery] = useState('');
  const [viewingListing, setViewingListing] = useState<any>(null);

  // Investor News state
  const [investorNews, setInvestorNews] = useState<any[]>([]);
  const [loadingInvestorNews, setLoadingInvestorNews] = useState(false);
  const [investorNewsSubTab, setInvestorNewsSubTab] = useState<'news' | 'stress-tests'>('news');
  const [stressTests, setStressTests] = useState<Record<string, string>>({
    overview: '',
    browse: '',
    availability: '',
    booking: '',
  });
  const [loadingStressTests, setLoadingStressTests] = useState(false);
  const [editingStressTest, setEditingStressTest] = useState<string | null>(null);
  const [showCreateNews, setShowCreateNews] = useState(false);
  const [editingNews, setEditingNews] = useState<any>(null);
  const [newNews, setNewNews] = useState({
    title: '',
    content: '',
    html_content: '',
    image_url: '',
    is_published: false,
    published_at: '',
  });
  const [newsImageFile, setNewsImageFile] = useState<File | null>(null);
  const [uploadingNewsImage, setUploadingNewsImage] = useState(false);

  // Listing Templates state
  const [templates, setTemplates] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    content: '',
    display_order: 0,
    is_active: true,
  });

  // Testimonials state
  const [testimonials, setTestimonials] = useState<any[]>([]);
  const [loadingTestimonials, setLoadingTestimonials] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<any>(null);
  const [newTestimonial, setNewTestimonial] = useState({
    name: '',
    role: '',
    message: '',
    avatar: '',
    display_order: 0,
    is_active: true,
  });

  // FAQs state
  const [faqs, setFaqs] = useState<any[]>([]);
  const [loadingFaqs, setLoadingFaqs] = useState(false);
  const [editingFaq, setEditingFaq] = useState<any>(null);
  const [newFaq, setNewFaq] = useState({
    question: '',
    answer: '',
    display_order: 0,
    is_active: true,
  });

  // Pending approvals state
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([]);
  const [pendingInsuranceCertificates, setPendingInsuranceCertificates] = useState<any[]>([]);
  const [viewingInsurance, setViewingInsurance] = useState<any>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [viewingApproval, setViewingApproval] = useState<any>(null);
  
  // Outstanding tasks state
  const [outstandingTasks, setOutstandingTasks] = useState({
    pendingApprovals: 0,
    unreadMessages: 0,
    flaggedContent: 0,
    pendingBookings: 0,
  });

  const [newUser, setNewUser] = useState({
    email: '',
    password: '',
    full_name: '',
    business_name: '',
    phone: '',
    is_admin: false,
  });

  useEffect(() => {
    if (!user) {
      onNavigate('signin');
      return;
    }

    // Check admin access
    const isMasterAdmin = profile?.is_master_admin;
    const isAdmin = profile?.is_admin && !isMasterAdmin;
    const isAdminAccountType = profile?.account_type === 'admin';
    const hasAdminAccess = isMasterAdmin || isAdmin || isAdminAccountType;

    if (profile && !hasAdminAccess) {
      alert('Access denied: Admin privileges required');
      onNavigate('home');
      return;
    }

    // Redirect admin users away from tabs they don't have access to
    if (hasAdminAccess && !isMasterAdmin) {
      const currentTabAccess = canAccessTab(activeTab);
      const currentAllowedTabs = getAllowedTabs();
      console.log('Tab access check in useEffect:', {
        activeTab,
        currentTabAccess,
        allowedTabs: JSON.stringify(currentAllowedTabs),
        allowedTabsArray: currentAllowedTabs,
        allowedTabsLength: currentAllowedTabs.length,
        profilePermissions: JSON.stringify(profile ? (profile as any).admin_tab_permissions : null),
        profilePermissionsArray: profile ? (profile as any).admin_tab_permissions : null,
        account_type: profile?.account_type,
        is_admin: (profile as any)?.is_admin,
        profileId: profile?.id,
        includesActiveTab: currentAllowedTabs.includes(activeTab)
      });
      
      if (activeTab === 'monitoring' || (activeTab !== 'welcome' && activeTab !== 'list' && !currentTabAccess)) {
        console.log('Redirecting to welcome page - no access to:', activeTab);
        setActiveTab('welcome');
      }
    }

    if (hasAdminAccess) {
      // Always fetch outstanding tasks
      fetchOutstandingTasks();
      
      // Fetch tab-specific data
      if (activeTab === 'users' || activeTab === 'bookings' || activeTab === 'finances' || activeTab === 'vacancies' || activeTab === 'accreditations' || activeTab === 'pending-approvals' || activeTab === 'certifications' || activeTab === 'listings' || activeTab === 'social-media' || activeTab === 'investor-news' || activeTab === 'test-accounts' || activeTab === 'helpdesk') {
        if (activeTab === 'pending-approvals') {
          fetchPendingApprovals();
          fetchPendingInsuranceCertificates();
          fetchCategoriesForInsurance();
        } else if (activeTab === 'accreditations') {
          fetchAccreditations();
        } else if (activeTab === 'certifications') {
          fetchCertifications();
        } else if (activeTab === 'listings') {
          fetchListings();
        } else if (activeTab === 'investor-news') {
          fetchInvestorNews();
        } else if (activeTab === 'test-accounts') {
          fetchTestAccounts();
        }
        if (activeTab !== 'test-accounts') {
          fetchData();
        }
      }
      if (activeTab === 'vacancies') {
        fetchTemplates();
      }
      if (activeTab === 'testimonials') {
        fetchTestimonials();
      }
      if (activeTab === 'faqs') {
        fetchFaqs();
      }
    }
  }, [user, profile, activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'users') {
        await fetchUsers();
      } else if (activeTab === 'bookings') {
        await fetchBookings();
      } else if (activeTab === 'finances') {
        await fetchFinancialStats();
      } else if (activeTab === 'vacancies') {
        await fetchVacancies();
      } else if (activeTab === 'accreditations') {
        await fetchAccreditations();
      } else if (activeTab === 'pending-approvals') {
        await fetchPendingApprovals();
      } else if (activeTab === 'certifications') {
        await fetchCertifications();
      } else if (activeTab === 'listings') {
        await fetchListings();
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching users:', error);
        console.error('Error details:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint
        });
        alert(`Failed to fetch users: ${error.message}`);
        return;
      }

      console.log('Fetched users:', data?.length || 0);
      setUsers(data || []);
    } catch (err) {
      console.error('Unexpected error fetching users:', err);
      alert('Unexpected error fetching users');
    }
  };

  const fetchTestAccounts = async () => {
    setLoadingTestAccounts(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching test accounts:', error);
        alert(`Failed to fetch users: ${error.message}`);
        return;
      }

      setTestAccounts(data || []);
    } catch (err) {
      console.error('Unexpected error fetching test accounts:', err);
      alert('Unexpected error fetching test accounts');
    } finally {
      setLoadingTestAccounts(false);
    }
  };

  const toggleTestAccount = async (userId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_test_account: !currentStatus })
        .eq('id', userId);

      if (error) {
        console.error('Error updating test account status:', error);
        alert(`Failed to update test account status: ${error.message}`);
        return;
      }

      // Update local state
      setTestAccounts(prev => prev.map(user => 
        user.id === userId ? { ...user, is_test_account: !currentStatus } : user
      ));
    } catch (err) {
      console.error('Unexpected error updating test account status:', err);
      alert('Unexpected error updating test account status');
    }
  };

  const getFilteredTestAccounts = () => {
    if (!testAccountsSearchQuery) return testAccounts;
    const query = testAccountsSearchQuery.toLowerCase();
    return testAccounts.filter(u =>
      u.email.toLowerCase().includes(query) ||
      u.full_name?.toLowerCase().includes(query) ||
      u.business_name?.toLowerCase().includes(query)
    );
  };

  const fetchBookings = async () => {
    try {
    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        listing:listings(title),
        renter:profiles!bookings_renter_id_fkey(email, full_name),
        owner:profiles!bookings_owner_id_fkey(email, full_name)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching bookings:', error);
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          console.warn('The bookings table does not exist.');
        }
        setBookings([]);
      return;
    }

    setBookings(data || []);
    } catch (error: any) {
      console.error('Error fetching bookings:', error);
      setBookings([]);
    }
  };

  const fetchFinancialStats = async () => {
    try {
    const { data: bookingsData, error } = await supabase
      .from('bookings')
      .select('total_amount, platform_fee_amount, status, created_at');

    if (error) {
      console.error('Error fetching financial stats:', error);
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          console.warn('The bookings table does not exist.');
        }
        setFinancialStats({
          total_platform_fees: 0,
          total_bookings: 0,
          total_booking_value: 0,
          active_bookings: 0,
          completed_bookings: 0,
          monthly_fees: []
        });
      return;
    }

      const total_platform_fees = bookingsData?.reduce((sum: number, b: any) => sum + (Number(b.platform_fee_amount) || 0), 0) || 0;
    const total_bookings = bookingsData?.length || 0;
      const total_booking_value = bookingsData?.reduce((sum: number, b: any) => sum + (Number(b.total_amount) || 0), 0) || 0;
      const active_bookings = bookingsData?.filter((b: any) => ['confirmed', 'active'].includes(b.status)).length || 0;
      const completed_bookings = bookingsData?.filter((b: any) => b.status === 'completed').length || 0;

    const monthlyMap = new Map<string, number>();
      bookingsData?.forEach((booking: any) => {
      const month = new Date(booking.created_at).toLocaleDateString('en-GB', { year: 'numeric', month: 'short' });
      monthlyMap.set(month, (monthlyMap.get(month) || 0) + (Number(booking.platform_fee_amount) || 0));
    });
    const monthly_fees = Array.from(monthlyMap.entries()).map(([month, total]) => ({ month, total }));

    setFinancialStats({
      total_platform_fees,
      total_bookings,
      total_booking_value,
      active_bookings,
      completed_bookings,
      monthly_fees
    });
    } catch (error: any) {
      console.error('Error in fetchFinancialStats:', error);
      setFinancialStats({
        total_platform_fees: 0,
        total_bookings: 0,
        total_booking_value: 0,
        active_bookings: 0,
        completed_bookings: 0,
        monthly_fees: []
      });
    }
  };

  const fetchVacancies = async () => {
    const { data, error } = await supabase
      .from('vacancies')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching vacancies:', error);
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        alert('The vacancies table does not exist. Please run the migration file:\nsupabase/migrations/20250101000000_create_vacancies_table.sql\n\nOr run the SQL in your Supabase SQL editor.');
      }
      return;
    }

    setVacancies(data || []);
  };

  const fetchCertifications = async () => {
    setLoadingCertifications(true);
    try {
      // Fetch all certifications (including inactive) for admin management
      const { data, error } = await supabase
        .from('certifications')
        .select('*')
        .order('name', { ascending: true });
      
      if (error) {
        console.error('Error fetching certifications:', error);
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          alert('The certifications table does not exist. Please run the migration file:\nsupabase/migrations/20250131000000_create_certifications_table.sql\n\nOr run the SQL in your Supabase SQL editor.');
        } else {
          alert('Failed to fetch certifications');
        }
        return;
      }
      setCertifications(data || []);
    } catch (err: any) {
      console.error('Error fetching certifications:', err);
      alert('Failed to fetch certifications');
    } finally {
      setLoadingCertifications(false);
    }
  };

  const fetchListings = async () => {
    setLoadingListings(true);
    try {
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          owner:profiles!listings_owner_id_fkey(
            id,
            full_name,
            business_name,
            company_name,
            email,
            account_type
          )
        `)
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) {
        console.error('Error fetching listings:', error);
        alert('Failed to fetch listings');
        return;
      }
      setListings(data || []);
    } catch (err: any) {
      console.error('Error fetching listings:', err);
      alert('Failed to fetch listings');
    } finally {
      setLoadingListings(false);
    }
  };

  const fetchInvestorNews = async () => {
    setLoadingInvestorNews(true);
    try {
      const { data, error } = await supabase
        .from('investor_news')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setInvestorNews(data || []);
    } catch (err: any) {
      console.error('Error fetching investor news:', err);
      alert('Failed to fetch investor news');
    } finally {
      setLoadingInvestorNews(false);
    }
  };

  const fetchStressTests = async () => {
    setLoadingStressTests(true);
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('setting_value')
        .eq('setting_key', 'stress_tests')
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows returned
      
      if (data && data.setting_value) {
        setStressTests(data.setting_value as Record<string, string>);
      } else {
        // Initialize with empty values
        setStressTests({
          overview: '',
          browse: '',
          availability: '',
          booking: '',
        });
      }
    } catch (err: any) {
      console.error('Error fetching stress tests:', err);
      alert('Failed to fetch stress tests');
    } finally {
      setLoadingStressTests(false);
    }
  };

  const handleSaveStressTest = async (testName: string, content: string) => {
    try {
      const updatedTests = {
        ...stressTests,
        [testName]: content,
      };

      const { error } = await supabase
        .from('platform_settings')
        .upsert({
          setting_key: 'stress_tests',
          setting_value: updatedTests,
          description: 'Hyro Stress Test results content',
        }, {
          onConflict: 'setting_key'
        });

      if (error) throw error;
      setStressTests(updatedTests);
      setEditingStressTest(null);
      alert('Stress test saved successfully!');
    } catch (err: any) {
      console.error('Error saving stress test:', err);
      alert(`Failed to save stress test: ${err.message}`);
    }
  };

  const fetchTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const { data, error } = await supabase
        .from('listing_templates')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      setTemplates(data || []);
    } catch (err: any) {
      console.error('Error fetching templates:', err);
      alert('Failed to fetch templates');
    } finally {
      setLoadingTemplates(false);
    }
  };

  const handleCreateTemplate = async () => {
    try {
      const { error } = await supabase
        .from('listing_templates')
        .insert({
          name: newTemplate.name,
          content: newTemplate.content,
          display_order: newTemplate.display_order,
          is_active: newTemplate.is_active,
          created_by: user?.id,
        });

      if (error) throw error;
      await fetchTemplates();
      setNewTemplate({ name: '', content: '', display_order: 0, is_active: true });
      setShowTemplatesModal(false);
      alert('Template created successfully!');
    } catch (err: any) {
      console.error('Error creating template:', err);
      alert(`Failed to create template: ${err.message}`);
    }
  };

  const handleUpdateTemplate = async (templateId: string) => {
    try {
      const { error } = await supabase
        .from('listing_templates')
        .update({
          name: editingTemplate.name,
          content: editingTemplate.content,
          display_order: editingTemplate.display_order,
          is_active: editingTemplate.is_active,
        })
        .eq('id', templateId);

      if (error) throw error;
      await fetchTemplates();
      setEditingTemplate(null);
      alert('Template updated successfully!');
    } catch (err: any) {
      console.error('Error updating template:', err);
      alert(`Failed to update template: ${err.message}`);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      const { error } = await supabase
        .from('listing_templates')
        .delete()
        .eq('id', templateId);

      if (error) throw error;
      await fetchTemplates();
      alert('Template deleted successfully!');
    } catch (err: any) {
      console.error('Error deleting template:', err);
      alert(`Failed to delete template: ${err.message}`);
    }
  };

  const fetchTestimonials = async () => {
    setLoadingTestimonials(true);
    try {
      const { data, error } = await supabase
        .from('testimonials')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      setTestimonials(data || []);
    } catch (err: any) {
      console.error('Error fetching testimonials:', err);
      alert('Failed to fetch testimonials');
    } finally {
      setLoadingTestimonials(false);
    }
  };

  const handleCreateTestimonial = async () => {
    try {
      const { error } = await supabase
        .from('testimonials')
        .insert({
          name: newTestimonial.name,
          role: newTestimonial.role,
          message: newTestimonial.message,
          avatar: newTestimonial.avatar || null,
          display_order: newTestimonial.display_order,
          is_active: newTestimonial.is_active,
          created_by: user?.id,
        });

      if (error) throw error;
      await fetchTestimonials();
      setNewTestimonial({ name: '', role: '', message: '', avatar: '', display_order: 0, is_active: true });
      alert('Testimonial created successfully!');
    } catch (err: any) {
      console.error('Error creating testimonial:', err);
      alert(`Failed to create testimonial: ${err.message}`);
    }
  };

  const handleUpdateTestimonial = async (testimonialId: string) => {
    try {
      const { error } = await supabase
        .from('testimonials')
        .update({
          name: editingTestimonial.name,
          role: editingTestimonial.role,
          message: editingTestimonial.message,
          avatar: editingTestimonial.avatar || null,
          display_order: editingTestimonial.display_order,
          is_active: editingTestimonial.is_active,
        })
        .eq('id', testimonialId);

      if (error) throw error;
      await fetchTestimonials();
      setEditingTestimonial(null);
      alert('Testimonial updated successfully!');
    } catch (err: any) {
      console.error('Error updating testimonial:', err);
      alert(`Failed to update testimonial: ${err.message}`);
    }
  };

  const handleDeleteTestimonial = async (testimonialId: string) => {
    if (!confirm('Are you sure you want to delete this testimonial?')) return;
    try {
      const { error } = await supabase
        .from('testimonials')
        .delete()
        .eq('id', testimonialId);

      if (error) throw error;
      await fetchTestimonials();
      alert('Testimonial deleted successfully!');
    } catch (err: any) {
      console.error('Error deleting testimonial:', err);
      alert(`Failed to delete testimonial: ${err.message}`);
    }
  };

  const fetchFaqs = async () => {
    setLoadingFaqs(true);
    try {
      const { data, error } = await supabase
        .from('faq')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      setFaqs(data || []);
    } catch (err: any) {
      console.error('Error fetching FAQs:', err);
      alert('Failed to fetch FAQs');
    } finally {
      setLoadingFaqs(false);
    }
  };

  const handleCreateFaq = async () => {
    try {
      const { error } = await supabase
        .from('faq')
        .insert({
          question: newFaq.question,
          answer: newFaq.answer,
          display_order: newFaq.display_order,
          is_active: newFaq.is_active,
          created_by: user?.id,
        });

      if (error) throw error;
      await fetchFaqs();
      setNewFaq({ question: '', answer: '', display_order: 0, is_active: true });
      alert('FAQ created successfully!');
    } catch (err: any) {
      console.error('Error creating FAQ:', err);
      alert(`Failed to create FAQ: ${err.message}`);
    }
  };

  const handleUpdateFaq = async (faqId: string) => {
    try {
      const { error } = await supabase
        .from('faq')
        .update({
          question: editingFaq.question,
          answer: editingFaq.answer,
          display_order: editingFaq.display_order,
          is_active: editingFaq.is_active,
        })
        .eq('id', faqId);

      if (error) throw error;
      await fetchFaqs();
      setEditingFaq(null);
      alert('FAQ updated successfully!');
    } catch (err: any) {
      console.error('Error updating FAQ:', err);
      alert(`Failed to update FAQ: ${err.message}`);
    }
  };

  const handleDeleteFaq = async (faqId: string) => {
    if (!confirm('Are you sure you want to delete this FAQ?')) return;
    try {
      const { error } = await supabase
        .from('faq')
        .delete()
        .eq('id', faqId);

      if (error) throw error;
      await fetchFaqs();
      alert('FAQ deleted successfully!');
    } catch (err: any) {
      console.error('Error deleting FAQ:', err);
      alert(`Failed to delete FAQ: ${err.message}`);
    }
  };

  const handleCreateNews = async () => {
    try {
      let imageUrl = newNews.image_url;

      // Upload image if provided
      if (newsImageFile) {
        setUploadingNewsImage(true);
        const fileExt = newsImageFile.name.split('.').pop();
        const fileName = `investor-news/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('listing-images')
          .upload(fileName, newsImageFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('listing-images')
          .getPublicUrl(fileName);

        imageUrl = publicUrl;
        setUploadingNewsImage(false);
      }

      const newsData: any = {
        title: newNews.title,
        content: newNews.content || (newNews.html_content ? newNews.html_content.replace(/<[^>]*>/g, '').substring(0, 200) : ''),
        html_content: newNews.html_content || newNews.content || null,
        image_url: imageUrl || null,
        is_published: newNews.is_published,
        published_at: newNews.is_published && newNews.published_at ? newNews.published_at : null,
        created_by: user!.id,
      };

      const { error } = await supabase.from('investor_news').insert(newsData);

      if (error) throw error;

      alert('News item created successfully');
      setShowCreateNews(false);
      setNewNews({
        title: '',
        content: '',
        html_content: '',
        image_url: '',
        is_published: false,
        published_at: '',
      });
      setNewsImageFile(null);
      fetchInvestorNews();
    } catch (err: any) {
      console.error('Error creating news:', err);
      alert(`Failed to create news: ${err.message}`);
    } finally {
      setUploadingNewsImage(false);
    }
  };

  const handleUpdateNews = async () => {
    if (!editingNews) return;

    try {
      let imageUrl = editingNews.image_url;

      // Upload new image if provided
      if (newsImageFile) {
        setUploadingNewsImage(true);
        const fileExt = newsImageFile.name.split('.').pop();
        const fileName = `investor-news/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('listing-images')
          .upload(fileName, newsImageFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('listing-images')
          .getPublicUrl(fileName);

        imageUrl = publicUrl;
        setUploadingNewsImage(false);
      }

      const { error } = await supabase
        .from('investor_news')
        .update({
          title: editingNews.title,
          content: editingNews.content,
          image_url: imageUrl,
          is_published: editingNews.is_published,
          published_at: editingNews.is_published && editingNews.published_at ? editingNews.published_at : null,
        })
        .eq('id', editingNews.id);

      if (error) throw error;

      alert('News item updated successfully');
      setEditingNews(null);
      setNewsImageFile(null);
      fetchInvestorNews();
    } catch (err: any) {
      console.error('Error updating news:', err);
      alert(`Failed to update news: ${err.message}`);
    } finally {
      setUploadingNewsImage(false);
    }
  };

  const handleDeleteNews = async (newsId: string) => {
    if (!confirm('Are you sure you want to delete this news item?')) return;

    try {
      const { error } = await supabase
        .from('investor_news')
        .delete()
        .eq('id', newsId);

      if (error) throw error;

      alert('News item deleted successfully');
      fetchInvestorNews();
    } catch (err: any) {
      console.error('Error deleting news:', err);
      alert(`Failed to delete news: ${err.message}`);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    if (!confirm('Are you sure you want to delete this listing? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('listings')
        .delete()
        .eq('id', listingId);

      if (error) throw error;

      alert('Listing deleted successfully');
      fetchListings();
    } catch (error: any) {
      console.error('Error deleting listing:', error);
      alert(`Failed to delete listing: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleUpdateListingStatus = async (listingId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('listings')
        .update({ status: newStatus })
        .eq('id', listingId);

      if (error) throw error;

      alert(`Listing status updated to ${newStatus}`);
      fetchListings();
    } catch (error: any) {
      console.error('Error updating listing status:', error);
      alert(`Failed to update listing status: ${error?.message || 'Unknown error'}`);
    }
  };

  const getFilteredListings = () => {
    if (!listingsSearchQuery.trim()) return listings;

    const query = listingsSearchQuery.toLowerCase().trim();
    
    return listings.filter(listing => {
      // Search by listing ID (exact match or partial)
      if (listing.id.toLowerCase().includes(query)) return true;
      
      // Search by title
      if (listing.title?.toLowerCase().includes(query)) return true;
      
      // Search by vendor name (business_name, company_name, or full_name)
      const owner = listing.owner;
      if (owner) {
        if (owner.business_name?.toLowerCase().includes(query)) return true;
        if (owner.company_name?.toLowerCase().includes(query)) return true;
        if (owner.full_name?.toLowerCase().includes(query)) return true;
        if (owner.email?.toLowerCase().includes(query)) return true;
      }
      
      return false;
    });
  };

  const fetchAccreditations = async () => {
    try {
      const { data, error } = await supabase
        .from('accreditations')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching accreditations:', error);
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          alert('The accreditations table does not exist. Please run the migration file:\nsupabase/migrations/20250115000000_create_accreditations_system.sql\n\nOr run the SQL in your Supabase SQL editor.');
        }
        return;
      }

      setAccreditations(data || []);
    } catch (error) {
      console.error('Error in fetchAccreditations:', error);
    }
  };

  const fetchPendingApprovals = async () => {
    try {
      const { data, error } = await supabase
        .from('vendor_accreditations')
        .select(`
          *,
          vendor:profiles!vendor_accreditations_vendor_id_fkey(id, full_name, company_name, business_name, email),
          accreditation:accreditations(id, name, description, icon_url, icon_name)
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching pending approvals:', error);
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          alert('The vendor_accreditations table does not exist. Please run the migration file:\nsupabase/migrations/20250115000000_create_accreditations_system.sql\n\nOr run the SQL in your Supabase SQL editor.');
        }
        return;
      }

      setPendingApprovals(data || []);
    } catch (error) {
      console.error('Error in fetchPendingApprovals:', error);
    }
  };

  const fetchPendingInsuranceCertificates = async () => {
    try {
      const { data, error } = await supabase
        .from('insurance_certificates')
        .select(`
          *,
          user:profiles!insurance_certificates_user_id_fkey(id, full_name, company_name, business_name, email)
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching pending insurance certificates:', error);
        return;
      }

      setPendingInsuranceCertificates(data || []);
    } catch (error) {
      console.error('Error in fetchPendingInsuranceCertificates:', error);
    }
  };

  const fetchCategoriesForInsurance = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (err: any) {
      console.error('Error fetching categories:', err);
    }
  };

  const fetchOutstandingTasks = async () => {
    try {
      // Fetch pending approvals count (accreditations + insurance certificates)
      const { count: pendingApprovalsCount } = await supabase
        .from('vendor_accreditations')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');
      
      const { count: pendingInsuranceCount } = await supabase
        .from('insurance_certificates')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      // Fetch unread messages count (all unread messages in the system)
      const { count: unreadMessagesCount } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('read', false);

      // Fetch flagged content count (pending flagged items)
      const { count: flaggedContentCount } = await supabase
        .from('flagged_content')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      // Fetch pending bookings count (bookings awaiting approval/action)
      const { count: pendingBookingsCount } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      setOutstandingTasks({
        pendingApprovals: (pendingApprovalsCount || 0) + (pendingInsuranceCount || 0),
        unreadMessages: unreadMessagesCount || 0,
        flaggedContent: flaggedContentCount || 0,
        pendingBookings: pendingBookingsCount || 0,
      });
    } catch (error) {
      console.error('Error fetching outstanding tasks:', error);
    }
  };

  const handleCreateAccreditation = async () => {
    try {
      setUploadingIcon(true);
      let iconUrl = newAccreditation.icon_url.trim() || null;

      // Upload icon file if provided
      if (iconFile && user) {
        const fileExt = iconFile.name.split('.').pop();
        const fileName = `accreditations/${Date.now()}-${newAccreditation.name.toLowerCase().replace(/\s+/g, '-')}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('business-assets')
          .upload(fileName, iconFile);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('business-assets')
          .getPublicUrl(fileName);

        iconUrl = publicUrl;
      }

      // Debug: Verify user is master admin before insert
      if (user) {
        const { data: profileCheck } = await supabase
          .from('profiles')
          .select('is_master_admin')
          .eq('id', user.id)
          .single();
        
        console.log('Profile check for master admin:', profileCheck);
        if (!profileCheck?.is_master_admin) {
          throw new Error('User is not a master admin. Cannot create accreditations.');
        }
      }

      // Try the insert
      const { data, error } = await supabase
        .from('accreditations')
        .insert({
          name: newAccreditation.name.trim(),
          description: newAccreditation.description.trim() || null,
          icon_url: iconUrl,
          icon_name: newAccreditation.icon_name.trim() || null,
          available_for: newAccreditation.available_for,
          created_by: user?.id || null,
        })
        .select();

      if (error) {
        console.error('Accreditation insert error:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Error details:', error.details);
        console.error('Error hint:', error.hint);
        throw error;
      }

      setShowCreateAccreditation(false);
      setNewAccreditation({ name: '', description: '', icon_url: '', icon_name: '', available_for: ['corporate', 'pro'] });
      setIconFile(null);
      fetchAccreditations();
      alert('Accreditation created successfully!');
    } catch (error: any) {
      console.error('Error creating accreditation:', error);
      alert(`Failed to create accreditation: ${error?.message || 'Unknown error'}`);
    } finally {
      setUploadingIcon(false);
    }
  };

  const handleApproveAccreditation = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('vendor_accreditations')
        .update({
          status: 'approved',
          approved_by: user?.id,
          approved_at: new Date().toISOString(),
        })
        .eq('id', requestId);

      if (error) throw error;

      fetchPendingApprovals();
      alert('Accreditation approved successfully!');
    } catch (error: any) {
      console.error('Error approving accreditation:', error);
      alert(`Failed to approve accreditation: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleDenyAccreditation = async (requestId: string, reason: string) => {
    if (!reason.trim()) {
      alert('Please provide a reason for denial');
      return;
    }

    try {
      const { error } = await supabase
        .from('vendor_accreditations')
        .update({
          status: 'denied',
          denied_reason: reason,
          approved_by: user?.id,
        })
        .eq('id', requestId);

      if (error) throw error;

      fetchPendingApprovals();
      alert('Accreditation denied');
    } catch (error: any) {
      console.error('Error denying accreditation:', error);
      alert(`Failed to deny accreditation: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleApproveInsurance = async (certificateId: string, categoryIds: string[]) => {
    try {
      const { error } = await supabase
        .from('insurance_certificates')
        .update({
          status: 'approved',
          category_coverage: categoryIds,
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', certificateId);

      if (error) throw error;

      fetchPendingInsuranceCertificates();
      setViewingInsurance(null);
      setSelectedCategories([]);
      alert('Insurance certificate approved successfully!');
    } catch (error: any) {
      console.error('Error approving insurance certificate:', error);
      alert(`Failed to approve insurance certificate: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleDenyInsurance = async (certificateId: string, reason: string) => {
    if (!reason.trim()) {
      alert('Please provide a reason for denial');
      return;
    }

    try {
      const { error } = await supabase
        .from('insurance_certificates')
        .update({
          status: 'denied',
          denied_reason: reason,
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', certificateId);

      if (error) throw error;

      fetchPendingInsuranceCertificates();
      setViewingInsurance(null);
      alert('Insurance certificate denied');
    } catch (error: any) {
      console.error('Error denying insurance certificate:', error);
      alert(`Failed to deny insurance certificate: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleCreateVacancy = async (vacancyData: Omit<Vacancy, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      // Clean up the data - remove empty strings and convert to null
      const cleanedData = {
        title: vacancyData.title.trim(),
        description: vacancyData.description.trim(),
        location: vacancyData.location.trim(),
        department: vacancyData.department?.trim() || null,
        employment_type: vacancyData.employment_type || 'full-time',
        salary_range: vacancyData.salary_range?.trim() || null,
        requirements: vacancyData.requirements?.trim() || null,
        responsibilities: vacancyData.responsibilities?.trim() || null,
        application_deadline: vacancyData.application_deadline || null,
        status: vacancyData.status || 'active',
        created_by: user?.id || null,
      };

      const { data, error } = await supabase
        .from('vacancies')
        .insert(cleanedData)
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      console.log('Vacancy created successfully:', data);
      fetchVacancies();
      // Return success - don't close modal here, let onSave handle it
      return true;
    } catch (error: any) {
      console.error('Error creating vacancy:', error);
      const errorMessage = error?.message || error?.error_description || 'Unknown error occurred';
      alert(`Failed to create vacancy: ${errorMessage}\n\nPlease check:\n1. The vacancies table exists in your database\n2. You have admin permissions\n3. All required fields are filled`);
      // Throw error to prevent modal from closing
      throw error;
    }
  };

  const handleUpdateVacancy = async (vacancyData: Vacancy) => {
    try {
      const { error } = await supabase
        .from('vacancies')
        .update({
          ...vacancyData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', vacancyData.id);

      if (error) throw error;

      setEditingVacancy(null);
      fetchVacancies();
    } catch (error) {
      console.error('Error updating vacancy:', error);
      alert('Failed to update vacancy');
    }
  };

  const handleDeleteVacancy = async (vacancyId: string) => {
    if (!confirm('Are you sure you want to delete this vacancy?')) return;

    try {
      const { error } = await supabase
        .from('vacancies')
        .delete()
        .eq('id', vacancyId);

      if (error) throw error;

      fetchVacancies();
    } catch (error) {
      console.error('Error deleting vacancy:', error);
      alert('Failed to delete vacancy');
    }
  };

  const fetchApplications = async (vacancyId: string) => {
    setLoadingApplications(true);
    try {
      const { data, error } = await supabase
        .from('applications')
        .select('*')
        .eq('vacancy_id', vacancyId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setApplications(data || []);
    } catch (error) {
      console.error('Error fetching applications:', error);
      alert('Failed to fetch applications');
    } finally {
      setLoadingApplications(false);
    }
  };

  const handleViewApplications = (vacancy: Vacancy) => {
    setViewingApplications(vacancy);
    fetchApplications(vacancy.id);
  };

  const handleUpdateApplicationStatus = async (applicationId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('applications')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', applicationId);

      if (error) throw error;

      if (viewingApplications) {
        fetchApplications(viewingApplications.id);
      }
    } catch (error) {
      console.error('Error updating application status:', error);
      alert('Failed to update application status');
    }
  };

  const handleCreateUser = async () => {
    try {
      // Note: supabase.auth.admin methods require service role key
      // This will only work if called from an Edge Function with service role
      // For now, we'll use the regular signUp method which creates the user
      // and let the database trigger create the profile
      
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newUser.email,
        password: newUser.password,
        options: {
          data: {
            full_name: newUser.full_name,
            business_name: newUser.business_name,
            phone: newUser.phone,
            is_admin: newUser.is_admin,
          }
        }
      });

      if (authError) {
        console.error('Auth error:', authError);
        throw new Error(authError.message || 'Failed to create user account');
      }

      if (!authData?.user) {
        throw new Error('User account was not created');
      }

      // Update profile with additional fields
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: newUser.full_name,
          business_name: newUser.business_name || null,
          phone: newUser.phone || null,
          is_admin: newUser.is_admin,
        })
        .eq('id', authData.user.id);

      if (profileError) {
        console.error('Profile error:', profileError);
        // Don't throw - profile might be created by trigger
        console.warn('Profile update failed, but user was created. Profile may be updated by database trigger.');
      }

      setShowCreateUser(false);
      setNewUser({ email: '', password: '', full_name: '', business_name: '', phone: '', is_admin: false });
      fetchUsers();
      alert('User created successfully! They will need to verify their email.');
    } catch (error: any) {
      console.error('Error creating user:', error);
      alert(`Failed to create user: ${error?.message || 'Unknown error'}\n\nNote: User creation requires proper authentication setup.`);
    }
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: editingUser.full_name,
          business_name: editingUser.business_name || null,
          phone: editingUser.phone || null,
          is_admin: editingUser.is_admin,
          account_type: editingUser.account_type,
          parent_account_id: editingUser.parent_account_id || null,
        })
        .eq('id', editingUser.id);

      if (error) throw error;

      setEditingUser(null);
      fetchUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      alert('Failed to update user');
    }
  };

  const handleDeleteUser = async (userId: string, userEmail?: string) => {
    // Double confirmation for destructive action
    const confirmMessage = `Are you absolutely sure you want to COMPLETELY DELETE this user account?\n\nThis will permanently delete:\n- User profile\n- All bookings (as renter and owner)\n- All listings\n- All messages\n- All reviews\n- All related data\n- Auth account\n\nThis action CANNOT be undone!\n\nType "DELETE" to confirm:`;
    
    const userConfirmation = prompt(confirmMessage);
    if (userConfirmation !== 'DELETE') {
      return;
    }

    // Final confirmation
    if (!confirm(`Final confirmation: Delete user ${userEmail || userId}?\n\nThis is your last chance to cancel.`)) {
      return;
    }

    try {
      setLoading(true);
      
      // Try calling the Edge Function first
      try {
        const { data, error } = await supabase.functions.invoke('delete-user-completely', {
          body: { 
            userId: userId,
            email: userEmail 
          }
        });

        if (error) {
          console.warn('Edge Function error, trying database function directly:', error);
          throw error; // Will fall through to database function fallback
        }

        if (data?.success) {
          alert(`User account ${userEmail || userId} has been completely deleted.`);
          fetchUsers();
          return;
        } else if (data?.error) {
          throw new Error(data.error);
        }
      } catch (edgeFunctionError: any) {
        console.warn('Edge Function failed, using database function fallback:', edgeFunctionError);
        
        // Fallback: Use database function directly (deletes from public tables only)
        // Note: Auth user deletion will need to be done manually via Supabase Dashboard
        const { error: dbError } = await supabase.rpc('delete_user_account_completely', {
          p_user_id: userId
        });

        if (dbError) {
          console.error('Database function error:', dbError);
          throw new Error(`Failed to delete user: ${dbError.message}\n\nNote: You may need to manually delete the auth user from Supabase Dashboard → Authentication → Users`);
        }

        // Database function succeeded - show message about auth user
        alert(`User data deleted successfully!\n\nNote: The auth user account still exists and needs to be deleted manually:\n1. Go to Supabase Dashboard\n2. Navigate to Authentication → Users\n3. Find and delete user: ${userEmail || userId}\n\nOr deploy the Edge Function for complete deletion.`);
        fetchUsers();
        return;
      }
    } catch (error: any) {
      console.error('Error deleting user:', error);
      alert(`Failed to delete user: ${error?.message || 'Unknown error'}\n\nPlease check:\n1. Edge Function is deployed: supabase functions deploy delete-user-completely\n2. Migration is run: 20251230000007_create_delete_user_function.sql\n3. Check browser console for details.`);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredUsers = () => {
    if (!searchQuery) return users;
    const query = searchQuery.toLowerCase();
    return users.filter(u =>
      u.email.toLowerCase().includes(query) ||
      u.full_name?.toLowerCase().includes(query) ||
      u.business_name?.toLowerCase().includes(query)
    );
  };

  const getFilteredBookings = () => {
    if (!searchQuery) return bookings;
    const query = searchQuery.toLowerCase();
    return bookings.filter(b =>
      b.id.toLowerCase().includes(query) ||
      b.listing?.title?.toLowerCase().includes(query) ||
      b.renter?.email?.toLowerCase().includes(query) ||
      b.owner?.email?.toLowerCase().includes(query) ||
      b.status?.toLowerCase().includes(query)
    );
  };

  // Check if user has admin access (master admin or regular admin)
  const hasAdminAccess = isMasterAdmin || (profile?.is_admin && !isMasterAdmin);

  if (!user || !profile || !hasAdminAccess) {
    return null;
  }

  const totalTasks = outstandingTasks.pendingApprovals + outstandingTasks.unreadMessages + outstandingTasks.flaggedContent + outstandingTasks.pendingBookings;

  return (
    <div className="min-h-screen bg-slate-50 py-4 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-4 gap-4">
            <div className="flex-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">Master Admin CRM</h1>
              <p className="text-sm sm:text-base text-slate-600">Complete control over users, bookings, and platform finances</p>
            </div>
            
            {/* Outstanding Tasks Box */}
            {totalTasks > 0 && (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-200 rounded-xl p-3 sm:p-4 shadow-sm w-full sm:min-w-[280px] sm:w-auto">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-amber-900 flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Outstanding Tasks
                  </h3>
                  <span className="bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                    {totalTasks}
                  </span>
                </div>
                <div className="space-y-2">
                  {outstandingTasks.pendingApprovals > 0 && (
                    <button
                      onClick={() => setActiveTab('pending-approvals')}
                      className="w-full flex items-center justify-between p-2 bg-white rounded-lg hover:bg-amber-50 transition-colors text-left group"
                    >
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-600" />
                        <span className="text-sm text-slate-700">Pending Approvals</span>
                      </div>
                      <span className="bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full group-hover:bg-amber-600">
                        {outstandingTasks.pendingApprovals}
                      </span>
                    </button>
                  )}
                  {outstandingTasks.unreadMessages > 0 && (
                    <button
                      onClick={() => setActiveTab('communication')}
                      className="w-full flex items-center justify-between p-2 bg-white rounded-lg hover:bg-amber-50 transition-colors text-left group"
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-blue-600" />
                        <span className="text-sm text-slate-700">Unread Messages</span>
                      </div>
                      <span className="bg-blue-500 text-white text-xs font-bold px-2 py-0.5 rounded-full group-hover:bg-blue-600">
                        {outstandingTasks.unreadMessages}
                      </span>
                    </button>
                  )}
                  {outstandingTasks.flaggedContent > 0 && (
                    <button
                      onClick={() => setActiveTab('moderation')}
                      className="w-full flex items-center justify-between p-2 bg-white rounded-lg hover:bg-amber-50 transition-colors text-left group"
                    >
                      <div className="flex items-center gap-2">
                        <Flag className="w-4 h-4 text-red-600" />
                        <span className="text-sm text-slate-700">Flagged Content</span>
                      </div>
                      <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full group-hover:bg-red-600">
                        {outstandingTasks.flaggedContent}
                      </span>
                    </button>
                  )}
                  {outstandingTasks.pendingBookings > 0 && (
                    <button
                      onClick={() => setActiveTab('bookings')}
                      className="w-full flex items-center justify-between p-2 bg-white rounded-lg hover:bg-amber-50 transition-colors text-left group"
                    >
                      <div className="flex items-center gap-2">
                        <ShoppingCart className="w-4 h-4 text-green-600" />
                        <span className="text-sm text-slate-700">Pending Bookings</span>
                      </div>
                      <span className="bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full group-hover:bg-green-600">
                        {outstandingTasks.pendingBookings}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile: Swipe Navigation */}
        <div className="md:hidden mb-4">
          {activeTab === 'list' ? (
            // Tab List View
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50">
                <h2 className="text-lg font-bold text-slate-900">Admin Settings</h2>
              </div>
              <div className="flex flex-col">
                {[
                  { id: 'monitoring', label: 'Monitoring', icon: Activity },
                  { id: 'users', label: 'Users', icon: Users },
                  { id: 'bookings', label: 'Bookings', icon: ShoppingCart },
                  { id: 'finances', label: 'Finances', icon: DollarSign },
                  { id: 'activity', label: 'Activity', icon: Activity },
                  { id: 'moderation', label: 'Moderation', icon: Flag },
                  { id: 'security', label: 'Security', icon: Shield },
                  { id: 'communication', label: 'Communication', icon: MessageSquare },
                  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                  { id: 'configuration', label: 'Config', icon: Settings },
                  { id: 'corporate', label: 'Corporate', icon: Building2 },
                  { id: 'discounts', label: 'Discounts', icon: Tag },
                  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
                  { id: 'vacancies', label: 'Vacancies', icon: Briefcase },
                  { id: 'accreditations', label: 'Accreditations', icon: Award },
                  { id: 'pending-approvals', label: 'Pending Approvals', icon: FileText },
                  { id: 'commission', label: 'Commission', icon: DollarSign },
                  { id: 'certifications', label: 'Certifications', icon: FileText },
                  { id: 'listings', label: 'Listings', icon: Package },
                  { id: 'social-media', label: 'Social Media', icon: Share2 },
                  { id: 'investor-news', label: 'Investor News', icon: TrendingUp },
                  { id: 'testimonials', label: 'Testimonials', icon: Star },
                  { id: 'faqs', label: 'FAQs', icon: HelpCircle },
                  { id: 'email-broadcast', label: 'Email Broadcast', icon: Mail },
                  { id: 'test-accounts', label: 'Test Accounts', icon: CheckCircle },
                  { id: 'additional-services', label: 'Additional Services', icon: Sparkles },
                  ...(isMasterAdmin ? [
                    { id: 'admin-users', label: 'Admin Users', icon: UserCog },
                    { id: 'onboarding', label: 'Onboarding', icon: Upload },
                    { id: 'helpdesk', label: 'Helpdesk', icon: HelpCircle },
                  ] : []),
                ].filter(tab => canAccessTab(tab.id)).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className="w-full flex-shrink-0 px-4 py-4 text-sm font-medium transition-colors flex items-center gap-3 whitespace-nowrap text-slate-700 hover:text-slate-900 hover:bg-slate-50 border-b border-slate-100"
                    >
                      <Icon className="w-5 h-5 flex-shrink-0" />
                      <span>{tab.label}</span>
                      <ChevronRight className="w-4 h-4 ml-auto text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            // Individual Tab Content View with Back Button
            <div className="bg-white rounded-xl shadow-lg overflow-hidden animate-slide-in-right">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
                <button
                  onClick={() => setActiveTab('list')}
                  className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-5 h-5 text-slate-700 rotate-180" />
                </button>
                <h2 className="text-lg font-bold text-slate-900">
                  {[
                    { id: 'monitoring', label: 'Monitoring' },
                    { id: 'users', label: 'Users' },
                    { id: 'bookings', label: 'Bookings' },
                    { id: 'finances', label: 'Finances' },
                    { id: 'activity', label: 'Activity' },
                    { id: 'moderation', label: 'Moderation' },
                    { id: 'security', label: 'Security' },
                    { id: 'communication', label: 'Communication' },
                    { id: 'analytics', label: 'Analytics' },
                    { id: 'configuration', label: 'Config' },
                    { id: 'corporate', label: 'Corporate' },
                    { id: 'discounts', label: 'Discounts' },
                    { id: 'maintenance', label: 'Maintenance' },
                    { id: 'vacancies', label: 'Vacancies' },
                    { id: 'accreditations', label: 'Accreditations' },
                    { id: 'pending-approvals', label: 'Pending Approvals' },
                    { id: 'commission', label: 'Commission' },
                    { id: 'certifications', label: 'Certifications' },
                    { id: 'listings', label: 'Listings' },
                    { id: 'social-media', label: 'Social Media' },
                    { id: 'investor-news', label: 'Investor News' },
                    { id: 'testimonials', label: 'Testimonials' },
                    { id: 'faqs', label: 'FAQs' },
                    { id: 'email-broadcast', label: 'Email Broadcast' },
                    { id: 'additional-services', label: 'Additional Services' },
                    ...(isMasterAdmin ? [
                      { id: 'admin-users', label: 'Admin Users' },
                      { id: 'onboarding', label: 'Onboarding' },
                      { id: 'helpdesk', label: 'Helpdesk' },
                    ] : []),
                  ].find(t => t.id === activeTab)?.label || 'Admin Settings'}
                </h2>
              </div>
            </div>
          )}
        </div>

        {/* Desktop: Tab Navigation - Scrollable on mobile */}
        <div className="hidden md:block mb-4 sm:mb-6 overflow-x-auto scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}>
          <div className="flex gap-2 pb-2 min-w-max sm:flex-wrap sm:min-w-0">
            {canAccessTab('monitoring') && <TabButton icon={<Activity className="w-4 h-4" />} label="Monitoring" tab="monitoring" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('users') && <TabButton icon={<Users className="w-4 h-4" />} label="Users" tab="users" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('bookings') && <TabButton icon={<ShoppingCart className="w-4 h-4" />} label="Bookings" tab="bookings" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('finances') && <TabButton icon={<DollarSign className="w-4 h-4" />} label="Finances" tab="finances" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('activity') && <TabButton icon={<Activity className="w-4 h-4" />} label="Activity" tab="activity" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('moderation') && <TabButton icon={<Flag className="w-4 h-4" />} label="Moderation" tab="moderation" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('security') && <TabButton icon={<Shield className="w-4 h-4" />} label="Security" tab="security" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('communication') && <TabButton icon={<MessageSquare className="w-4 h-4" />} label="Communication" tab="communication" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('analytics') && <TabButton icon={<BarChart3 className="w-4 h-4" />} label="Analytics" tab="analytics" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('configuration') && <TabButton icon={<Settings className="w-4 h-4" />} label="Config" tab="configuration" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('corporate') && <TabButton icon={<Building2 className="w-4 h-4" />} label="Corporate" tab="corporate" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('discounts') && <TabButton icon={<Tag className="w-4 h-4" />} label="Discounts" tab="discounts" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('maintenance') && <TabButton icon={<Wrench className="w-4 h-4" />} label="Maintenance" tab="maintenance" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('vacancies') && <TabButton icon={<Briefcase className="w-4 h-4" />} label="Vacancies" tab="vacancies" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('accreditations') && <TabButton icon={<Award className="w-4 h-4" />} label="Accreditations" tab="accreditations" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('pending-approvals') && <TabButton icon={<FileText className="w-4 h-4" />} label="Pending Approvals" tab="pending-approvals" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('commission') && <TabButton icon={<DollarSign className="w-4 h-4" />} label="Commission" tab="commission" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('certifications') && <TabButton icon={<FileText className="w-4 h-4" />} label="Certifications" tab="certifications" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('listings') && <TabButton icon={<Package className="w-4 h-4" />} label="Listings" tab="listings" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('social-media') && <TabButton icon={<Share2 className="w-4 h-4" />} label="Social Media" tab="social-media" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('investor-news') && <TabButton icon={<TrendingUp className="w-4 h-4" />} label="Investor News" tab="investor-news" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('testimonials') && <TabButton icon={<Star className="w-4 h-4" />} label="Testimonials" tab="testimonials" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('faqs') && <TabButton icon={<HelpCircle className="w-4 h-4" />} label="FAQs" tab="faqs" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('email-broadcast') && <TabButton icon={<Mail className="w-4 h-4" />} label="Email Broadcast" tab="email-broadcast" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('test-accounts') && <TabButton icon={<CheckCircle className="w-4 h-4" />} label="Test Accounts" tab="test-accounts" activeTab={activeTab} onClick={setActiveTab} />}
            {canAccessTab('additional-services') && <TabButton icon={<Sparkles className="w-4 h-4" />} label="Additional Services" tab="additional-services" activeTab={activeTab} onClick={setActiveTab} />}
            {isMasterAdmin && (
              <>
                <TabButton icon={<UserCog className="w-4 h-4" />} label="Admin Users" tab="admin-users" activeTab={activeTab} onClick={setActiveTab} />
                <TabButton icon={<Upload className="w-4 h-4" />} label="Onboarding" tab="onboarding" activeTab={activeTab} onClick={setActiveTab} />
                <TabButton icon={<HelpCircle className="w-4 h-4" />} label="Helpdesk" tab="helpdesk" activeTab={activeTab} onClick={setActiveTab} />
              </>
            )}
          </div>
        </div>

        {/* Content Area - Hide when showing list on mobile */}
        <div className={activeTab === 'list' ? 'md:block hidden' : ''}>
        {activeTab === 'welcome' && !isMasterAdmin && (
          <div className="bg-white rounded-xl shadow-sm p-6 sm:p-8 md:p-12">
            <div className="max-w-4xl mx-auto">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-4">
                Welcome {profile?.full_name || profile?.business_name || 'Admin'}, Let's get started.
              </h1>
              <p className="text-slate-600 mb-8 text-base sm:text-lg">
                Select a tab below to access the features available to you.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {allowedTabs.map(tabId => {
                  const tab = allTabs.find(t => t.id === tabId);
                  if (!tab) return null;
                  
                  // Get icon for each tab
                  const getTabIcon = (id: string) => {
                    const iconMap: Record<string, React.ReactNode> = {
                      'users': <Users className="w-5 h-5" />,
                      'bookings': <ShoppingCart className="w-5 h-5" />,
                      'finances': <DollarSign className="w-5 h-5" />,
                      'activity': <Activity className="w-5 h-5" />,
                      'moderation': <Flag className="w-5 h-5" />,
                      'security': <Shield className="w-5 h-5" />,
                      'communication': <MessageSquare className="w-5 h-5" />,
                      'analytics': <BarChart3 className="w-5 h-5" />,
                      'configuration': <Settings className="w-5 h-5" />,
                      'corporate': <Building2 className="w-5 h-5" />,
                      'discounts': <Tag className="w-5 h-5" />,
                      'maintenance': <Wrench className="w-5 h-5" />,
                      'vacancies': <Briefcase className="w-5 h-5" />,
                      'accreditations': <Award className="w-5 h-5" />,
                      'pending-approvals': <FileText className="w-5 h-5" />,
                      'commission': <DollarSign className="w-5 h-5" />,
                      'certifications': <FileText className="w-5 h-5" />,
                      'listings': <Package className="w-5 h-5" />,
                      'social-media': <Share2 className="w-5 h-5" />,
                      'investor-news': <TrendingUp className="w-5 h-5" />,
                      'testimonials': <Star className="w-5 h-5" />,
                      'faqs': <HelpCircle className="w-5 h-5" />,
                      'email-broadcast': <Mail className="w-5 h-5" />,
                      'test-accounts': <CheckCircle className="w-5 h-5" />,
                      'additional-services': <Sparkles className="w-5 h-5" />,
                      'helpdesk': <HelpCircle className="w-5 h-5" />,
                    };
                    return iconMap[id] || <Activity className="w-5 h-5" />;
                  };
                  
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className="flex flex-col items-center gap-3 p-4 sm:p-6 bg-slate-50 hover:bg-blue-50 border-2 border-transparent hover:border-blue-300 rounded-xl transition-all text-left group"
                    >
                      <div className="text-blue-600 group-hover:text-blue-700">
                        {getTabIcon(tab.id)}
                      </div>
                      <span className="text-sm sm:text-base font-semibold text-slate-900 text-center">
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              
              {allowedTabs.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-slate-600">No tabs available. Please contact your administrator to assign permissions.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'monitoring' && isMasterAdmin && (
          <SystemMonitoring />
        )}

        {activeTab === 'users' && (isMasterAdmin || allowedTabs.includes('users') || canAccessTab('users')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 mb-4">
                <div className="relative flex-1 w-full sm:mr-4">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <button
                  onClick={() => setShowCreateUser(true)}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="hidden sm:inline">Create User</span>
                  <span className="sm:hidden">Create</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Total Users: {users.length}
              </p>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <p className="text-slate-600">Loading users...</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {getFilteredUsers().map(user => (
                  <div key={user.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                            {user.full_name || 'No Name'}
                          </h3>
                          {user.is_master_admin && (
                            <span className="px-2 sm:px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 flex-shrink-0">
                              Master Admin
                            </span>
                          )}
                          {user.is_admin && !user.is_master_admin && (
                            <span className="px-2 sm:px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 flex-shrink-0">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 truncate">{user.email}</p>
                        {user.business_name && (
                          <p className="text-xs sm:text-sm text-slate-600 truncate">{user.business_name}</p>
                        )}
                        <p className="text-xs text-slate-500 mt-2 break-words">
                          Account Type: {user.account_type} | Created: {new Date(user.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => setEditingUser(user)}
                          className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        {!user.is_master_admin && (
                          <button
                            onClick={() => handleDeleteUser(user.id, user.email)}
                            className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={loading}
                            title="Completely delete user account and all related data"
                          >
                            <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bookings' && (isMasterAdmin || allowedTabs.includes('bookings') || canAccessTab('bookings')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search bookings..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {loading ? (
              <div className="text-center py-8 sm:py-12">
                <p className="text-sm sm:text-base text-slate-600">Loading bookings...</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {getFilteredBookings().map(booking => (
                  <div key={booking.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                    <div className="mb-3 sm:mb-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words flex-1">
                          {booking.listing?.title || 'Unknown Listing'}
                        </h3>
                        <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-1 rounded flex-shrink-0">
                          {booking.id.substring(0, 8)}...
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600">
                        {new Date(booking.start_date).toLocaleDateString()} - {new Date(booking.end_date).toLocaleDateString()}
                      </p>
                      <p className="text-xs sm:text-sm text-green-600 font-medium mt-1">Fee: £{booking.platform_fee_amount || 0}</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-600">
                      <p className="break-words"><span className="font-medium">Booking ID:</span> <span className="font-mono">{booking.id}</span></p>
                      <p className="break-words"><span className="font-medium">Renter:</span> {booking.renter?.email || 'N/A'}</p>
                      <p className="break-words"><span className="font-medium">Owner:</span> {booking.owner?.email || 'N/A'}</p>
                      <p><span className="font-medium">Start:</span> {new Date(booking.start_date).toLocaleDateString()}</p>
                      <p><span className="font-medium">End:</span> {new Date(booking.end_date).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'finances' && (isMasterAdmin || allowedTabs.includes('finances') || canAccessTab('finances')) && (
          <FinancialOversight />
        )}

        {activeTab === 'activity' && (isMasterAdmin || allowedTabs.includes('activity') || canAccessTab('activity')) && (
          <UserActivityLogs />
        )}

        {activeTab === 'moderation' && (isMasterAdmin || allowedTabs.includes('moderation') || canAccessTab('moderation')) && (
          <ContentModeration />
        )}

        {activeTab === 'security' && (isMasterAdmin || allowedTabs.includes('security') || canAccessTab('security')) && (
          <SecurityCompliance />
        )}

        {activeTab === 'communication' && (isMasterAdmin || allowedTabs.includes('communication') || canAccessTab('communication')) && (
          <CommunicationOversight />
        )}

        {activeTab === 'email-broadcast' && (isMasterAdmin || allowedTabs.includes('email-broadcast') || canAccessTab('email-broadcast')) && (
          <EmailBroadcastManager />
        )}

        {activeTab === 'additional-services' && (isMasterAdmin || allowedTabs.includes('additional-services') || canAccessTab('additional-services')) && (
          <AdditionalServicesSettingsComponent />
        )}

        {activeTab === 'admin-users' && isMasterAdmin && (
          <AdminUsersManagementComponent />
        )}

        {activeTab === 'onboarding' && isMasterAdmin && (
          <OnboardingComponent />
        )}

        {activeTab === 'helpdesk' && (isMasterAdmin || allowedTabs.includes('helpdesk') || canAccessTab('helpdesk')) && (
          <HelpdeskManager />
        )}

        {activeTab === 'test-accounts' && (isMasterAdmin || allowedTabs.includes('test-accounts') || canAccessTab('test-accounts')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search users..."
                  value={testAccountsSearchQuery}
                  onChange={(e) => setTestAccountsSearchQuery(e.target.value)}
                  className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <p className="text-xs sm:text-sm text-slate-600 mt-4">
                Total Users: {testAccounts.length} | Test Accounts: {testAccounts.filter(u => u.is_test_account).length}
              </p>
            </div>

            {loadingTestAccounts ? (
              <div className="text-center py-12">
                <p className="text-slate-600">Loading users...</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {getFilteredTestAccounts().map(user => (
                  <div key={user.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                            {user.full_name || 'No Name'}
                          </h3>
                          {user.is_test_account && (
                            <span className="px-2 sm:px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 flex-shrink-0">
                              Test Account
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 truncate">{user.email}</p>
                        {user.business_name && (
                          <p className="text-xs sm:text-sm text-slate-600 truncate">{user.business_name}</p>
                        )}
                        <p className="text-xs text-slate-500 mt-2 break-words">
                          Account Type: {user.account_type} | Created: {new Date(user.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={user.is_test_account || false}
                            onChange={() => toggleTestAccount(user.id, user.is_test_account || false)}
                            className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-slate-700">
                            {user.is_test_account ? 'Test Account' : 'Mark as Test'}
                          </span>
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
                {getFilteredTestAccounts().length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-slate-600">No users found</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'analytics' && (isMasterAdmin || allowedTabs.includes('analytics') || canAccessTab('analytics')) && (
          <AnalyticsReporting />
        )}

        {activeTab === 'configuration' && (isMasterAdmin || allowedTabs.includes('configuration') || canAccessTab('configuration')) && (
          <PlatformConfiguration />
        )}

        {activeTab === 'corporate' && (isMasterAdmin || allowedTabs.includes('corporate') || canAccessTab('corporate')) && (
          <CorporateAccountManagement />
        )}

        {activeTab === 'discounts' && (isMasterAdmin || allowedTabs.includes('discounts') || canAccessTab('discounts')) && (
          <DiscountCodeManager />
        )}

        {activeTab === 'maintenance' && (isMasterAdmin || allowedTabs.includes('maintenance') || canAccessTab('maintenance')) && (
          <MaintenanceOperations />
        )}

        {activeTab === 'accreditations' && (isMasterAdmin || allowedTabs.includes('accreditations') || canAccessTab('accreditations')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Manage Accreditations</h2>
                <button
                  onClick={() => setShowCreateAccreditation(true)}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  <Award className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="hidden sm:inline">Create Accreditation</span>
                  <span className="sm:hidden">Create</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Total Accreditations: {accreditations.length} | Active: {accreditations.filter(a => a.is_active).length}
              </p>
            </div>

            {loading ? (
              <div className="text-center py-8 sm:py-12">
                <p className="text-sm sm:text-base text-slate-600">Loading accreditations...</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {accreditations.map(acc => (
                  <div key={acc.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-start gap-3 mb-2">
                          {acc.icon_url ? (
                            <img src={acc.icon_url} alt={acc.name} className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-contain flex-shrink-0" />
                          ) : (
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                              <Award className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words">{acc.name}</h3>
                              <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                                acc.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                              }`}>
                                {acc.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            {acc.description && (
                              <p className="text-xs sm:text-sm text-slate-600 mt-1 break-words">{acc.description}</p>
                            )}
                          </div>
                        </div>
                        <div className="mt-3">
                          <p className="text-xs text-slate-500 break-words">
                            Available for: {acc.available_for?.join(', ') || 'corporate, pro'}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            Created: {new Date(acc.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => setEditingAccreditation(acc)}
                          className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm('Are you sure you want to delete this accreditation?')) {
                              const { error } = await supabase
                                .from('accreditations')
                                .delete()
                                .eq('id', acc.id);
                              if (error) {
                                alert('Failed to delete accreditation');
                              } else {
                                fetchAccreditations();
                              }
                            }
                          }}
                          className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'pending-approvals' && (isMasterAdmin || allowedTabs.includes('pending-approvals') || canAccessTab('pending-approvals')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Pending Approvals</h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-2">
                Accreditations: {pendingApprovals.length} | Insurance Certificates: {pendingInsuranceCertificates.length}
              </p>
            </div>

            {loading ? (
              <div className="text-center py-8 sm:py-12">
                <p className="text-sm sm:text-base text-slate-600">Loading pending approvals...</p>
              </div>
            ) : pendingApprovals.length === 0 && pendingInsuranceCertificates.length === 0 ? (
              <div className="text-center py-8 sm:py-12 bg-white rounded-xl shadow-sm">
                <FileText className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-sm sm:text-base text-slate-600">No pending approvals</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {/* Accreditations */}
                {pendingApprovals.map(approval => {
                  const vendor = approval.vendor;
                  const accreditation = approval.accreditation;
                  return (
                    <div key={approval.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-start gap-3 mb-2">
                            {accreditation?.icon_url ? (
                              <img src={accreditation.icon_url} alt={accreditation.name} className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-contain flex-shrink-0" />
                            ) : (
                              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                                <Award className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words">
                                {accreditation?.name || 'Unknown Accreditation'}
                              </h3>
                              <p className="text-xs sm:text-sm text-slate-600 break-words">
                                Vendor: {vendor?.company_name || vendor?.business_name || vendor?.full_name || 'Unknown'}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">
                                Requested: {new Date(approval.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          {approval.certification_file_url && (
                            <div className="mt-3">
                              <button
                                onClick={() => setViewingApproval(approval)}
                                className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-xs sm:text-sm"
                              >
                                <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                                View Certification File
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => handleApproveAccreditation(approval.id)}
                            className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <CheckCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Approve</span>
                          </button>
                          <button
                            onClick={() => {
                              const reason = prompt('Please provide a reason for denial:');
                              if (reason) {
                                handleDenyAccreditation(approval.id, reason);
                              }
                            }}
                            className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <XCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Deny</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                
                {/* Insurance Certificates */}
                {pendingInsuranceCertificates.map(cert => {
                  const certUser = cert.user;
                  return (
                    <div key={cert.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6 border-l-4 border-blue-500">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-start gap-3 mb-2">
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                              <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words">
                                {cert.certificate_name}
                              </h3>
                              <p className="text-xs sm:text-sm text-slate-600 break-words">
                                User: {certUser?.company_name || certUser?.business_name || certUser?.full_name || 'Unknown'}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">
                                Valid: {new Date(cert.start_date).toLocaleDateString()} - {new Date(cert.expiry_date).toLocaleDateString()}
                              </p>
                              <p className="text-xs text-slate-500">
                                Submitted: {new Date(cert.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          {cert.certificate_file_url && (
                            <div className="mt-3">
                              <button
                                onClick={() => {
                                  setViewingInsurance(cert);
                                  setSelectedCategories(cert.category_coverage || []);
                                }}
                                className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-xs sm:text-sm"
                              >
                                <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                                View Certificate & Approve
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => {
                              setViewingInsurance(cert);
                              setSelectedCategories(cert.category_coverage || []);
                            }}
                            className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <CheckCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Review</span>
                          </button>
                          <button
                            onClick={() => {
                              const reason = prompt('Please provide a reason for denial:');
                              if (reason) {
                                handleDenyInsurance(cert.id, reason);
                              }
                            }}
                            className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <XCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Deny</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'vacancies' && (isMasterAdmin || allowedTabs.includes('vacancies') || canAccessTab('vacancies')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                <div className="relative flex-1 w-full sm:mr-4">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search vacancies..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowTemplatesModal(true)}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                  >
                    <LayoutTemplate className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="hidden sm:inline">Templates</span>
                    <span className="sm:hidden">Templates</span>
                  </button>
                  <button
                    onClick={() => setShowCreateVacancy(true)}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="hidden sm:inline">Create Vacancy</span>
                    <span className="sm:hidden">Create</span>
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Total Vacancies: {vacancies.length} | Active: {vacancies.filter(v => v.status === 'active').length}
              </p>
            </div>

            {loading ? (
              <div className="text-center py-8 sm:py-12">
                <p className="text-sm sm:text-base text-slate-600">Loading vacancies...</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {vacancies
                  .filter(v => !searchQuery || v.title.toLowerCase().includes(searchQuery.toLowerCase()) || v.location.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map(vacancy => (
                    <div key={vacancy.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words">
                              {vacancy.title}
                            </h3>
                            <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                              vacancy.status === 'active' ? 'bg-green-100 text-green-800' :
                              vacancy.status === 'closed' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {vacancy.status}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 mb-1 sm:mb-2 break-words">{vacancy.location}</p>
                          {vacancy.department && (
                            <p className="text-xs sm:text-sm text-slate-600 mb-1 sm:mb-2 break-words">Department: {vacancy.department}</p>
                          )}
                          {vacancy.employment_type && (
                            <p className="text-xs sm:text-sm text-slate-600 mb-1 sm:mb-2">Type: {vacancy.employment_type}</p>
                          )}
                          {vacancy.salary_range && (
                            <p className="text-xs sm:text-sm text-slate-600 mb-1 sm:mb-2">Salary: {vacancy.salary_range}</p>
                          )}
                          {vacancy.application_deadline && (
                            <p className="text-xs sm:text-sm text-slate-600 mb-1 sm:mb-2">
                              Deadline: {new Date(vacancy.application_deadline).toLocaleDateString()}
                            </p>
                          )}
                          <p className="text-xs text-slate-500 mt-2">
                            Created: {new Date(vacancy.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 flex-shrink-0">
                          <button
                            onClick={() => handleViewApplications(vacancy)}
                            className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <Users className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Applicants</span>
                          </button>
                          <button
                            onClick={() => setEditingVacancy(vacancy)}
                            className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Edit</span>
                          </button>
                          <button
                            onClick={() => handleDeleteVacancy(vacancy.id)}
                            className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                          >
                            <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'commission' && (isMasterAdmin || allowedTabs.includes('commission') || canAccessTab('commission')) && (
          <CommissionManagement />
        )}

        {activeTab === 'certifications' && (isMasterAdmin || allowedTabs.includes('certifications') || canAccessTab('certifications')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Manage Certifications</h2>
                <button
                  onClick={() => setShowCreateCertification(true)}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="hidden sm:inline">Add Certification</span>
                  <span className="sm:hidden">Add</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Total Certifications: {certifications.length} | Active: {certifications.filter(c => c.is_active).length}
              </p>
            </div>

            {loadingCertifications ? (
              <div className="text-center py-8 sm:py-12">
                <p className="text-sm sm:text-base text-slate-600">Loading certifications...</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {certifications.map(cert => (
                  <div key={cert.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words">{cert.name}</h3>
                            {cert.description && (
                              <p className="text-xs sm:text-sm text-slate-600 mt-1 break-words">{cert.description}</p>
                            )}
                          </div>
                          <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                            cert.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}>
                            {cert.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="mt-3">
                          <p className="text-xs text-slate-500">
                            Created: {new Date(cert.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => setEditingCertification(cert)}
                          className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm('Are you sure you want to delete this certification?')) {
                              const { error } = await supabase
                                .from('certifications')
                                .delete()
                                .eq('id', cert.id);
                              if (error) {
                                alert('Failed to delete certification');
                              } else {
                                fetchCertifications();
                              }
                            }
                          }}
                          className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Create/Edit Certification Modal */}
            {(showCreateCertification || editingCertification) && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
                <div className="bg-white rounded-xl p-4 sm:p-6 max-w-md w-full my-auto">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-slate-900">
                      {editingCertification ? 'Edit Certification' : 'Add Certification'}
                    </h3>
                    <button
                      onClick={() => {
                        setShowCreateCertification(false);
                        setEditingCertification(null);
                        setNewCertification({ name: '', description: '' });
                      }}
                      className="text-slate-500 hover:text-slate-700"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={editingCertification ? editingCertification.name : newCertification.name}
                        onChange={(e) => {
                          if (editingCertification) {
                            setEditingCertification({ ...editingCertification, name: e.target.value });
                          } else {
                            setNewCertification({ ...newCertification, name: e.target.value });
                          }
                        }}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="e.g., CSCS Card"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Description
                      </label>
                      <textarea
                        value={editingCertification ? editingCertification.description || '' : newCertification.description}
                        onChange={(e) => {
                          if (editingCertification) {
                            setEditingCertification({ ...editingCertification, description: e.target.value });
                          } else {
                            setNewCertification({ ...newCertification, description: e.target.value });
                          }
                        }}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Brief description of the certification"
                        rows={3}
                      />
                    </div>
                    {editingCertification && (
                      <div>
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={editingCertification.is_active !== false}
                            onChange={(e) => {
                              setEditingCertification({ ...editingCertification, is_active: e.target.checked });
                            }}
                            className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-slate-700">Active</span>
                        </label>
                        <p className="text-xs text-slate-500 mt-1">
                          Inactive certifications won't appear in the autocomplete for vendors
                        </p>
                      </div>
                    )}
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => {
                          setShowCreateCertification(false);
                          setEditingCertification(null);
                          setNewCertification({ name: '', description: '' });
                        }}
                        className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={async () => {
                          if (editingCertification) {
                            const { error } = await supabase
                              .from('certifications')
                              .update({
                                name: editingCertification.name,
                                description: editingCertification.description || null,
                              })
                              .eq('id', editingCertification.id);
                            if (error) {
                              alert('Failed to update certification');
                            } else {
                              fetchCertifications();
                              setEditingCertification(null);
                            }
                          } else {
                            if (!newCertification.name.trim()) {
                              alert('Please enter a certification name');
                              return;
                            }
                            const { error } = await supabase
                              .from('certifications')
                              .insert({
                                name: newCertification.name.trim(),
                                description: newCertification.description.trim() || null,
                                is_active: true,
                              });
                            if (error) {
                              alert('Failed to create certification');
                            } else {
                              fetchCertifications();
                              setShowCreateCertification(false);
                              setNewCertification({ name: '', description: '' });
                            }
                          }
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        {editingCertification ? 'Save' : 'Create'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'listings' && (isMasterAdmin || allowedTabs.includes('listings') || canAccessTab('listings')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Manage Listings</h2>
                <button
                  onClick={fetchListings}
                  className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base whitespace-nowrap"
                >
                  <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by listing ID, name, or vendor..."
                    value={listingsSearchQuery}
                    onChange={(e) => setListingsSearchQuery(e.target.value)}
                    className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Total Listings: {listings.length} | Showing: {getFilteredListings().length}
              </p>
            </div>

            {loadingListings ? (
              <div className="text-center py-8 sm:py-12">
                <p className="text-sm sm:text-base text-slate-600">Loading listings...</p>
              </div>
            ) : getFilteredListings().length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm p-8 sm:p-12 text-center">
                <p className="text-sm sm:text-base text-slate-600">No listings found</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:gap-4">
                {getFilteredListings().map(listing => (
                  <div key={listing.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                    <div className="mb-3 sm:mb-4">
                      <div className="flex flex-wrap items-start gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base sm:text-lg font-semibold text-slate-900 break-words">{listing.title}</h3>
                          <p className="text-xs text-slate-500 font-mono mt-1 break-all">ID: {listing.id}</p>
                        </div>
                        <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                          listing.status === 'active' ? 'bg-green-100 text-green-800' :
                          listing.status === 'inactive' ? 'bg-slate-100 text-slate-800' :
                          listing.status === 'maintenance' ? 'bg-amber-100 text-amber-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {listing.status || 'unknown'}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs sm:text-sm mb-3 line-clamp-2 break-words">
                        {listing.description}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs sm:text-sm text-slate-600">
                        <div className="break-words">
                          <span className="font-medium">Daily Rate:</span> £{Number(listing.daily_rate || 0).toFixed(2)}
                        </div>
                        <div className="break-words">
                          <span className="font-medium">Category:</span> {listing.category || 'N/A'}
                        </div>
                        <div className="break-words">
                          <span className="font-medium">Location:</span> {listing.location || 'N/A'}
                        </div>
                        <div className="break-words">
                          <span className="font-medium">Vendor:</span> {
                            listing.owner?.business_name || 
                            listing.owner?.company_name || 
                            listing.owner?.full_name || 
                            'Unknown'
                          }
                        </div>
                        <div>
                          <span className="font-medium">Created:</span> {new Date(listing.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-3 sm:pt-4 border-t border-slate-200">
                      <button
                        onClick={() => {
                          setViewingListing(listing);
                        }}
                        className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                      >
                        <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
                        <span className="hidden sm:inline">View</span>
                      </button>
                      <button
                        onClick={() => {
                          onNavigate('create-listing', listing.id);
                        }}
                        className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                      >
                        <Edit className="w-3 h-3 sm:w-4 sm:h-4" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      {listing.status === 'active' && (
                        <button
                          onClick={() => handleUpdateListingStatus(listing.id, 'inactive')}
                          className="px-3 sm:px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <XCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Deactivate</span>
                        </button>
                      )}
                      {listing.status === 'inactive' && (
                        <button
                          onClick={() => handleUpdateListingStatus(listing.id, 'active')}
                          className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <CheckCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Activate</span>
                        </button>
                      )}
                      {listing.status === 'maintenance' && (
                        <button
                          onClick={() => handleUpdateListingStatus(listing.id, 'active')}
                          className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                        >
                          <CheckCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Mark Active</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteListing(listing.id)}
                        className="px-3 sm:px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm"
                      >
                        <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                        <span className="hidden sm:inline">Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* View Listing Modal */}
            {viewingListing && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
                <div className="bg-white rounded-xl p-4 sm:p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto my-auto">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">Listing Details</h3>
                    <button
                      onClick={() => setViewingListing(null)}
                      className="text-slate-500 hover:text-slate-700 p-1"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">Listing ID</label>
                      <p className="text-xs sm:text-sm text-slate-900 font-mono bg-slate-50 p-2 rounded break-all">{viewingListing.id}</p>
                    </div>
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">Title</label>
                      <p className="text-xs sm:text-sm text-slate-900 break-words">{viewingListing.title}</p>
                    </div>
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">Description</label>
                      <p className="text-xs sm:text-sm text-slate-900 whitespace-pre-wrap break-words">{viewingListing.description}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Daily Rate</label>
                        <p className="text-sm text-slate-900">£{Number(viewingListing.daily_rate || 0).toFixed(2)}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                        <p className="text-sm text-slate-900">{viewingListing.category || 'N/A'}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                        <p className="text-sm text-slate-900">{viewingListing.status || 'N/A'}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                        <p className="text-sm text-slate-900">{viewingListing.location || 'N/A'}</p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Vendor</label>
                      <p className="text-sm text-slate-900">
                        {viewingListing.owner?.business_name || 
                         viewingListing.owner?.company_name || 
                         viewingListing.owner?.full_name || 
                         'Unknown'}
                      </p>
                      {viewingListing.owner?.email && (
                        <p className="text-xs text-slate-500 mt-1">{viewingListing.owner.email}</p>
                      )}
                    </div>
                    {viewingListing.images && Array.isArray(viewingListing.images) && viewingListing.images.length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Images</label>
                        <div className="grid grid-cols-3 gap-2">
                          {viewingListing.images.map((img: string, idx: number) => (
                            <img key={idx} src={img} alt={`${viewingListing.title} ${idx + 1}`} className="w-full h-32 object-cover rounded-lg" />
                          ))}
                        </div>
                      </div>
                    )}
                    {viewingListing.specifications && Object.keys(viewingListing.specifications).length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Specifications</label>
                        <pre className="text-xs text-slate-900 bg-slate-50 p-3 rounded overflow-auto">
                          {JSON.stringify(viewingListing.specifications, null, 2)}
                        </pre>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Created</label>
                        <p className="text-sm text-slate-900">{new Date(viewingListing.created_at).toLocaleString()}</p>
                      </div>
                      {viewingListing.updated_at && (
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Last Updated</label>
                          <p className="text-sm text-slate-900">{new Date(viewingListing.updated_at).toLocaleString()}</p>
                        </div>
                      )}
                    </div>
                  </div>
                    <div className="flex flex-col sm:flex-row gap-2 justify-end mt-4 sm:mt-6 pt-4 border-t border-slate-200">
                      <button
                        onClick={() => {
                          setViewingListing(null);
                          onNavigate('create-listing', viewingListing.id);
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                      >
                        <Edit className="w-4 h-4" />
                        Edit Listing
                      </button>
                      <button
                        onClick={() => setViewingListing(null)}
                        className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 text-sm sm:text-base"
                      >
                        Close
                      </button>
                    </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'social-media' && (isMasterAdmin || allowedTabs.includes('social-media') || canAccessTab('social-media')) && (
          <SocialMediaManager />
        )}

        {activeTab === 'investor-news' && (isMasterAdmin || allowedTabs.includes('investor-news') || canAccessTab('investor-news')) && (
          <div>
            {/* Sub-tabs */}
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex gap-2 border-b border-slate-200 mb-4">
                <button
                  onClick={() => setInvestorNewsSubTab('news')}
                  className={`px-4 py-2 font-medium transition-colors ${
                    investorNewsSubTab === 'news'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Investor News
                </button>
                <button
                  onClick={() => setInvestorNewsSubTab('stress-tests')}
                  className={`px-4 py-2 font-medium transition-colors ${
                    investorNewsSubTab === 'stress-tests'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stress Tests
                </button>
              </div>
            </div>

            {investorNewsSubTab === 'news' && (
              <div>
                <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">Investor News Management</h2>
                <button
                  onClick={() => {
                    setShowCreateNews(true);
                    setEditingNews(null);
                    setNewNews({
                      title: '',
                      content: '',
                      html_content: '',
                      image_url: '',
                      is_published: false,
                      published_at: '',
                    });
                    setNewsImageFile(null);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  <span>Create News</span>
                </button>
              </div>
            </div>

            {showCreateNews && (
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
                <h3 className="text-lg font-bold text-slate-900 mb-4">Create News Item</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Title</label>
                    <input
                      type="text"
                      value={newNews.title}
                      onChange={(e) => setNewNews({ ...newNews, title: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      placeholder="News title"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Content</label>
                    <textarea
                      value={newNews.content}
                      onChange={(e) => setNewNews({ ...newNews, content: e.target.value })}
                      rows={6}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      placeholder="News content"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Image URL (or upload)</label>
                    <input
                      type="url"
                      value={newNews.image_url}
                      onChange={(e) => setNewNews({ ...newNews, image_url: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 mb-2"
                      placeholder="https://example.com/image.jpg"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewsImageFile(e.target.files?.[0] || null)}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={newNews.is_published}
                        onChange={(e) => setNewNews({ ...newNews, is_published: e.target.checked })}
                        className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                      />
                      <span className="ml-2 text-sm text-slate-700">Publish immediately</span>
                    </label>
                  </div>
                  {newNews.is_published && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Published Date</label>
                      <input
                        type="datetime-local"
                        value={newNews.published_at}
                        onChange={(e) => setNewNews({ ...newNews, published_at: e.target.value })}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button
                      onClick={handleCreateNews}
                      disabled={uploadingNewsImage || !newNews.title || !newNews.content}
                      className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {uploadingNewsImage ? 'Uploading...' : 'Create'}
                    </button>
                    <button
                      onClick={() => {
                        setShowCreateNews(false);
                        setNewNews({
                          title: '',
                          content: '',
                          html_content: '',
                          image_url: '',
                          is_published: false,
                          published_at: '',
                        });
                        setNewsImageFile(null);
                      }}
                      className="px-6 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {editingNews && (
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
                <h3 className="text-lg font-bold text-slate-900 mb-4">Edit News Item</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Title</label>
                    <input
                      type="text"
                      value={editingNews.title}
                      onChange={(e) => setEditingNews({ ...editingNews, title: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Content (Rich Text)</label>
                    <RichTextEditor
                      value={editingNews.html_content || editingNews.content || ''}
                      onChange={(value) => setEditingNews({ ...editingNews, html_content: value, content: value.replace(/<[^>]*>/g, '').substring(0, 200) })}
                      placeholder="Enter news content with formatting..."
                    />
                    <p className="text-xs text-slate-500 mt-2">Use the toolbar to format text, add images, links, and colors</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Image URL (or upload new)</label>
                    <input
                      type="url"
                      value={editingNews.image_url || ''}
                      onChange={(e) => setEditingNews({ ...editingNews, image_url: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 mb-2"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewsImageFile(e.target.files?.[0] || null)}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={editingNews.is_published}
                        onChange={(e) => setEditingNews({ ...editingNews, is_published: e.target.checked })}
                        className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                      />
                      <span className="ml-2 text-sm text-slate-700">Published</span>
                    </label>
                  </div>
                  {editingNews.is_published && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Published Date</label>
                      <input
                        type="datetime-local"
                        value={editingNews.published_at ? new Date(editingNews.published_at).toISOString().slice(0, 16) : ''}
                        onChange={(e) => setEditingNews({ ...editingNews, published_at: e.target.value })}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button
                      onClick={handleUpdateNews}
                      disabled={uploadingNewsImage || !editingNews.title || !editingNews.content}
                      className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {uploadingNewsImage ? 'Uploading...' : 'Update'}
                    </button>
                    <button
                      onClick={() => {
                        setEditingNews(null);
                        setNewsImageFile(null);
                      }}
                      className="px-6 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {loadingInvestorNews ? (
              <div className="text-center py-12">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Title</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Published</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Created</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {investorNews.map((news) => (
                        <tr key={news.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{news.title}</div>
                            <div className="text-sm text-slate-500 line-clamp-1">{news.content.substring(0, 60)}...</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                              news.is_published ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-800'
                            }`}>
                              {news.is_published ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-600">
                            {news.published_at ? new Date(news.published_at).toLocaleDateString() : '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-600">
                            {new Date(news.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => {
                                  setEditingNews(news);
                                  setShowCreateNews(false);
                                  setNewsImageFile(null);
                                }}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteNews(news.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {investorNews.length === 0 && (
                    <div className="text-center py-12 text-slate-500">
                      No news items yet. Create your first one!
                    </div>
                  )}
                </div>
              </div>
            )}
              </div>
            )}

            {investorNewsSubTab === 'stress-tests' && (
              <div>
                <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">Hyro Stress Test Management</h2>
                  <p className="text-sm text-slate-600">Edit the content for each stress test. Changes are saved automatically.</p>
                </div>

                {loadingStressTests ? (
                  <div className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {(['overview', 'browse', 'availability', 'booking'] as const).map((testName) => (
                      <div key={testName} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-bold text-slate-900 capitalize">
                            {testName.charAt(0).toUpperCase() + testName.slice(1)} Stress Test
                          </h3>
                          {editingStressTest === testName && (
                            <span className="text-xs text-blue-600 font-medium">Editing...</span>
                          )}
                        </div>
                        {editingStressTest === testName ? (
                          <div className="space-y-4">
                            <RichTextEditor
                              value={stressTests[testName] || ''}
                              onChange={(value) => {
                                setStressTests({ ...stressTests, [testName]: value });
                              }}
                              placeholder={`Enter ${testName} stress test results with formatting...`}
                            />
                            <p className="text-xs text-slate-500">Use the toolbar to format text, add images, links, emojis, and colors</p>
                            <div className="flex gap-3">
                              <button
                                onClick={() => handleSaveStressTest(testName, stressTests[testName] || '')}
                                className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => {
                                  setEditingStressTest(null);
                                  fetchStressTests(); // Reset to saved values
                                }}
                                className="px-6 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            {stressTests[testName] ? (
                              <div 
                                className="prose prose-slate max-w-none mb-4 p-4 bg-slate-50 rounded-lg border border-slate-200"
                                dangerouslySetInnerHTML={{ __html: stressTests[testName] }}
                              />
                            ) : (
                              <p className="text-sm text-slate-400 italic mb-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                                No content yet. Click Edit to add stress test results.
                              </p>
                            )}
                            <button
                              onClick={() => setEditingStressTest(testName)}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2"
                            >
                              <Edit className="w-4 h-4" />
                              <span>{stressTests[testName] ? 'Edit' : 'Add Content'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'testimonials' && (isMasterAdmin || allowedTabs.includes('testimonials') || canAccessTab('testimonials')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Testimonials Management</h2>
                <button
                  onClick={() => {
                    setEditingTestimonial(null);
                    setNewTestimonial({ name: '', role: '', message: '', avatar: '', display_order: 0, is_active: true });
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <Star className="w-4 h-4" />
                  <span>Create Testimonial</span>
                </button>
              </div>
            </div>

            {loadingTestimonials ? (
              <div className="text-center py-8">
                <p className="text-slate-600">Loading testimonials...</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
                {editingTestimonial ? (
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-900">Edit Testimonial</h3>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={editingTestimonial.name}
                        onChange={(e) => setEditingTestimonial({ ...editingTestimonial, name: e.target.value })}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Role <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={editingTestimonial.role}
                        onChange={(e) => setEditingTestimonial({ ...editingTestimonial, role: e.target.value })}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Message <span className="text-red-500">*</span></label>
                      <textarea
                        value={editingTestimonial.message}
                        onChange={(e) => setEditingTestimonial({ ...editingTestimonial, message: e.target.value })}
                        rows={4}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Avatar URL</label>
                      <input
                        type="url"
                        value={editingTestimonial.avatar || ''}
                        onChange={(e) => setEditingTestimonial({ ...editingTestimonial, avatar: e.target.value })}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        placeholder="https://example.com/avatar.jpg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Display Order</label>
                        <input
                          type="number"
                          value={editingTestimonial.display_order}
                          onChange={(e) => setEditingTestimonial({ ...editingTestimonial, display_order: parseInt(e.target.value) || 0 })}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div className="flex items-center pt-6">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={editingTestimonial.is_active}
                            onChange={(e) => setEditingTestimonial({ ...editingTestimonial, is_active: e.target.checked })}
                            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                          />
                          <span className="ml-2 text-sm text-slate-700">Active</span>
                        </label>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleUpdateTestimonial(editingTestimonial.id)}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                      >
                        Update Testimonial
                      </button>
                      <button
                        onClick={() => setEditingTestimonial(null)}
                        className="px-6 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-4 mb-6">
                      <h3 className="text-lg font-bold text-slate-900">Create New Testimonial</h3>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
                        <input
                          type="text"
                          value={newTestimonial.name}
                          onChange={(e) => setNewTestimonial({ ...newTestimonial, name: e.target.value })}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Role <span className="text-red-500">*</span></label>
                        <input
                          type="text"
                          value={newTestimonial.role}
                          onChange={(e) => setNewTestimonial({ ...newTestimonial, role: e.target.value })}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Message <span className="text-red-500">*</span></label>
                        <textarea
                          value={newTestimonial.message}
                          onChange={(e) => setNewTestimonial({ ...newTestimonial, message: e.target.value })}
                          rows={4}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Avatar URL</label>
                        <input
                          type="url"
                          value={newTestimonial.avatar}
                          onChange={(e) => setNewTestimonial({ ...newTestimonial, avatar: e.target.value })}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                          placeholder="https://example.com/avatar.jpg"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Display Order</label>
                          <input
                            type="number"
                            value={newTestimonial.display_order}
                            onChange={(e) => setNewTestimonial({ ...newTestimonial, display_order: parseInt(e.target.value) || 0 })}
                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                          />
                        </div>
                        <div className="flex items-center pt-6">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={newTestimonial.is_active}
                              onChange={(e) => setNewTestimonial({ ...newTestimonial, is_active: e.target.checked })}
                              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                            />
                            <span className="ml-2 text-sm text-slate-700">Active</span>
                          </label>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={handleCreateTestimonial}
                          disabled={!newTestimonial.name || !newTestimonial.role || !newTestimonial.message}
                          className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
                        >
                          Create Testimonial
                        </button>
                        <button
                          onClick={() => setNewTestimonial({ name: '', role: '', message: '', avatar: '', display_order: 0, is_active: true })}
                          className="px-6 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 pt-6">
                      <h3 className="text-lg font-bold text-slate-900 mb-4">Existing Testimonials</h3>
                      {testimonials.length === 0 ? (
                        <p className="text-slate-600 text-center py-8">No testimonials yet. Create your first one above!</p>
                      ) : (
                        <div className="space-y-4">
                          {testimonials.map((testimonial) => (
                            <div key={testimonial.id} className="border border-slate-200 rounded-lg p-4">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-semibold text-slate-900">{testimonial.name}</h4>
                                    <span className="text-sm text-slate-600">({testimonial.role})</span>
                                    {testimonial.is_active ? (
                                      <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">Active</span>
                                    ) : (
                                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded-full">Inactive</span>
                                    )}
                                    <span className="text-xs text-slate-500">Order: {testimonial.display_order}</span>
                                  </div>
                                  <p className="text-sm text-slate-700 line-clamp-2">"{testimonial.message}"</p>
                                </div>
                                <div className="flex gap-2 ml-4">
                                  <button
                                    onClick={() => setEditingTestimonial({ ...testimonial })}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteTestimonial(testimonial.id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'faqs' && (isMasterAdmin || allowedTabs.includes('faqs') || canAccessTab('faqs')) && (
          <div>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">FAQs Management</h2>
                <button
                  onClick={() => {
                    setEditingFaq(null);
                    setNewFaq({ question: '', answer: '', display_order: 0, is_active: true });
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Create FAQ</span>
                </button>
              </div>
            </div>

            {loadingFaqs ? (
              <div className="text-center py-8">
                <p className="text-slate-600">Loading FAQs...</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
                {editingFaq ? (
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-900">Edit FAQ</h3>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Question <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={editingFaq.question}
                        onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Answer <span className="text-red-500">*</span></label>
                      <textarea
                        value={editingFaq.answer}
                        onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                        rows={6}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Display Order</label>
                        <input
                          type="number"
                          value={editingFaq.display_order}
                          onChange={(e) => setEditingFaq({ ...editingFaq, display_order: parseInt(e.target.value) || 0 })}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div className="flex items-center pt-6">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={editingFaq.is_active}
                            onChange={(e) => setEditingFaq({ ...editingFaq, is_active: e.target.checked })}
                            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                          />
                          <span className="ml-2 text-sm text-slate-700">Active</span>
                        </label>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleUpdateFaq(editingFaq.id)}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                      >
                        Update FAQ
                      </button>
                      <button
                        onClick={() => setEditingFaq(null)}
                        className="px-6 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-4 mb-6">
                      <h3 className="text-lg font-bold text-slate-900">Create New FAQ</h3>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Question <span className="text-red-500">*</span></label>
                        <input
                          type="text"
                          value={newFaq.question}
                          onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Answer <span className="text-red-500">*</span></label>
                        <textarea
                          value={newFaq.answer}
                          onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                          rows={6}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Display Order</label>
                          <input
                            type="number"
                            value={newFaq.display_order}
                            onChange={(e) => setNewFaq({ ...newFaq, display_order: parseInt(e.target.value) || 0 })}
                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                          />
                        </div>
                        <div className="flex items-center pt-6">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={newFaq.is_active}
                              onChange={(e) => setNewFaq({ ...newFaq, is_active: e.target.checked })}
                              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                            />
                            <span className="ml-2 text-sm text-slate-700">Active</span>
                          </label>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={handleCreateFaq}
                          disabled={!newFaq.question || !newFaq.answer}
                          className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
                        >
                          Create FAQ
                        </button>
                        <button
                          onClick={() => setNewFaq({ question: '', answer: '', display_order: 0, is_active: true })}
                          className="px-6 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 pt-6">
                      <h3 className="text-lg font-bold text-slate-900 mb-4">Existing FAQs</h3>
                      {faqs.length === 0 ? (
                        <p className="text-slate-600 text-center py-8">No FAQs yet. Create your first one above!</p>
                      ) : (
                        <div className="space-y-4">
                          {faqs.map((faq) => (
                            <div key={faq.id} className="border border-slate-200 rounded-lg p-4">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-semibold text-slate-900">{faq.question}</h4>
                                    {faq.is_active ? (
                                      <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">Active</span>
                                    ) : (
                                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded-full">Inactive</span>
                                    )}
                                    <span className="text-xs text-slate-500">Order: {faq.display_order}</span>
                                  </div>
                                  <p className="text-sm text-slate-700 line-clamp-2">{faq.answer}</p>
                                </div>
                                <div className="flex gap-2 ml-4">
                                  <button
                                    onClick={() => setEditingFaq({ ...faq })}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteFaq(faq.id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        </div>

        {/* Create User Modal */}
        {showCreateUser && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">Create User</h3>
                <button onClick={() => setShowCreateUser(false)} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
              <div className="space-y-3 sm:space-y-4">
                <input
                  type="email"
                  placeholder="Email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Full Name"
                  value={newUser.full_name}
                  onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Business Name (optional)"
                  value={newUser.business_name}
                  onChange={(e) => setNewUser({ ...newUser, business_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Phone (optional)"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newUser.is_admin}
                    onChange={(e) => setNewUser({ ...newUser, is_admin: e.target.checked })}
                  />
                  <span>Admin User</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={handleCreateUser}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm sm:text-base"
                  >
                    Create
                  </button>
                  <button
                    onClick={() => setShowCreateUser(false)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-sm sm:text-base"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit User Modal */}
        {editingUser && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">Edit User</h3>
                <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
              <div className="space-y-3 sm:space-y-4">
                <input
                  type="text"
                  placeholder="Full Name"
                  value={editingUser.full_name}
                  onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Business Name"
                  value={editingUser.business_name || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, business_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Phone"
                  value={editingUser.phone || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                />
                <select
                  value={editingUser.account_type}
                  onChange={(e) => setEditingUser({ ...editingUser, account_type: e.target.value as any })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="client">Client</option>
                  <option value="vendor">Vendor</option>
                  <option value="corporate">Corporate</option>
                  <option value="child">Child</option>
                </select>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingUser.is_admin}
                    onChange={(e) => setEditingUser({ ...editingUser, is_admin: e.target.checked })}
                  />
                  <span>Admin User</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={handleUpdateUser}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    <Save className="w-4 h-4" />
                    Save Changes
                  </button>
                  <button
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-sm sm:text-base"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create Vacancy Modal */}
        {showCreateVacancy && (
          <VacancyForm
            onSave={async (data) => {
              await handleCreateVacancy(data);
              // Only close if creation was successful (no error thrown)
              setShowCreateVacancy(false);
            }}
            onCancel={() => setShowCreateVacancy(false)}
          />
        )}

        {/* Edit Vacancy Modal */}
        {editingVacancy && (
          <VacancyForm
            vacancy={editingVacancy}
            onSave={async (data) => {
              await handleUpdateVacancy({ ...editingVacancy, ...data });
              setEditingVacancy(null);
            }}
            onCancel={() => setEditingVacancy(null)}
          />
        )}

        {/* Templates Modal */}
        {showTemplatesModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-4 sm:p-6 my-auto max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">Listing Templates</h3>
                <button onClick={() => {
                  setShowTemplatesModal(false);
                  setEditingTemplate(null);
                  setNewTemplate({ name: '', content: '', display_order: 0, is_active: true });
                }} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>

              {loadingTemplates ? (
                <div className="text-center py-8">
                  <p className="text-slate-600">Loading templates...</p>
                </div>
              ) : (
                <>
                  {/* Templates List */}
                  <div className="space-y-4 mb-6">
                    {templates.length === 0 ? (
                      <p className="text-slate-600 text-center py-8">No templates yet. Create your first template below.</p>
                    ) : (
                      templates.map((template) => (
                        <div key={template.id} className="border border-slate-200 rounded-lg p-4">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-semibold text-slate-900">{template.name}</h4>
                                {template.is_active ? (
                                  <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">Active</span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded-full">Inactive</span>
                                )}
                                <span className="text-xs text-slate-500">Order: {template.display_order}</span>
                              </div>
                              <p className="text-sm text-slate-600 whitespace-pre-wrap line-clamp-3">{template.content}</p>
                            </div>
                            <div className="flex gap-2 ml-4">
                              <button
                                onClick={() => setEditingTemplate({ ...template })}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteTemplate(template.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Create/Edit Form */}
                  <div className="border-t border-slate-200 pt-6">
                    <h4 className="text-lg font-semibold text-slate-900 mb-4">
                      {editingTemplate ? 'Edit Template' : 'Create New Template'}
                    </h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Template Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={editingTemplate ? editingTemplate.name : newTemplate.name}
                          onChange={(e) => {
                            if (editingTemplate) {
                              setEditingTemplate({ ...editingTemplate, name: e.target.value });
                            } else {
                              setNewTemplate({ ...newTemplate, name: e.target.value });
                            }
                          }}
                          placeholder="e.g., Why Hyro, Benefits"
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Content <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          value={editingTemplate ? editingTemplate.content : newTemplate.content}
                          onChange={(e) => {
                            if (editingTemplate) {
                              setEditingTemplate({ ...editingTemplate, content: e.target.value });
                            } else {
                              setNewTemplate({ ...newTemplate, content: e.target.value });
                            }
                          }}
                          rows={6}
                          placeholder="Enter the template content that will be added to every listing..."
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">
                            Display Order
                          </label>
                          <input
                            type="number"
                            value={editingTemplate ? editingTemplate.display_order : newTemplate.display_order}
                            onChange={(e) => {
                              const val = parseInt(e.target.value) || 0;
                              if (editingTemplate) {
                                setEditingTemplate({ ...editingTemplate, display_order: val });
                              } else {
                                setNewTemplate({ ...newTemplate, display_order: val });
                              }
                            }}
                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          />
                        </div>
                        <div className="flex items-center pt-6">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={editingTemplate ? editingTemplate.is_active : newTemplate.is_active}
                              onChange={(e) => {
                                if (editingTemplate) {
                                  setEditingTemplate({ ...editingTemplate, is_active: e.target.checked });
                                } else {
                                  setNewTemplate({ ...newTemplate, is_active: e.target.checked });
                                }
                              }}
                              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                            />
                            <span className="text-sm text-slate-700">Active</span>
                          </label>
                        </div>
                      </div>
                      <div className="flex gap-3 pt-4">
                        {editingTemplate ? (
                          <>
                            <button
                              onClick={() => handleUpdateTemplate(editingTemplate.id)}
                              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                            >
                              Update Template
                            </button>
                            <button
                              onClick={() => {
                                setEditingTemplate(null);
                                setNewTemplate({ name: '', content: '', display_order: 0, is_active: true });
                              }}
                              className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={handleCreateTemplate}
                              disabled={!newTemplate.name || !newTemplate.content}
                              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Create Template
                            </button>
                            <button
                              onClick={() => {
                                setNewTemplate({ name: '', content: '', display_order: 0, is_active: true });
                              }}
                              className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                            >
                              Clear
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Create Accreditation Modal */}
        {showCreateAccreditation && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4 sm:p-6 my-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">Create Accreditation</h3>
                <button onClick={() => setShowCreateAccreditation(false)} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
              <div className="space-y-3 sm:space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
                  <input
                    type="text"
                    value={newAccreditation.name}
                    onChange={(e) => setNewAccreditation({ ...newAccreditation, name: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    placeholder="e.g., ISO 9001, CHAS, Constructionline"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                  <textarea
                    value={newAccreditation.description}
                    onChange={(e) => setNewAccreditation({ ...newAccreditation, description: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    rows={3}
                    placeholder="Brief description of the accreditation"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Icon</label>
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setIconFile(file);
                          // Clear manual URL if file is selected
                          setNewAccreditation({ ...newAccreditation, icon_url: '' });
                        }
                      }}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                    {iconFile && (
                      <div className="mt-2">
                        <p className="text-xs text-slate-600 mb-1">Selected: {iconFile.name}</p>
                        <img
                          src={URL.createObjectURL(iconFile)}
                          alt="Preview"
                          className="w-20 h-20 object-contain border border-slate-200 rounded-lg p-1 bg-white"
                        />
                      </div>
                    )}
                    {!iconFile && (
                      <div className="text-xs text-slate-500">
                        Or enter a URL manually:
                        <input
                          type="text"
                          value={newAccreditation.icon_url}
                          onChange={(e) => setNewAccreditation({ ...newAccreditation, icon_url: e.target.value })}
                          className="w-full mt-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                          placeholder="https://example.com/icon.png"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Icon Name</label>
                  <input
                    type="text"
                    value={newAccreditation.icon_name}
                    onChange={(e) => setNewAccreditation({ ...newAccreditation, icon_name: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    placeholder="e.g., iso9001, chas, constructionline"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Available For</label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newAccreditation.available_for.includes('corporate')}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewAccreditation({ ...newAccreditation, available_for: [...newAccreditation.available_for, 'corporate'] });
                          } else {
                            setNewAccreditation({ ...newAccreditation, available_for: newAccreditation.available_for.filter(a => a !== 'corporate') });
                          }
                        }}
                      />
                      <span>Corporate Accounts</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newAccreditation.available_for.includes('pro')}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewAccreditation({ ...newAccreditation, available_for: [...newAccreditation.available_for, 'pro'] });
                          } else {
                            setNewAccreditation({ ...newAccreditation, available_for: newAccreditation.available_for.filter(a => a !== 'pro') });
                          }
                        }}
                      />
                      <span>Pro Accounts</span>
                    </label>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={handleCreateAccreditation}
                    disabled={uploadingIcon}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                  >
                    {uploadingIcon ? 'Uploading...' : 'Create'}
                  </button>
                  <button
                    onClick={() => {
                      setShowCreateAccreditation(false);
                      setIconFile(null);
                      setNewAccreditation({ name: '', description: '', icon_url: '', icon_name: '', available_for: ['corporate', 'pro'] });
                    }}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-sm sm:text-base"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View Approval File Modal */}
        {viewingApproval && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 my-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">Certification File</h3>
                <button onClick={() => setViewingApproval(null)} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
              <div className="space-y-3 sm:space-y-4">
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-1">Accreditation</p>
                  <p className="text-slate-900">{viewingApproval.accreditation?.name || 'Unknown'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-1">Vendor</p>
                  <p className="text-slate-900">
                    {viewingApproval.vendor?.company_name || viewingApproval.vendor?.business_name || viewingApproval.vendor?.full_name || 'Unknown'}
                  </p>
                </div>
                {viewingApproval.certification_file_url && (
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-700 mb-2">Certification Document</p>
                    <div className="overflow-x-auto">
                      <iframe
                        src={viewingApproval.certification_file_url}
                        className="w-full h-[400px] sm:h-[600px] border border-slate-200 rounded-lg"
                        title="Certification File"
                      />
                    </div>
                    <div className="mt-3 sm:mt-4">
                      <a
                        href={viewingApproval.certification_file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 underline break-all"
                      >
                        Open in new tab
                      </a>
                    </div>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
                  <button
                    onClick={() => {
                      handleApproveAccreditation(viewingApproval.id);
                      setViewingApproval(null);
                    }}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    onClick={() => {
                      const reason = prompt('Please provide a reason for denial:');
                      if (reason) {
                        handleDenyAccreditation(viewingApproval.id, reason);
                        setViewingApproval(null);
                      }
                    }}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    <XCircle className="w-4 h-4" />
                    Deny
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View Insurance Certificate Modal */}
        {viewingInsurance && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 my-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">Insurance Certificate</h3>
                <button onClick={() => {
                  setViewingInsurance(null);
                  setSelectedCategories([]);
                }} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
              <div className="space-y-3 sm:space-y-4">
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-1">Certificate Name</p>
                  <p className="text-slate-900">{viewingInsurance.certificate_name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-1">User</p>
                  <p className="text-slate-900">
                    {viewingInsurance.user?.company_name || viewingInsurance.user?.business_name || viewingInsurance.user?.full_name || 'Unknown'}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-700 mb-1">Start Date</p>
                    <p className="text-slate-900">{new Date(viewingInsurance.start_date).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-700 mb-1">Expiry Date</p>
                    <p className="text-slate-900">{new Date(viewingInsurance.expiry_date).toLocaleDateString()}</p>
                  </div>
                </div>
                {viewingInsurance.certificate_file_url && (
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-700 mb-2">Certificate Document</p>
                    <div className="overflow-x-auto">
                      <iframe
                        src={viewingInsurance.certificate_file_url}
                        className="w-full h-[400px] sm:h-[600px] border border-slate-200 rounded-lg"
                        title="Insurance Certificate File"
                      />
                    </div>
                    <div className="mt-3 sm:mt-4">
                      <a
                        href={viewingInsurance.certificate_file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 underline break-all"
                      >
                        Open in new tab
                      </a>
                    </div>
                  </div>
                )}
                
                {/* Category Selection */}
                <div className="border-t pt-4">
                  <p className="text-sm font-medium text-slate-700 mb-3">Select Categories This Insurance Covers</p>
                  <p className="text-xs text-slate-500 mb-3">
                    Select which equipment categories this insurance certificate covers. The green tick will only show for bookings in selected categories.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-60 overflow-y-auto border border-slate-200 rounded-lg p-3">
                    {categories.map(category => (
                      <label key={category.id} className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes(category.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCategories([...selectedCategories, category.id]);
                            } else {
                              setSelectedCategories(selectedCategories.filter(id => id !== category.id));
                            }
                          }}
                          className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                        />
                        <span className="text-sm text-slate-700">{category.name}</span>
                      </label>
                    ))}
                  </div>
                  {selectedCategories.length === 0 && (
                    <p className="text-xs text-amber-600 mt-2">⚠️ Please select at least one category</p>
                  )}
                </div>
                
                <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
                  <button
                    onClick={() => {
                      if (selectedCategories.length === 0) {
                        alert('Please select at least one category this insurance covers');
                        return;
                      }
                      handleApproveInsurance(viewingInsurance.id, selectedCategories);
                    }}
                    disabled={selectedCategories.length === 0}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    onClick={() => {
                      const reason = prompt('Please provide a reason for denial:');
                      if (reason) {
                        handleDenyInsurance(viewingInsurance.id, reason);
                        setViewingInsurance(null);
                        setSelectedCategories([]);
                      }
                    }}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    <XCircle className="w-4 h-4" />
                    Deny
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View Applications Modal */}
        {viewingApplications && (
          <ApplicationsViewer
            vacancy={viewingApplications}
            applications={applications}
            loading={loadingApplications}
            onUpdateStatus={handleUpdateApplicationStatus}
            onClose={() => {
              setViewingApplications(null);
              setApplications([]);
            }}
          />
        )}
      </div>
    </div>
  );
}

// Admin Users Management Component
function AdminUsersManagementComponent() {
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [tabSearchQuery, setTabSearchQuery] = useState('');
  const [editingUser, setEditingUser] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    jobTitle: '',
    contactNumber: '',
    email: '',
    password: '',
  });

  const allTabs = [
    { id: 'monitoring', label: 'Monitoring' },
    { id: 'users', label: 'Users' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'finances', label: 'Finances' },
    { id: 'activity', label: 'Activity' },
    { id: 'moderation', label: 'Moderation' },
    { id: 'security', label: 'Security' },
    { id: 'communication', label: 'Communication' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'configuration', label: 'Config' },
    { id: 'corporate', label: 'Corporate' },
    { id: 'discounts', label: 'Discounts' },
    { id: 'maintenance', label: 'Maintenance' },
    { id: 'vacancies', label: 'Vacancies' },
    { id: 'accreditations', label: 'Accreditations' },
    { id: 'pending-approvals', label: 'Pending Approvals' },
    { id: 'commission', label: 'Commission' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'listings', label: 'Listings' },
    { id: 'social-media', label: 'Social Media' },
    { id: 'investor-news', label: 'Investor News' },
    { id: 'testimonials', label: 'Testimonials' },
    { id: 'faqs', label: 'FAQs' },
    { id: 'email-broadcast', label: 'Email Broadcast' },
    { id: 'test-accounts', label: 'Test Accounts' },
    { id: 'additional-services', label: 'Additional Services' },
    { id: 'admin-users', label: 'Admin Users' },
    { id: 'onboarding', label: 'Onboarding' },
  ];

  useEffect(() => {
    fetchAdminUsers();
  }, []);

  const fetchAdminUsers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .or('is_admin.eq.true,is_master_admin.eq.true,account_type.eq.admin')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAdminUsers(data || []);
    } catch (error: any) {
      console.error('Error fetching admin users:', error);
      alert('Failed to fetch admin users');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePermissions = async (userId: string, permissions: string[]) => {
    try {
      setSaving(true);
      // If user doesn't have account_type='admin' yet, set it
      const userToUpdate = adminUsers.find(u => u.id === userId);
      const updateData: any = { admin_tab_permissions: permissions };
      
      // If this user should be an admin account type, set it
      if (userToUpdate && userToUpdate.account_type !== 'admin' && !userToUpdate.is_master_admin) {
        updateData.account_type = 'admin';
      }
      
      const { error } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', userId);

      if (error) throw error;
      await fetchAdminUsers();
      setEditingUser(null);
      alert('Permissions updated successfully!');
    } catch (error: any) {
      console.error('Error saving permissions:', error);
      alert('Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = adminUsers.filter(user =>
    user.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.business_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div>
      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">Admin Users Management</h2>
          <div className="flex flex-col sm:flex-row gap-3 flex-1 sm:flex-initial">
          <div className="relative flex-1 w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search admin users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            </div>
            <button
              onClick={() => setShowCreateUser(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base font-medium whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Create New User
            </button>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          Total Admin Users: {adminUsers.length} | Master Admins: {adminUsers.filter(u => u.is_master_admin).length} | Admin Accounts: {adminUsers.filter(u => u.account_type === 'admin').length} | Regular Admins: {adminUsers.filter(u => u.is_admin && !u.is_master_admin && u.account_type !== 'admin').length}
        </p>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <p className="text-slate-600">Loading admin users...</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-4">
          {filteredUsers.map(user => {
            const userPermissions = (user.admin_tab_permissions as string[]) || [];
            const isEditing = editingUser?.id === user.id;

            return (
              <div key={user.id} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                        {user.full_name || user.business_name || 'No Name'}
                      </h3>
                      {user.is_master_admin && (
                        <span className="px-2 sm:px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 flex-shrink-0">
                          Master Admin
                        </span>
                      )}
                      {(user.is_admin || user.account_type === 'admin') && !user.is_master_admin && (
                        <span className="px-2 sm:px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 flex-shrink-0">
                          {user.account_type === 'admin' ? 'Admin Account' : 'Admin'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 truncate">{user.email}</p>
                    {user.business_name && (
                      <p className="text-xs sm:text-sm text-slate-600 truncate">{user.business_name}</p>
                    )}
                    {!user.is_master_admin && (
                      <>
                      <p className="text-xs text-slate-500 mt-2">
                        Accessible Tabs: {userPermissions.length > 0 ? userPermissions.join(', ') : 'None'}
                        </p>
                        {user.account_type !== 'admin' && (
                          <p className="text-xs text-amber-600 mt-1">
                            Note: This user will be converted to Admin Account type when permissions are saved
                      </p>
                        )}
                      </>
                    )}
                  </div>
                  {!user.is_master_admin && (
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={() => setEditingUser(isEditing ? null : user)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base"
                      >
                        {isEditing ? 'Cancel' : 'Edit Permissions'}
                      </button>
                    </div>
                  )}
                </div>

                {isEditing && !user.is_master_admin && (
                  <div className="mt-4 pt-4 border-t border-slate-200">
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">Select Accessible Tabs:</h4>
                    <div className="mb-3">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search tabs..."
                          value={tabSearchQuery}
                          onChange={(e) => setTabSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto border border-slate-200 rounded-lg p-3">
                      {allTabs
                        .filter(tab => 
                          tabSearchQuery === '' || 
                          tab.label.toLowerCase().includes(tabSearchQuery.toLowerCase()) ||
                          tab.id.toLowerCase().includes(tabSearchQuery.toLowerCase())
                        )
                        .map(tab => {
                          // Use editingUser's permissions if available, otherwise fall back to userPermissions
                          const currentPermissions = editingUser?.admin_tab_permissions || userPermissions;
                          const isChecked = currentPermissions.includes(tab.id);
                        return (
                            <label 
                              key={tab.id} 
                              className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
                                isChecked 
                                  ? 'bg-blue-100 border-2 border-blue-500 font-semibold' 
                                  : 'hover:bg-slate-50 border-2 border-transparent'
                              }`}
                            >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                  const currentPerms = editingUser?.admin_tab_permissions || userPermissions;
                                const newPermissions = e.target.checked
                                    ? [...currentPerms, tab.id]
                                    : currentPerms.filter(p => p !== tab.id);
                                setEditingUser({ ...editingUser, admin_tab_permissions: newPermissions });
                              }}
                              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                            />
                              <span className={`text-sm ${isChecked ? 'text-blue-900' : 'text-slate-700'}`}>
                                {tab.label}
                                {isChecked && <span className="ml-1 text-blue-600">✓</span>}
                              </span>
                          </label>
                        );
                      })}
                    </div>
                    {tabSearchQuery && allTabs.filter(tab => 
                      tab.label.toLowerCase().includes(tabSearchQuery.toLowerCase()) ||
                      tab.id.toLowerCase().includes(tabSearchQuery.toLowerCase())
                    ).length === 0 && (
                      <p className="text-sm text-slate-500 mt-2 text-center">No tabs found matching "{tabSearchQuery}"</p>
                    )}
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={() => handleSavePermissions(user.id, editingUser.admin_tab_permissions || [])}
                        disabled={saving}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                      >
                        {saving ? 'Saving...' : 'Save Permissions'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create New User Modal */}
      {showCreateUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">Create New Admin User</h3>
              <button
                onClick={() => {
                  setShowCreateUser(false);
                  setNewUser({
                    firstName: '',
                    lastName: '',
                    jobTitle: '',
                    contactNumber: '',
                    email: '',
                    password: '',
                  });
                }}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (creatingUser) return;

                // Validate form
                if (!newUser.firstName || !newUser.lastName || !newUser.email || !newUser.password) {
                  alert('Please fill in all required fields');
                  return;
                }

                if (newUser.password.length < 6) {
                  alert('Password must be at least 6 characters long');
                  return;
                }

                try {
                  setCreatingUser(true);

                  // Call edge function to create admin user
                  const { data: sessionData } = await supabase.auth.getSession();
                  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
                  
                  const createResponse = await fetch(`${supabaseUrl}/functions/v1/create-admin-user`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${sessionData.session?.access_token || ''}`,
                    },
                    body: JSON.stringify({
                      email: newUser.email,
                      password: newUser.password,
                      firstName: newUser.firstName,
                      lastName: newUser.lastName,
                      contactNumber: newUser.contactNumber,
                      jobTitle: newUser.jobTitle,
                    }),
                  });

                  if (!createResponse.ok) {
                    const errorData = await createResponse.json().catch(() => ({ error: 'Unknown error' }));
                    throw new Error(errorData.error || 'Failed to create admin user');
                  }

                  const createData = await createResponse.json();
                  const userId = createData.userId;

                  // Send new hire email
                  try {
                    const emailResponse = await fetch(`${supabaseUrl}/functions/v1/send-new-hire-email`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${sessionData.session?.access_token || ''}`,
                      },
                      body: JSON.stringify({
                        userId: userId,
                        email: newUser.email,
                        firstName: newUser.firstName,
                      }),
                    });

                    if (!emailResponse.ok) {
                      const errorText = await emailResponse.text();
                      console.error('Failed to send new hire email:', errorText);
                      // Don't fail the whole operation if email fails
                    }
                  } catch (emailError) {
                    console.error('Error sending new hire email:', emailError);
                    // Don't fail the whole operation if email fails
                  }

                  alert('Admin user created successfully!');
                  setShowCreateUser(false);
                  setNewUser({
                    firstName: '',
                    lastName: '',
                    jobTitle: '',
                    contactNumber: '',
                    email: '',
                    password: '',
                  });
                  await fetchAdminUsers();
                } catch (error: any) {
                  console.error('Error creating admin user:', error);
                  alert(`Failed to create admin user: ${error.message || 'Unknown error'}`);
                } finally {
                  setCreatingUser(false);
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newUser.firstName}
                    onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newUser.lastName}
                    onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Job Title
                  </label>
                  <input
                    type="text"
                    value={newUser.jobTitle}
                    onChange={(e) => setNewUser({ ...newUser, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    value={newUser.contactNumber}
                    onChange={(e) => setNewUser({ ...newUser, contactNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                    minLength={6}
                  />
                  <p className="text-xs text-slate-500 mt-1">Must be at least 6 characters</p>
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateUser(false);
                    setNewUser({
                      firstName: '',
                      lastName: '',
                      jobTitle: '',
                      contactNumber: '',
                      email: '',
                      password: '',
                    });
                  }}
                  className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                  disabled={creatingUser}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  disabled={creatingUser}
                >
                  {creatingUser ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Creating...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Create User
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Onboarding Component
function OnboardingComponent() {
  const [selectedAccount, setSelectedAccount] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [listingRows, setListingRows] = useState([
    { title: '', description: '', category: '', dailyRate: '', location: '', images: '', imageFiles: [] as File[] },
    { title: '', description: '', category: '', dailyRate: '', location: '', images: '', imageFiles: [] as File[] },
  ]);
  const [categories, setCategories] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadingImages, setUploadingImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (searchQuery.length > 2) {
      searchAccounts();
    } else {
      setAccounts([]);
    }
  }, [searchQuery]);

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('name')
        .order('name');

      if (error) throw error;
      setCategories(data?.map(c => c.name) || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const searchAccounts = async () => {
    try {
      setLoadingAccounts(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, business_name, company_name, business_address')
        .or(`email.ilike.%${searchQuery}%,full_name.ilike.%${searchQuery}%,business_name.ilike.%${searchQuery}%,company_name.ilike.%${searchQuery}%`)
        .limit(10);

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error searching accounts:', error);
    } finally {
      setLoadingAccounts(false);
    }
  };

  const handleAddRow = () => {
    setListingRows([...listingRows, { title: '', description: '', category: '', dailyRate: '', location: '', images: '', imageFiles: [] }]);
  };

  const handleRemoveRow = (index: number) => {
    if (listingRows.length > 1) {
      setListingRows(listingRows.filter((_, i) => i !== index));
    }
  };

  const handleRowChange = (index: number, field: string, value: string | File[]) => {
    const newRows = [...listingRows];
    if (field === 'imageFiles') {
      newRows[index] = { ...newRows[index], [field]: value as File[] };
    } else {
      newRows[index] = { ...newRows[index], [field]: value as string };
    }
    setListingRows(newRows);
  };

  const handleImageUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(file => {
      const isValidType = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'].includes(file.type);
      const isValidSize = file.size <= 5242880; // 5MB
      return isValidType && isValidSize;
    });

    if (validFiles.length !== files.length) {
      alert('Some files were rejected. Images must be JPEG, PNG, WebP, or GIF and under 5MB.');
    }

    if (validFiles.length > 0) {
      const newRows = [...listingRows];
      newRows[index] = { ...newRows[index], imageFiles: [...(newRows[index].imageFiles || []), ...validFiles] };
      setListingRows(newRows);
    }

    // Reset input
    if (e.target) e.target.value = '';
  };

  const removeImageFile = (rowIndex: number, fileIndex: number) => {
    const newRows = [...listingRows];
    newRows[rowIndex].imageFiles = newRows[rowIndex].imageFiles.filter((_, i) => i !== fileIndex);
    setListingRows(newRows);
  };

  const handleBulkUpload = async () => {
    if (!selectedAccount) {
      alert('Please select an account first');
      return;
    }

    const validRows = listingRows.filter(row => row.title && row.category && row.dailyRate && row.location);
    if (validRows.length === 0) {
      alert('Please fill in at least one complete listing row (Title, Category, Daily Rate, Location)');
      return;
    }

    try {
      setUploading(true);
      
      // Process each row and upload images
      const listingsToInsert = await Promise.all(validRows.map(async (row, index) => {
        let imageUrls: string[] = [];
        
        // Upload image files if any
        if (row.imageFiles && row.imageFiles.length > 0) {
          setUploadingImages(prev => ({ ...prev, [index]: true }));
          try {
            const uploadPromises = row.imageFiles.map(async (file) => {
              const fileExt = file.name.split('.').pop();
              const fileName = `${selectedAccount.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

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
          } finally {
            setUploadingImages(prev => ({ ...prev, [index]: false }));
          }
        }
        
        // Add URL-based images if any
        if (row.images) {
          const urlImages = row.images.split(',').map(url => url.trim()).filter(Boolean);
          imageUrls = [...imageUrls, ...urlImages];
        }

        return {
        owner_id: selectedAccount.id,
        title: row.title,
        description: row.description || '',
        category: row.category,
        daily_rate: parseFloat(row.dailyRate) || 0,
        location: row.location,
          images: imageUrls,
        status: 'active',
        is_deleted: false,
        };
      }));

      const { error } = await supabase
        .from('listings')
        .insert(listingsToInsert);

      if (error) throw error;

      alert(`Successfully uploaded ${listingsToInsert.length} listing(s) for ${selectedAccount.email || selectedAccount.full_name || selectedAccount.business_name}`);
      setListingRows([
        { title: '', description: '', category: '', dailyRate: '', location: '', images: '', imageFiles: [] },
        { title: '', description: '', category: '', dailyRate: '', location: '', images: '', imageFiles: [] },
      ]);
      setSelectedAccount(null);
      setSearchQuery('');
    } catch (error: any) {
      console.error('Error uploading listings:', error);
      alert(`Failed to upload listings: ${error.message || 'Unknown error'}`);
    } finally {
      setUploading(false);
      setUploadingImages({});
    }
  };

  return (
    <div>
      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-4">Bulk Upload Listings</h2>
        
        {/* Account Search */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-slate-700 mb-2">Search and Select Account</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by email, name, or business name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 sm:pl-10 pr-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Account Results */}
          {searchQuery.length > 2 && (
            <div className="mt-2 border border-slate-200 rounded-lg bg-white shadow-lg max-h-60 overflow-y-auto">
              {loadingAccounts ? (
                <div className="p-4 text-center text-sm text-slate-600">Searching...</div>
              ) : accounts.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-600">No accounts found</div>
              ) : (
                accounts.map(account => (
                  <button
                    key={account.id}
                    onClick={() => {
                      setSelectedAccount(account);
                      setSearchQuery(account.email || account.full_name || account.business_name || account.company_name || '');
                      // Autoselect business address for all rows
                      if (account.business_address) {
                        const newRows = listingRows.map(row => ({
                          ...row,
                          location: account.business_address || row.location
                        }));
                        setListingRows(newRows);
                      }
                    }}
                    className={`w-full text-left p-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 ${
                      selectedAccount?.id === account.id ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="font-medium text-slate-900">{account.full_name || account.business_name || account.company_name || 'No Name'}</div>
                    <div className="text-sm text-slate-600">{account.email}</div>
                    {account.business_address && (
                      <div className="text-xs text-slate-500 mt-1">{account.business_address}</div>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Selected Account Display */}
          {selectedAccount && (
            <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-slate-900">{selectedAccount.full_name || selectedAccount.business_name || selectedAccount.company_name || 'No Name'}</div>
                  <div className="text-sm text-slate-600">{selectedAccount.email}</div>
                </div>
                <button
                  onClick={() => {
                    setSelectedAccount(null);
                    setSearchQuery('');
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Listings Table */}
      {selectedAccount && (
        <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900">Listing Details</h3>
            <button
              onClick={handleAddRow}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base flex items-center gap-2"
            >
              <X className="w-4 h-4 rotate-45" />
              Add Row
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Title</th>
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Description</th>
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Category</th>
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Daily Rate</th>
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Location</th>
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Images (Upload or URLs)</th>
                  <th className="text-left p-2 text-xs sm:text-sm font-semibold text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {listingRows.map((row, index) => (
                  <tr key={index} className="border-b border-slate-100">
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.title}
                        onChange={(e) => handleRowChange(index, 'title', e.target.value)}
                        placeholder="Listing title"
                        className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </td>
                    <td className="p-2">
                      <textarea
                        value={row.description}
                        onChange={(e) => handleRowChange(index, 'description', e.target.value)}
                        placeholder="Description"
                        rows={2}
                        className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={row.category}
                        onChange={(e) => handleRowChange(index, 'category', e.target.value)}
                        className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="">Select category</option>
                        {categories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        value={row.dailyRate}
                        onChange={(e) => handleRowChange(index, 'dailyRate', e.target.value)}
                        placeholder="0.00"
                        step="0.01"
                        className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.location}
                        onChange={(e) => handleRowChange(index, 'location', e.target.value)}
                        placeholder="Location"
                        className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </td>
                    <td className="p-2">
                      <div className="space-y-2">
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                          onChange={(e) => handleImageUpload(index, e)}
                          className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        {row.imageFiles && row.imageFiles.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {row.imageFiles.map((file, fileIndex) => (
                              <div key={fileIndex} className="relative group">
                                <img
                                  src={URL.createObjectURL(file)}
                                  alt={`Preview ${fileIndex + 1}`}
                                  className="w-12 h-12 object-cover rounded border border-slate-300"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeImageFile(index, fileIndex)}
                                  className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      <input
                        type="text"
                        value={row.images}
                        onChange={(e) => handleRowChange(index, 'images', e.target.value)}
                          placeholder="Or enter URLs (comma-separated)"
                        className="w-full px-2 py-1 text-xs sm:text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                      </div>
                    </td>
                    <td className="p-2">
                      {listingRows.length > 1 && (
                        <button
                          onClick={() => handleRemoveRow(index)}
                          className="p-1 text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={handleBulkUpload}
              disabled={uploading || listingRows.filter(r => r.title && r.category && r.dailyRate && r.location).length === 0}
              className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
            >
              {uploading ? 'Uploading...' : `Upload ${listingRows.filter(r => r.title && r.category && r.dailyRate && r.location).length} Listing(s)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Additional Services Settings Component
function AdditionalServicesSettingsComponent() {
  const [pricePerListing, setPricePerListing] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPricePerListing();
  }, []);

  const fetchPricePerListing = async () => {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('setting_value')
        .eq('setting_key', 'listing_support_price_per_listing')
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching price:', error);
      }

      if (data?.setting_value) {
        setPricePerListing(Number(data.setting_value) || 0);
      } else {
        setPricePerListing(0);
      }
    } catch (error) {
      console.error('Error fetching price per listing:', error);
      setPricePerListing(0);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('platform_settings')
        .upsert({
          setting_key: 'listing_support_price_per_listing',
          setting_value: pricePerListing,
          description: 'Price per listing for listing support service',
          updated_by: (await supabase.auth.getUser()).data.user?.id
        }, {
          onConflict: 'setting_key'
        });

      if (error) throw error;
      alert('Price per listing saved successfully!');
    } catch (error: any) {
      console.error('Error saving price:', error);
      alert('Failed to save price. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-4">Additional Services Configuration</h2>
        
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Listing Support - Price Per Listing (£)
            </label>
            <p className="text-xs text-slate-500 mb-3">
              Set the price charged per listing for the listing support service. This will be multiplied by the number of listings the user has.
            </p>
            {loading ? (
              <div className="text-sm text-slate-600">Loading...</div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <div className="relative flex-1 sm:max-w-xs">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500">£</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pricePerListing}
                    onChange={(e) => setPricePerListing(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full pl-8 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="0.00"
                  />
                </div>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Save Price'}
                </button>
              </div>
            )}
          </div>

          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">How it works:</h3>
            <ul className="text-xs sm:text-sm text-slate-600 space-y-1 list-disc list-inside">
              <li>Users can request listing support from their dashboard</li>
              <li>They enter the number of listings they have</li>
              <li>The total price is calculated as: Number of Listings × Price Per Listing</li>
              <li>The price is displayed before they submit their request</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

// Applications Viewer Component
type ApplicationsViewerProps = {
  vacancy: Vacancy;
  applications: any[];
  loading: boolean;
  onUpdateStatus: (applicationId: string, status: string) => void;
  onClose: () => void;
};

function ApplicationsViewer({ vacancy, applications, loading, onUpdateStatus, onClose }: ApplicationsViewerProps) {
  const [selectedApplication, setSelectedApplication] = useState<any | null>(null);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col my-auto">
        <div className="flex-shrink-0 p-4 sm:p-6 border-b border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 break-words">Applications for {vacancy.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">Total: {applications.length} applications</p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 self-end sm:self-auto">
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="text-center py-8 sm:py-12">
              <p className="text-sm sm:text-base text-slate-600">Loading applications...</p>
            </div>
          ) : applications.length === 0 ? (
            <div className="text-center py-8 sm:py-12">
              <FileText className="w-12 h-12 sm:w-16 sm:h-16 text-slate-400 mx-auto mb-4" />
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">No Applications Yet</h3>
              <p className="text-xs sm:text-sm text-slate-600">No one has applied for this position yet.</p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {applications.map((application) => (
                <div
                  key={application.id}
                  className="bg-slate-50 rounded-lg p-3 sm:p-4 border border-slate-200 hover:border-slate-300 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm sm:text-base font-semibold text-slate-900 mb-1 break-words">{application.applicant_name}</h4>
                      <div className="flex flex-wrap gap-2 sm:gap-3 text-xs sm:text-sm text-slate-600 mb-2">
                        <div className="flex items-center gap-1">
                          <Mail className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                          <a href={`mailto:${application.applicant_email}`} className="hover:underline break-all">
                            {application.applicant_email}
                          </a>
                        </div>
                        {application.applicant_phone && (
                          <div className="flex items-center gap-1">
                            <Phone className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                            <a href={`tel:${application.applicant_phone}`} className="hover:underline">
                              {application.applicant_phone}
                            </a>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Applied: {new Date(application.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <select
                        value={application.status}
                        onChange={(e) => onUpdateStatus(application.id, e.target.value)}
                        className="px-2 sm:px-3 py-1.5 border border-slate-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="pending">Pending</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="rejected">Rejected</option>
                        <option value="accepted">Accepted</option>
                      </select>
                      <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                        application.status === 'accepted' ? 'bg-green-100 text-green-800' :
                        application.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        application.status === 'reviewed' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {application.status}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {application.resume_url && (
                      <div>
                        <a
                          href={application.resume_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                        >
                          <FileText className="w-4 h-4" />
                          View Resume
                        </a>
                      </div>
                    )}
                    <div>
                      <button
                        onClick={() => setSelectedApplication(selectedApplication?.id === application.id ? null : application)}
                        className="text-sm text-blue-600 hover:underline"
                      >
                        {selectedApplication?.id === application.id ? 'Hide' : 'View'} Cover Letter
                      </button>
                      {selectedApplication?.id === application.id && (
                        <div className="mt-2 p-3 bg-white rounded border border-slate-200">
                          <p className="text-sm text-slate-700 whitespace-pre-line">{application.cover_letter}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Vacancy Form Component
type VacancyFormProps = {
  vacancy?: Vacancy;
  onSave: (data: Omit<Vacancy, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => Promise<void>;
  onCancel: () => void;
};

function VacancyForm({ vacancy, onSave, onCancel }: VacancyFormProps) {
  const [formData, setFormData] = useState({
    title: vacancy?.title || '',
    description: vacancy?.description || '',
    location: vacancy?.location || '',
    department: vacancy?.department || '',
    employment_type: vacancy?.employment_type || 'full-time',
    salary_range: vacancy?.salary_range || '',
    requirements: vacancy?.requirements || '',
    responsibilities: vacancy?.responsibilities || '',
    application_deadline: vacancy?.application_deadline || '',
    status: vacancy?.status || 'active' as 'active' | 'inactive' | 'closed',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation(); // Prevent event bubbling
    
    if (!formData.title || !formData.description || !formData.location) {
      alert('Please fill in all required fields');
      return;
    }
    
    setIsSubmitting(true);
    try {
      await onSave(formData);
    } catch (error) {
      // Error already handled in handleCreateVacancy
      console.error('Error saving vacancy:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto"
      onClick={(e) => {
        // Only close if clicking the backdrop, not the modal content
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div 
        className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-slate-200 p-4 sm:p-6 z-10">
          <div className="flex items-center justify-between">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900">{vacancy ? 'Edit Vacancy' : 'Create Vacancy'}</h3>
            <button 
              onClick={onCancel} 
              className="text-slate-400 hover:text-slate-600 p-1"
              type="button"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3 sm:space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="e.g., Senior Software Engineer"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={6}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Full job description..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Location <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-3 sm:px-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., London, UK"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Department
              </label>
              <input
                type="text"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 sm:px-4 py-2 text-sm sm:text-base border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., Engineering, Sales"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Employment Type
              </label>
              <select
                value={formData.employment_type}
                onChange={(e) => setFormData({ ...formData, employment_type: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="freelance">Freelance</option>
                <option value="internship">Internship</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' | 'closed' })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Salary Range
            </label>
            <input
              type="text"
              value={formData.salary_range}
              onChange={(e) => setFormData({ ...formData, salary_range: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="e.g., £40,000 - £60,000"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Requirements
            </label>
            <textarea
              value={formData.requirements}
              onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
              rows={4}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Required skills, experience, qualifications..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Responsibilities
            </label>
            <textarea
              value={formData.responsibilities}
              onChange={(e) => setFormData({ ...formData, responsibilities: e.target.value })}
              rows={4}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Key responsibilities and duties..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Application Deadline
            </label>
            <input
              type="date"
              value={formData.application_deadline}
              onChange={(e) => setFormData({ ...formData, application_deadline: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
              onClick={(e) => e.stopPropagation()}
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Creating...' : (vacancy ? 'Update Vacancy' : 'Create Vacancy')}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors text-sm sm:text-base"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
