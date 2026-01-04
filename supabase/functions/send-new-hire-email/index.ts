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
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ error: "Resend API key not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const requestBody = await req.json();
    const { userId, email, firstName } = requestBody;
    
    if (!userId || !email || !firstName) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: userId, email, or firstName" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const baseUrl = Deno.env.get("BASE_URL") || "https://usehyro.com";
    const signInLink = `${baseUrl}/signin`;

    const newHireEmailText = `
Welcome to the team! 👋

Hi ${firstName},

We are so thrilled to have you on board with Hyro. We're going to change the world together. You'll receive another email from one of our SuperHyro's from the people team with all of the details from your position (you may have already got that).

But, for now, here is your access to the website system. Here is where you can support our Hyro's (clients). For now, you can log in to the same area that the clients do.

If you have any questions, please reach out to your manager on Teams and remember, here we are family, so if you need anything, any time. Just ask!

We are once again so excited to have you with us. Let's get going when you're ready!

Sign in: ${signInLink}

Hyro
    `;

    const newHireEmailBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>Welcome to the team!</title>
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
                Welcome to the team! 👋
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:36px 32px; color:#0f172a; font-size:16px; line-height:1.65;">

              <p style="margin:0 0 16px 0;">
                Hi ${firstName},
              </p>

              <p style="margin:0 0 18px 0;">
                We are so thrilled to have you on board with <strong>Hyro</strong>. We're going to change the world together. You'll receive another email from one of our SuperHyro's from the people team with all of the details from your position (you may have already got that).
              </p>

              <p style="margin:0 0 18px 0;">
                But, for now, here is your access to the website system. Here is where you can support our Hyro's (clients). For now, you can log in to the same area that the clients do.
              </p>

              <p style="margin:0 0 26px 0;">
                If you have any questions, please reach out to your manager on Teams and remember, here we are family, so if you need anything, any time. Just ask!
              </p>

              <p style="margin:0 0 26px 0;">
                We are once again so excited to have you with us. Let's get going when you're ready!
              </p>

              <!-- CTA -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:32px 0;">
                <tr>
                  <td align="center">
                    <a
                      href="${signInLink}"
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
                      Sign In →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:28px 0 0 0; color:#475569;">
                — <strong style="color:#0f172a;">Hyro</strong>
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

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Hyro <noreply@usehyro.com>",
        to: [email],
        subject: "Welcome to the team! 👋",
        html: newHireEmailBody,
        text: newHireEmailText,
        headers: {
          "X-Entity-Ref-ID": userId,
        },
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.json().catch(() => ({ error: "Unknown error" }));
      console.error("New hire email sending failed:", errorData);
      return new Response(
        JSON.stringify({ 
          error: errorData?.message || "Failed to send new hire email",
          details: errorData 
        }),
        {
          status: emailResponse.status || 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: "New hire email sent successfully" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("New hire email error:", error);

    return new Response(
      JSON.stringify({ error: error.message || "Failed to send new hire email" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

