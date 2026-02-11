import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { postId, platforms, publishNow = false } = await req.json();

    if (!postId) {
      return new Response(
        JSON.stringify({ error: "Post ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch the post
    const { data: post, error: postError } = await supabase
      .from("social_media_posts")
      .select("*")
      .eq("id", postId)
      .eq("user_id", user.id)
      .single();

    if (postError || !post) {
      return new Response(
        JSON.stringify({ error: "Post not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch connected accounts for the specified platforms
    const { data: accounts, error: accountsError } = await supabase
      .from("social_media_accounts")
      .select("*")
      .eq("user_id", user.id)
      .in("platform", platforms || post.platforms)
      .eq("is_active", true);

    if (accountsError || !accounts || accounts.length === 0) {
      return new Response(
        JSON.stringify({ error: "No active accounts found for specified platforms" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: any[] = [];

    // Post to each platform
    for (const account of accounts) {
      try {
        const platformContent = post.optimized_content?.[account.platform] || post.content;
        const platformHashtags = post.hashtags || [];

        let platformPostId: string | null = null;
        let error: string | null = null;

        // Post based on platform
        switch (account.platform) {
          case "facebook":
            platformPostId = await postToFacebook(account, platformContent, post.media_urls);
            break;
          case "instagram":
            platformPostId = await postToInstagram(account, platformContent, post.media_urls, platformHashtags);
            break;
          case "twitter":
            platformPostId = await postToTwitter(account, platformContent, post.media_urls);
            break;
          case "linkedin":
            platformPostId = await postToLinkedIn(account, platformContent, post.media_urls);
            break;
          default:
            error = `Platform ${account.platform} not supported`;
        }

        // Save platform post record
        const { data: platformPost, error: platformPostError } = await supabase
          .from("social_media_post_platforms")
          .insert({
            post_id: postId,
            account_id: account.id,
            platform: account.platform,
            platform_post_id: platformPostId,
            status: platformPostId ? "published" : "failed",
            published_at: platformPostId ? new Date().toISOString() : null,
            error_message: error || null,
          })
          .select()
          .single();

        results.push({
          platform: account.platform,
          account_name: account.account_name,
          success: !!platformPostId,
          platform_post_id: platformPostId,
          error: error,
        });
      } catch (err: any) {
        results.push({
          platform: account.platform,
          account_name: account.account_name,
          success: false,
          error: err.message,
        });
      }
    }

    // Update post status
    const allSuccess = results.every((r) => r.success);
    const anySuccess = results.some((r) => r.success);

    await supabase
      .from("social_media_posts")
      .update({
        status: allSuccess ? "published" : anySuccess ? "published" : "failed",
        published_at: anySuccess ? new Date().toISOString() : null,
        platform_post_ids: results.reduce((acc, r) => {
          if (r.platform_post_id) acc[r.platform] = r.platform_post_id;
          return acc;
        }, {} as any),
      })
      .eq("id", postId);

    return new Response(
      JSON.stringify({ success: true, results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error posting to social media:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// Platform-specific posting functions
async function postToFacebook(account: any, content: string, mediaUrls: string[]): Promise<string | null> {
  // Facebook Graph API implementation
  // Note: This requires Facebook App ID, App Secret, and proper OAuth tokens
  const accessToken = account.access_token;
  
  try {
    let postData: any = {
      message: content,
    };

    // If media exists, create a photo post
    if (mediaUrls && mediaUrls.length > 0) {
      // For Facebook, we need to upload photos first
      const photoId = await uploadFacebookPhoto(accessToken, account.account_id, mediaUrls[0]);
      postData.attached_media = JSON.stringify([{ media_fbid: photoId }]);
    }

    const response = await fetch(
      `https://graph.facebook.com/v18.0/${account.account_id}/feed`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postData),
      }
    );

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.message);
    }
    return data.id || null;
  } catch (error: any) {
    console.error("Facebook post error:", error);
    throw error;
  }
}

async function uploadFacebookPhoto(accessToken: string, pageId: string, imageUrl: string): Promise<string> {
  const response = await fetch(
    `https://graph.facebook.com/v18.0/${pageId}/photos`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        url: imageUrl,
        published: false,
      }),
    }
  );
  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  return data.id;
}

async function postToInstagram(account: any, content: string, mediaUrls: string[], hashtags: string[]): Promise<string | null> {
  // Instagram Graph API implementation
  // Note: Requires Instagram Business Account and proper permissions
  const accessToken = account.access_token;
  const instagramAccountId = account.metadata?.instagram_account_id || account.account_id;

  try {
    if (!mediaUrls || mediaUrls.length === 0) {
      throw new Error("Instagram requires at least one image");
    }

    // Create media container
    const hashtagString = hashtags.map((h) => `#${h.replace("#", "")}`).join(" ");
    const caption = `${content}\n\n${hashtagString}`;

    const createResponse = await fetch(
      `https://graph.facebook.com/v18.0/${instagramAccountId}/media`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image_url: mediaUrls[0],
          caption: caption.substring(0, 2200), // Instagram caption limit
        }),
      }
    );

    const createData = await createResponse.json();
    if (createData.error) {
      throw new Error(createData.error.message);
    }

    const containerId = createData.id;

    // Publish the media container
    const publishResponse = await fetch(
      `https://graph.facebook.com/v18.0/${instagramAccountId}/media_publish`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          creation_id: containerId,
        }),
      }
    );

    const publishData = await publishResponse.json();
    if (publishData.error) {
      throw new Error(publishData.error.message);
    }

    return publishData.id || null;
  } catch (error: any) {
    console.error("Instagram post error:", error);
    throw error;
  }
}

async function postToTwitter(account: any, content: string, mediaUrls: string[]): Promise<string | null> {
  // Twitter API v2 implementation
  // Note: Requires Twitter API v2 credentials
  const accessToken = account.access_token;
  const accessTokenSecret = account.metadata?.access_token_secret;

  try {
    // Twitter API v2 requires OAuth 1.0a signing
    // This is a simplified version - in production, use a proper OAuth library
    const tweetText = content.substring(0, 280); // Twitter character limit

    // For now, return a placeholder
    // In production, implement proper Twitter API v2 posting with media upload
    console.log("Twitter posting not fully implemented - requires OAuth 1.0a");
    return null;
  } catch (error: any) {
    console.error("Twitter post error:", error);
    throw error;
  }
}

async function postToLinkedIn(account: any, content: string, mediaUrls: string[]): Promise<string | null> {
  // LinkedIn API implementation
  // Note: Requires LinkedIn OAuth and proper permissions
  const accessToken = account.access_token;
  const personUrn = account.metadata?.person_urn || account.account_id;

  try {
    const postData: any = {
      author: `urn:li:person:${personUrn}`,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: {
            text: content,
          },
          shareMediaCategory: mediaUrls.length > 0 ? "IMAGE" : "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    };

    if (mediaUrls && mediaUrls.length > 0) {
      // Upload media to LinkedIn first
      const mediaUrn = await uploadLinkedInMedia(accessToken, mediaUrls[0]);
      postData.specificContent["com.linkedin.ugc.ShareContent"].media = [
        {
          status: "READY",
          media: mediaUrn,
        },
      ];
    }

    const response = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postData),
    });

    const data = await response.json();
    if (data.errorCode) {
      throw new Error(data.message);
    }
    return data.id || null;
  } catch (error: any) {
    console.error("LinkedIn post error:", error);
    throw error;
  }
}

async function uploadLinkedInMedia(accessToken: string, imageUrl: string): Promise<string> {
  // Upload media to LinkedIn and get URN
  // This is a simplified version
  const response = await fetch("https://api.linkedin.com/v2/assets?action=registerUpload", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
        owner: "urn:li:organization:YOUR_ORG_ID", // Replace with actual org ID
        serviceRelationships: [
          {
            relationshipType: "OWNER",
            identifier: "urn:li:userGeneratedContent",
          },
        ],
      },
    }),
  });
  const data = await response.json();
  return data.value.asset; // Return asset URN
}

