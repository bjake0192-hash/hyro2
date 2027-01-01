import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: callerData, error: callerError } = await userClient.auth.getUser();
    if (callerError || !callerData.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client with service role key
    const supabaseAdmin = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { data: callerProfile } = await supabaseAdmin
      .from("profiles")
      .select("is_admin, is_master_admin, account_type")
      .eq("id", callerData.user.id)
      .single();

    const callerIsStaff = Boolean(
      callerProfile?.is_admin ||
      callerProfile?.is_master_admin ||
      callerProfile?.account_type === "master" ||
      callerProfile?.account_type === "admin"
    );

    const { userId, email } = await req.json();

    if (!userId && !email) {
      return new Response(
        JSON.stringify({ error: "userId or email is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let targetUserId = userId;

    // If email provided, get user ID
    if (!targetUserId && email) {
      const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserByEmail(email);
      
      if (userError || !userData?.user) {
        return new Response(
          JSON.stringify({ error: "User not found", found: false }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      targetUserId = userData.user.id;
    }

    if (!callerIsStaff && callerData.user.id !== targetUserId) {
      return new Response(
        JSON.stringify({ error: "Not authorized to delete this account" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Deleting all traces of user account: ${targetUserId}`);

    // First, delete from all public tables using the database function
    const { error: deleteError } = await supabaseAdmin.rpc("delete_user_account_completely", {
      p_user_id: targetUserId,
    });

    if (deleteError) {
      console.error("Error deleting user data:", deleteError);
      return new Response(
        JSON.stringify({ 
          error: "Failed to delete user data",
          details: deleteError.message
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Then delete from auth.users
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(targetUserId);

    if (authDeleteError) {
      console.error("Error deleting auth user:", authDeleteError);
      return new Response(
        JSON.stringify({ 
          success: false,
          error: "User data deleted but failed to delete auth user",
          details: authDeleteError.message,
          userId: targetUserId
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        message: "User account completely deleted",
        userId: targetUserId
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

