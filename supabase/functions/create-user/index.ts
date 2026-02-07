import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Verify the requester is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if user is admin or master admin
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("is_master_admin, is_admin, admin_tab_permissions")
      .eq("id", user.id)
      .single();

    const isAdmin = profile?.is_admin || profile?.is_master_admin;
    const hasUsersPermission = Array.isArray(profile?.admin_tab_permissions) && 
                              (profile.admin_tab_permissions.includes('users') || 
                               profile.admin_tab_permissions.includes('monitoring') || 
                               profile.is_master_admin);

    if (!isAdmin || !hasUsersPermission) {
      return new Response(
        JSON.stringify({ error: "Forbidden: Admin access with 'users' permission required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const requestBody = await req.json();
    const { email, password, full_name, business_name, phone, is_admin } = requestBody;
    
    if (!email || !password || !full_name) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: email, password, full_name" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (password.length < 6) {
      return new Response(
        JSON.stringify({ error: "Password must be at least 6 characters long" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Create auth user
    const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      user_metadata: {
        full_name: full_name,
        business_name: business_name,
        phone: phone,
        is_admin: is_admin || false,
      }
    });

    if (createError) {
      return new Response(
        JSON.stringify({ error: createError.message }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!authData.user) {
      return new Response(
        JSON.stringify({ error: "Failed to create user" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const userId = authData.user.id;

    // Update profile
    // Note: The database trigger 'handle_new_user' might have already created the profile
    // but we need to update it with the extra details.
    // If the trigger runs AFTER this, we need to make sure we don't race.
    // Usually, triggers run synchronously after INSERT on auth.users.
    // However, since we're using supabaseAdmin, RLS is bypassed.

    // Let's try to update the profile. If it doesn't exist yet (unlikely with trigger), we insert.
    // Actually, 'handle_new_user' trigger creates a profile with empty full_name.
    
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .upsert({
        id: userId,
        email: email,
        full_name: full_name,
        business_name: business_name || null,
        phone: phone || null,
        is_admin: is_admin || false,
        account_type: is_admin ? "admin" : "personal", // Default to personal unless admin
        country: "GB", // Default
        country_code: "GB", // Default
      })
      .select()
      .single();

    if (profileError) {
      console.error("Profile update error:", profileError);
      // Try to clean up the auth user if profile update fails
      // await supabaseAdmin.auth.admin.deleteUser(userId);
      return new Response(
        JSON.stringify({ error: `User created but profile update failed: ${profileError.message}` }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        userId: userId,
        email: email,
        full_name: full_name,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Create user error:", error);

    return new Response(
      JSON.stringify({ error: error.message || "Failed to create user" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
