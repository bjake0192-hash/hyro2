/*
  # Social Media Management System
  
  Creates tables for managing social media accounts, posts, and analytics.
  
  ## Tables
  - social_media_accounts: Connected social media accounts (Facebook, Instagram, Twitter, LinkedIn)
  - social_media_posts: Posts created and scheduled
  - social_media_post_platforms: Junction table for posts published to multiple platforms
  - social_media_analytics: Analytics data for posts (likes, comments, shares, etc.)
  - social_media_templates: Reusable post templates (e.g., careers posts)
*/

-- Social Media Accounts Table
CREATE TABLE IF NOT EXISTS social_media_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  platform text NOT NULL CHECK (platform IN ('facebook', 'instagram', 'twitter', 'linkedin', 'tiktok')),
  account_name text NOT NULL,
  account_id text NOT NULL, -- Platform-specific account ID
  access_token text NOT NULL, -- Encrypted OAuth token
  refresh_token text, -- For token refresh
  token_expires_at timestamptz,
  is_active boolean DEFAULT true,
  metadata jsonb DEFAULT '{}'::jsonb, -- Platform-specific metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, platform, account_id)
);

-- Social Media Templates Table (must be created before posts table due to foreign key)
CREATE TABLE IF NOT EXISTS social_media_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  description text,
  template_type text DEFAULT 'general' CHECK (template_type IN ('general', 'careers', 'product', 'announcement', 'promotion')),
  content_template text NOT NULL, -- Template with variables like {{title}}, {{description}}
  default_hashtags text[] DEFAULT '{}',
  default_platforms text[] DEFAULT '{}',
  media_template jsonb DEFAULT '{}'::jsonb, -- Template for media selection
  variables jsonb DEFAULT '{}'::jsonb, -- Available variables and their descriptions
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Social Media Posts Table
CREATE TABLE IF NOT EXISTS social_media_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  template_id uuid REFERENCES social_media_templates(id) ON DELETE SET NULL,
  content text NOT NULL,
  optimized_content jsonb DEFAULT '{}'::jsonb, -- Platform-specific optimized content
  media_urls text[] DEFAULT '{}', -- Array of image/video URLs
  hashtags text[] DEFAULT '{}', -- Suggested and selected hashtags
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'failed', 'cancelled')),
  scheduled_at timestamptz, -- When to publish
  published_at timestamptz, -- When actually published
  platforms text[] DEFAULT '{}', -- Which platforms to publish to
  platform_post_ids jsonb DEFAULT '{}'::jsonb, -- Platform-specific post IDs
  metadata jsonb DEFAULT '{}'::jsonb, -- Additional metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Social Media Post Platforms Junction Table (for tracking individual platform posts)
CREATE TABLE IF NOT EXISTS social_media_post_platforms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES social_media_posts(id) ON DELETE CASCADE NOT NULL,
  account_id uuid REFERENCES social_media_accounts(id) ON DELETE CASCADE NOT NULL,
  platform text NOT NULL,
  platform_post_id text, -- Post ID from the platform
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'failed')),
  published_at timestamptz,
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(post_id, account_id)
);

-- Social Media Analytics Table
CREATE TABLE IF NOT EXISTS social_media_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES social_media_posts(id) ON DELETE CASCADE NOT NULL,
  platform_post_id uuid REFERENCES social_media_post_platforms(id) ON DELETE CASCADE NOT NULL,
  platform text NOT NULL,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb, -- {likes, comments, shares, views, clicks, etc.}
  fetched_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(platform_post_id, fetched_at)
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_social_media_accounts_user_id ON social_media_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_media_accounts_platform ON social_media_accounts(platform);
CREATE INDEX IF NOT EXISTS idx_social_media_posts_user_id ON social_media_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_media_posts_status ON social_media_posts(status);
CREATE INDEX IF NOT EXISTS idx_social_media_posts_scheduled_at ON social_media_posts(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_social_media_post_platforms_post_id ON social_media_post_platforms(post_id);
CREATE INDEX IF NOT EXISTS idx_social_media_analytics_post_id ON social_media_analytics(post_id);
CREATE INDEX IF NOT EXISTS idx_social_media_templates_user_id ON social_media_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_social_media_templates_type ON social_media_templates(template_type);

-- Enable RLS
ALTER TABLE social_media_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_media_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_media_post_platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_media_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_media_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies for social_media_accounts
CREATE POLICY "Users can view their own social media accounts"
  ON social_media_accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all social media accounts"
  ON social_media_accounts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_master_admin = true OR profiles.is_admin = true)
    )
  );

CREATE POLICY "Users can insert their own social media accounts"
  ON social_media_accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own social media accounts"
  ON social_media_accounts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own social media accounts"
  ON social_media_accounts FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for social_media_posts
CREATE POLICY "Users can view their own posts"
  ON social_media_posts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all posts"
  ON social_media_posts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_master_admin = true OR profiles.is_admin = true)
    )
  );

CREATE POLICY "Users can insert their own posts"
  ON social_media_posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own posts"
  ON social_media_posts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own posts"
  ON social_media_posts FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for social_media_post_platforms
CREATE POLICY "Users can view platform posts for their posts"
  ON social_media_post_platforms FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM social_media_posts
      WHERE social_media_posts.id = social_media_post_platforms.post_id
      AND social_media_posts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert platform posts for their posts"
  ON social_media_post_platforms FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM social_media_posts
      WHERE social_media_posts.id = social_media_post_platforms.post_id
      AND social_media_posts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update platform posts for their posts"
  ON social_media_post_platforms FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM social_media_posts
      WHERE social_media_posts.id = social_media_post_platforms.post_id
      AND social_media_posts.user_id = auth.uid()
    )
  );

-- RLS Policies for social_media_analytics
CREATE POLICY "Users can view analytics for their posts"
  ON social_media_analytics FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM social_media_posts
      JOIN social_media_post_platforms ON social_media_post_platforms.post_id = social_media_posts.id
      WHERE social_media_post_platforms.id = social_media_analytics.platform_post_id
      AND social_media_posts.user_id = auth.uid()
    )
  );

CREATE POLICY "System can insert analytics"
  ON social_media_analytics FOR INSERT
  WITH CHECK (true);

-- RLS Policies for social_media_templates
CREATE POLICY "Users can view their own templates"
  ON social_media_templates FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all templates"
  ON social_media_templates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_master_admin = true OR profiles.is_admin = true)
    )
  );

CREATE POLICY "Users can insert their own templates"
  ON social_media_templates FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own templates"
  ON social_media_templates FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own templates"
  ON social_media_templates FOR DELETE
  USING (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_social_media_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_social_media_accounts_updated_at
  BEFORE UPDATE ON social_media_accounts
  FOR EACH ROW
  EXECUTE FUNCTION update_social_media_updated_at();

CREATE TRIGGER update_social_media_posts_updated_at
  BEFORE UPDATE ON social_media_posts
  FOR EACH ROW
  EXECUTE FUNCTION update_social_media_updated_at();

CREATE TRIGGER update_social_media_post_platforms_updated_at
  BEFORE UPDATE ON social_media_post_platforms
  FOR EACH ROW
  EXECUTE FUNCTION update_social_media_updated_at();

CREATE TRIGGER update_social_media_templates_updated_at
  BEFORE UPDATE ON social_media_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_social_media_updated_at();

