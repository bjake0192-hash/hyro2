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
    console.log(`[Welcome Email] ==========================================`);
    console.log(`[Welcome Email] Function called at ${new Date().toISOString()}`);
    console.log(`[Welcome Email] Request method: ${req.method}`);
    console.log(`[Welcome Email] Request URL: ${req.url}`);
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      console.error(`[Welcome Email] Missing environment variables: SUPABASE_URL=${!!supabaseUrl}, SERVICE_KEY=${!!supabaseServiceKey}`);
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    console.log(`[Welcome Email] Supabase URL: ${supabaseUrl}`);
    
    // Create admin client for database operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    
    // Also create a client from the request auth header (if provided)
    // This allows the function to be called from the frontend with user token
    const authHeader = req.headers.get("Authorization");
    let supabase = supabaseAdmin; // Default to admin client
    
    if (authHeader) {
      // Extract token from Authorization header
      const token = authHeader.replace("Bearer ", "");
      if (token && token !== supabaseServiceKey) {
        // Create user client if token is provided and it's not the service key
        supabase = createClient(supabaseUrl, token, {
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        });
      }
    }

    const requestBody = await req.json();
    const { userId, email, fullName } = requestBody;

    const bearer = (authHeader || "").replace("Bearer ", "");
    const isServiceCall = Boolean(bearer) && bearer === supabaseServiceKey;
    if (!isServiceCall) {
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: caller } = await authClient.auth.getUser();
      if (!caller.user || caller.user.id !== userId) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }
    
    console.log(`[Welcome Email] Request body:`, JSON.stringify(requestBody, null, 2));
    console.log(`[Welcome Email] Request received for userId: ${userId}, email: ${email}, fullName: ${fullName}`);

    if (!userId || !email) {
      return new Response(
        JSON.stringify({ error: "Missing userId or email" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Fetch user profile to get account type and other details
    // Use admin client for database operations (bypasses RLS)
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("full_name, account_type, country, welcome_email_sent, welcome_email_sent_at")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("Error fetching profile:", profileError);
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Check if welcome email was already sent
    // IMPORTANT: Only skip if BOTH flag is true AND timestamp exists AND is valid
    // If flag is true but no timestamp, it means the trigger set the flag but email wasn't actually sent
    const hasWelcomeEmailFlag = profile?.welcome_email_sent === true;
    const welcomeEmailTimestamp = profile?.welcome_email_sent_at;
    const hasWelcomeEmailTimestamp = welcomeEmailTimestamp && 
                                     welcomeEmailTimestamp !== null && 
                                     welcomeEmailTimestamp !== '' &&
                                     !isNaN(new Date(welcomeEmailTimestamp).getTime());
    
    console.log(`[Welcome Email] Profile check: welcome_email_sent=${hasWelcomeEmailFlag}, welcome_email_sent_at=${welcomeEmailTimestamp}`);
    console.log(`[Welcome Email] Flag check: hasWelcomeEmailFlag=${hasWelcomeEmailFlag}, hasWelcomeEmailTimestamp=${hasWelcomeEmailTimestamp}, timestamp=${welcomeEmailTimestamp}`);
    
    // Only skip if email was actually sent (has timestamp) AND was sent recently (within last hour)
    if (hasWelcomeEmailFlag && hasWelcomeEmailTimestamp) {
      console.log(`[Welcome Email] Both flag and timestamp exist. Checking if email was sent recently...`);
      const sentAt = new Date(welcomeEmailTimestamp);
      const now = new Date();
      const minutesSinceSent = (now.getTime() - sentAt.getTime()) / (1000 * 60);
      
      // If sent within last hour, skip to prevent duplicates
      if (minutesSinceSent < 60) {
        console.log(`[Welcome Email] Email was sent ${minutesSinceSent.toFixed(1)} minutes ago. Skipping to prevent duplicates.`);
        return new Response(
          JSON.stringify({ 
            success: true, 
            message: "Welcome email already sent",
            skipped: true,
            sentAt: profile.welcome_email_sent_at,
            minutesAgo: minutesSinceSent.toFixed(1)
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } else {
        // Email was sent more than an hour ago - allow resend (maybe user wants to resend)
        console.log(`[Welcome Email] Email was sent ${minutesSinceSent.toFixed(1)} minutes ago (>1 hour). Allowing resend.`);
        // Reset flag to allow sending
        await supabaseAdmin
          .from("profiles")
          .update({ 
            welcome_email_sent: false,
            welcome_email_sent_at: null
          })
          .eq("id", userId);
      }
    } else if (hasWelcomeEmailFlag && !hasWelcomeEmailTimestamp) {
      // Flag is set but no timestamp - this means trigger set flag as lock but email wasn't actually sent yet
      // This is CORRECT behavior - trigger sets flag as lock, Edge Function sends email and sets timestamp
      console.log(`[Welcome Email] ✅ Flag is set (lock) but NO timestamp found. This is expected - trigger set lock, now sending email.`);
      // Don't reset flag - it's acting as a lock. Just proceed to send email.
      // The flag will remain true, and we'll set the timestamp after successful send.
    } else if (!hasWelcomeEmailFlag) {
      console.log(`[Welcome Email] Flag is false or not set. Proceeding to send email.`);
    }

    const displayName = profile?.full_name || fullName || "there";
    const accountType = profile?.account_type || "client";

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.log("No RESEND_API_KEY found. Welcome email skipped.");
      return new Response(
        JSON.stringify({ success: true, message: "Email skipped - no API key configured" }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Determine dashboard link based on account type
    let dashboardLink = "https://usehyro.com/dashboard";
    let accountTypeText = "Client";
    
    switch (accountType) {
      case "vendor":
        dashboardLink = "https://usehyro.com/vendor/dashboard";
        accountTypeText = "Vendor";
        break;
      case "corporate":
        dashboardLink = "https://usehyro.com/corporate/dashboard";
        accountTypeText = "Corporate";
        break;
      case "client":
      default:
        dashboardLink = "https://usehyro.com/client/dashboard";
        accountTypeText = "Client";
        break;
    }

    // Plain text version for better deliverability
    const welcomeEmailText = `
Welcome to Hyro 👋

Hi ${displayName},

Thanks for joining Hyro — we're excited to have you on board. Your email has been confirmed and your ${accountTypeText.toLowerCase()} account is now fully active.

Whether you're renting equipment or listing your own, Hyro helps you connect quickly, securely, and with confidence.

Go to your dashboard: ${dashboardLink}

What you can do on Hyro:
- Browse equipment from trusted providers
- Book instantly with secure payments
- Earn money by listing your own equipment
- Join a verified, trusted community

If you have any questions, our team is always happy to help.

— The Hyro Team

Visit Hyro: https://usehyro.com
How it works: https://usehyro.com/how-it-works
Contact: https://usehyro.com/contact

© ${new Date().getFullYear()} Hyro. All rights reserved.
This is an automated message — please don't reply.
    `;

    const welcomeEmailBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>Welcome to Hyro</title>
</head>

<body style="margin:0; padding:0; background-color:#f8fafc; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;">
    <tr>
      <td align="center" style="padding:32px 16px;">

        <!-- Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px; background:#ffffff; border-radius:14px; overflow:hidden; box-shadow:0 10px 30px rgba(2,8,23,0.08);">

          <!-- Logo -->
          <tr>
            <td style="padding:28px 32px 16px 32px; text-align:left;">
              <img
                src="https://usehyro.com/logohyro-removebg-preview.png"
                alt="Hyro"
                width="150"
                height="38"
                style="height:38px; width:auto; display:block; border:0;"
              />
            </td>
          </tr>

          <!-- Hero -->
          <tr>
            <td style="padding:36px 32px 40px 32px; background:linear-gradient(135deg,#0ea5e9,#0284c7);">
              <h1 style="margin:0; font-size:30px; line-height:1.2; font-weight:700; color:#ffffff;">
                Welcome to Hyro 👋
              </h1>
              <p style="margin:10px 0 0 0; font-size:17px; color:rgba(255,255,255,0.9);">
                Your ${accountTypeText.toLowerCase()} account is ready
              </p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:36px 32px; color:#0f172a; font-size:16px; line-height:1.65;">

              <p style="margin:0 0 16px 0;">
                Hi ${displayName},
              </p>

              <p style="margin:0 0 18px 0;">
                Thanks for joining <strong>Hyro</strong> — we're excited to have you on board.
                Your email has been confirmed and your account is now fully active.
              </p>

              <p style="margin:0 0 26px 0;">
                Whether you're renting equipment or listing your own, Hyro helps you connect
                quickly, securely, and with confidence.
              </p>

              <!-- CTA -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:32px 0;">
                <tr>
                  <td align="center">
                    <a
                      href="${dashboardLink}"
                      style="
                        display:inline-block;
                        padding:14px 36px;
                        background:#0ea5e9;
                        color:#ffffff;
                        text-decoration:none;
                        font-weight:600;
                        font-size:16px;
                        border-radius:999px;
                      "
                    >
                      Go to your dashboard →
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Features -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:36px; background:#f1f5f9; border-radius:12px;">
                <tr>
                  <td style="padding:24px;">
                    <h3 style="margin:0 0 18px 0; font-size:20px; font-weight:600; text-align:center; color:#0f172a;">
                      What you can do on Hyro
                    </h3>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding:0 0 10px 0; color:#475569; font-size:15px; line-height:1.6;">
                          • <strong>Browse equipment</strong> from trusted providers
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:0 0 10px 0; color:#475569; font-size:15px; line-height:1.6;">
                          • <strong>Book instantly</strong> with secure payments
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:0 0 10px 0; color:#475569; font-size:15px; line-height:1.6;">
                          • <strong>Earn money</strong> by listing your own equipment
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:0; color:#475569; font-size:15px; line-height:1.6;">
                          • Join a <strong>verified, trusted community</strong>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:28px 0 0 0; color:#475569;">
                If you have any questions, our team is always happy to help.
              </p>

              <p style="margin:18px 0 0 0; color:#475569;">
                — <strong style="color:#0f172a;">The Hyro Team</strong>
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:26px 32px; background:#f8fafc; text-align:center; font-size:13px; color:#64748b;">
              <p style="margin:0 0 12px 0;">
                <a href="https://usehyro.com" style="color:#0ea5e9; text-decoration:none; font-weight:600;">Visit Hyro</a>
                &nbsp;•&nbsp;
                <a href="https://usehyro.com/how-it-works" style="color:#0ea5e9; text-decoration:none;">How it works</a>
                &nbsp;•&nbsp;
                <a href="https://usehyro.com/contact" style="color:#0ea5e9; text-decoration:none;">Contact</a>
              </p>
              <p style="margin:12px 0 0 0; font-size:12px; color:#94a3b8;">
                © ${new Date().getFullYear()} Hyro. All rights reserved.<br />
                This is an automated message — please don't reply.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>
    `;

    // Log before making API call for debugging
    console.log(`[Welcome Email] Attempting to send email to ${email} for user ${userId}`);
    console.log(`[Welcome Email] Profile welcome_email_sent status: ${profile?.welcome_email_sent}`);
    console.log(`[Welcome Email] Profile welcome_email_sent_at: ${profile?.welcome_email_sent_at}`);

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Hyro <noreply@usehyro.com>",
        to: [email],
        subject: "Welcome to Hyro! 🎉",
        html: welcomeEmailBody,
        text: welcomeEmailText,
        headers: {
          "X-Entity-Ref-ID": userId,
          "List-Unsubscribe": `<https://usehyro.com/unsubscribe?email=${encodeURIComponent(email)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });

    console.log(`[Welcome Email] Resend API response status: ${emailResponse.status}`);
    
    let responseData;
    try {
      responseData = await emailResponse.json();
      console.log(`[Welcome Email] Resend API response:`, JSON.stringify(responseData));
    } catch (e) {
      const textResponse = await emailResponse.text();
      console.error(`[Welcome Email] Failed to parse JSON response:`, textResponse);
      responseData = { error: textResponse, raw: textResponse };
    }

    // Handle rate limit errors gracefully
    if (!emailResponse.ok) {
      const errorMessage = responseData?.message || responseData?.error?.message || "Failed to send welcome email";
      const errorText = typeof responseData === 'string' ? responseData : JSON.stringify(responseData);
      const isRateLimit = errorMessage.toLowerCase().includes("rate limit") || 
                         errorMessage.toLowerCase().includes("rate_limit") ||
                         errorMessage.toLowerCase().includes("too many requests") ||
                         emailResponse.status === 429 ||
                         errorText.toLowerCase().includes("rate limit");
      
      if (isRateLimit) {
        console.warn(`Rate limit exceeded for user ${userId}. Email will be retried later.`);
        
        // Mark as attempted but not sent, with a timestamp for retry logic
        // This prevents immediate retries while allowing later retries
        await supabaseAdmin
          .from("profiles")
          .update({
            welcome_email_sent_at: new Date().toISOString(), // Track attempt time
            // Don't set welcome_email_sent = true, so it can be retried later
          })
          .eq("id", userId);
        
        return new Response(
          JSON.stringify({ 
            success: false, 
            message: "Rate limit exceeded. Email will be retried later.",
            rateLimited: true,
            retryAfter: "Please wait before retrying"
          }),
          {
            status: 429,
            headers: { 
              ...corsHeaders, 
              "Content-Type": "application/json",
              "Retry-After": "3600" // Suggest retry after 1 hour
            },
          }
        );
      }
      
      console.error("Welcome email sending failed:", errorMessage, responseData);
      // Don't mark as sent on error - allow retry, but log the attempt
      await supabaseAdmin
        .from("profiles")
        .update({
          welcome_email_sent_at: new Date().toISOString(), // Track attempt time for debugging
        })
        .eq("id", userId);
      
      return new Response(
        JSON.stringify({ 
          error: errorMessage,
          details: responseData 
        }),
        {
          status: emailResponse.status || 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Mark welcome email as sent in the database
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        welcome_email_sent: true,
        welcome_email_sent_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updateError) {
      console.error("Failed to update welcome_email_sent flag:", updateError);
      // Still return success since email was sent
    }

    return new Response(
      JSON.stringify({ success: true, message: "Welcome email sent successfully" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Welcome email error:", error);

    return new Response(
      JSON.stringify({ error: error.message || "Failed to send welcome email" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

