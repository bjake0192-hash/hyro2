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

    // Create Supabase client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { email } = await req.json();

    if (!email) {
      return new Response(
        JSON.stringify({ error: "Email is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get user by email (requires admin access)
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserByEmail(email);

    if (userError || !userData?.user) {
      // User doesn't exist - this is fine, they can sign up fresh
      return new Response(
        JSON.stringify({ 
          success: true,
          message: "User not found - safe to sign up",
          found: false,
          canSignUp: true
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = userData.user.id;
    const emailConfirmed = !!userData.user.email_confirmed_at;

    // Check if profile exists
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .single();

    if (existingProfile) {
      // Profile exists - user should use normal resend flow
      return new Response(
        JSON.stringify({ 
          success: true,
          message: "Profile exists - use resend email button",
          profileExists: true,
          userId,
          emailConfirmed
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Profile doesn't exist - this is an orphaned user
    // If email is not confirmed, delete the user completely so they can sign up fresh
    if (!emailConfirmed) {
      console.log(`Deleting unconfirmed orphaned user: ${email} (${userId})`);
      
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      
      if (deleteError) {
        return new Response(
          JSON.stringify({ 
            error: "Failed to delete orphaned user",
            details: deleteError.message,
            userId
          }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ 
          success: true,
          message: "Orphaned user deleted. You can now sign up again with this email.",
          userId,
          userDeleted: true,
          canSignUp: true
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Email is confirmed but profile doesn't exist - recreate profile
    console.log(`Recreating profile for confirmed orphaned user: ${email} (${userId})`);
    
    const { error: recreateError } = await supabaseAdmin.rpc("recreate_profile_for_user", {
      p_user_id: userId,
    });

    if (recreateError) {
      return new Response(
        JSON.stringify({ 
          error: "Failed to recreate profile",
          details: recreateError.message,
          userId
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Profile recreated successfully
    return new Response(
      JSON.stringify({ 
        success: true,
        message: "Profile recreated successfully. You can now sign in.",
        userId,
        profileRecreated: true,
        emailConfirmed: true
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in fix-orphaned-user:", error);
    console.error("Error stack:", error.stack);
    console.error("Error details:", JSON.stringify(error, null, 2));
    
    // Return a more detailed error response
    return new Response(
      JSON.stringify({ 
        error: error.message || "Internal server error",
        type: error.name || "UnknownError",
        details: process.env.DENO_ENV === "development" ? error.stack : undefined
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

