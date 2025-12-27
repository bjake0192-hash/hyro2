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
    console.log(`[Welcome Email] Function called at ${new Date().toISOString()}`);
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { userId, email, fullName } = await req.json();
    
    console.log(`[Welcome Email] Request received for userId: ${userId}, email: ${email}`);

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
    // Use a transaction-like approach: check and update atomically
    const { data: profile, error: profileError } = await supabase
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

    // Check if welcome email was already sent to prevent duplicates and rate limit issues
    if (profile?.welcome_email_sent) {
      console.log(`Welcome email already sent for user ${userId} at ${profile.welcome_email_sent_at}. Skipping.`);
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Welcome email already sent",
          skipped: true,
          sentAt: profile.welcome_email_sent_at
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Additional check: if email was sent recently (within last 5 minutes), skip to prevent rapid retries
    if (profile?.welcome_email_sent_at) {
      const sentAt = new Date(profile.welcome_email_sent_at);
      const now = new Date();
      const minutesSinceSent = (now.getTime() - sentAt.getTime()) / (1000 * 60);
      
      if (minutesSinceSent < 5) {
        console.log(`Welcome email sent recently (${minutesSinceSent.toFixed(1)} minutes ago) for user ${userId}. Skipping to prevent rate limits.`);
        return new Response(
          JSON.stringify({ 
            success: true, 
            message: "Welcome email sent recently, skipping to prevent rate limits",
            skipped: true,
            sentAt: profile.welcome_email_sent_at
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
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
Welcome to Hyro!

Hi ${displayName},

Thank you for joining Hyro! We're thrilled to have you as part of our community. Your email has been confirmed and your ${accountTypeText.toLowerCase()} account is now active.

Whether you're looking to rent equipment or list your own, Hyro makes it easy to connect with the tools you need.

Go to your dashboard: ${dashboardLink}

What you can do on Hyro:
- Browse Equipment: Discover thousands of items available for rent in your area
- Easy Booking: Book equipment with just a few clicks and secure payment
- Earn Money: List your equipment and start earning from rentals
- Trusted Community: Connect with verified vendors and renters

If you have any questions, feel free to reach out to our support team. We're here to help!

Best regards,
The Hyro Team

Visit Hyro: https://usehyro.com
How It Works: https://usehyro.com/how-it-works
Contact Us: https://usehyro.com/contact

This is an automated email. Please do not reply directly to this message.
© ${new Date().getFullYear()} Hyro. All rights reserved.
    `;

    const welcomeEmailBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Welcome to Hyro</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f8fafc;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="padding: 40px 20px; text-align: center;">
        <table role="presentation" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Logo -->
          <tr>
            <td style="padding: 30px 40px 20px 40px; text-align: center;">
              <img src="https://usehyro.com/logohyro-removebg-preview.png" alt="Hyro Logo" width="200" style="max-width: 200px; height: auto; display: block; margin: 0 auto; border: 0;" />
            </td>
          </tr>
          <!-- Header with Gradient -->
          <tr>
            <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 25%, #06b6d4 50%, #0891b2 100%); padding: 50px 40px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.5px;">Welcome to Hyro!</h1>
              <p style="color: rgba(255, 255, 255, 0.95); margin: 10px 0 0 0; font-size: 18px; font-weight: 400;">Your equipment rental platform</p>
            </td>
          </tr>
          
          <!-- Main Content -->
          <tr>
            <td style="padding: 40px 40px 30px 40px;">
              <h2 style="color: #1e293b; margin: 0 0 20px 0; font-size: 24px; font-weight: 600;">Hi ${displayName},</h2>
              
              <p style="color: #475569; line-height: 1.7; margin: 0 0 20px 0; font-size: 16px;">
                Thank you for joining Hyro! We're thrilled to have you as part of our community. Your email has been confirmed and your ${accountTypeText.toLowerCase()} account is now active.
              </p>
              
              <p style="color: #475569; line-height: 1.7; margin: 0 0 30px 0; font-size: 16px;">
                Whether you're looking to rent equipment or list your own, Hyro makes it easy to connect with the tools you need.
              </p>
              
              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; margin: 30px 0;">
                <tr>
                  <td style="text-align: center;">
                    <a href="${dashboardLink}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 25%, #06b6d4 50%, #0891b2 100%); color: #ffffff; text-decoration: none; padding: 16px 40px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);">
                      Go to Dashboard
                    </a>
                  </td>
                </tr>
              </table>
              
              <!-- Features Section -->
              <table role="presentation" style="width: 100%; margin: 30px 0; background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border-radius: 8px;">
                <tr>
                  <td style="padding: 30px;">
                    <h3 style="color: #1e293b; margin: 0 0 20px 0; font-size: 20px; font-weight: 600; text-align: center;">What you can do on Hyro:</h3>
                    <table role="presentation" style="width: 100%;">
                      <tr>
                        <td style="padding: 10px 0;">
                          <p style="color: #475569; margin: 0; font-size: 15px; line-height: 1.6;">
                            <strong style="color: #06b6d4;">🔍 Browse Equipment</strong><br>
                            Discover thousands of items available for rent in your area
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 10px 0;">
                          <p style="color: #475569; margin: 0; font-size: 15px; line-height: 1.6;">
                            <strong style="color: #06b6d4;">📅 Easy Booking</strong><br>
                            Book equipment with just a few clicks and secure payment
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 10px 0;">
                          <p style="color: #475569; margin: 0; font-size: 15px; line-height: 1.6;">
                            <strong style="color: #06b6d4;">💰 Earn Money</strong><br>
                            List your equipment and start earning from rentals
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 10px 0;">
                          <p style="color: #475569; margin: 0; font-size: 15px; line-height: 1.6;">
                            <strong style="color: #06b6d4;">⭐ Trusted Community</strong><br>
                            Connect with verified vendors and renters
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              
              <p style="color: #475569; line-height: 1.7; margin: 30px 0 0 0; font-size: 16px;">
                If you have any questions, feel free to reach out to our support team. We're here to help!
              </p>
              
              <p style="color: #475569; line-height: 1.7; margin: 20px 0 0 0; font-size: 16px;">
                Best regards,<br>
                <strong style="color: #1e293b;">The Hyro Team</strong>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 30px 40px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="color: #64748b; font-size: 14px; margin: 0 0 10px 0;">
                <a href="https://usehyro.com" style="color: #06b6d4; text-decoration: none; font-weight: 600;">Visit Hyro</a> | 
                <a href="https://usehyro.com/how-it-works" style="color: #06b6d4; text-decoration: none;">How It Works</a> | 
                <a href="https://usehyro.com/contact" style="color: #06b6d4; text-decoration: none;">Contact Us</a>
              </p>
              <p style="color: #94a3b8; font-size: 12px; margin: 10px 0 0 0;">
                This is an automated email. Please do not reply directly to this message.<br>
                © ${new Date().getFullYear()} Hyro. All rights reserved.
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
        await supabase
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
      await supabase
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
    const { error: updateError } = await supabase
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

