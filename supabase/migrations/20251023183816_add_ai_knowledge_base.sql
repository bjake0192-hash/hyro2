/*
  # AI Knowledge Base System

  1. New Tables
    - `ai_knowledge_base`
      - `id` (uuid, primary key)
      - `category` (text) - Type of knowledge (chatbot_faq, platform_policy, equipment_data, pricing_guidance)
      - `topic` (text) - Specific topic or question
      - `content` (text) - The knowledge content or answer
      - `metadata` (jsonb) - Additional structured data
      - `language` (text) - Language code (en, id, etc.)
      - `priority` (integer) - Higher priority items are preferred
      - `is_active` (boolean) - Enable/disable specific knowledge
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `ai_conversation_history`
      - `id` (uuid, primary key)
      - `user_id` (uuid, nullable) - References profiles, null for anonymous
      - `conversation_id` (text) - Session identifier
      - `role` (text) - user or assistant
      - `message` (text) - The message content
      - `created_at` (timestamptz)
    
    - `listing_ai_suggestions`
      - `id` (uuid, primary key)
      - `listing_id` (uuid) - References listings
      - `suggestion_type` (text) - description, pricing, category, specifications
      - `suggested_value` (text)
      - `confidence` (numeric) - 0-1 score
      - `applied` (boolean) - Whether suggestion was used
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Public read access to ai_knowledge_base (active items only)
    - Users can read their own conversation history
    - Users can read suggestions for their own listings
*/

-- Create ai_knowledge_base table
CREATE TABLE IF NOT EXISTS ai_knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  topic text NOT NULL,
  content text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  language text DEFAULT 'en',
  priority integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create ai_conversation_history table
CREATE TABLE IF NOT EXISTS ai_conversation_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  conversation_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create listing_ai_suggestions table
CREATE TABLE IF NOT EXISTS listing_ai_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES listings(id) ON DELETE CASCADE,
  suggestion_type text NOT NULL,
  suggested_value text NOT NULL,
  confidence numeric DEFAULT 0.5 CHECK (confidence >= 0 AND confidence <= 1),
  applied boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_ai_knowledge_category ON ai_knowledge_base(category, is_active);
CREATE INDEX IF NOT EXISTS idx_ai_knowledge_language ON ai_knowledge_base(language, is_active);
CREATE INDEX IF NOT EXISTS idx_conversation_user ON ai_conversation_history(user_id, conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_created ON ai_conversation_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_suggestions ON listing_ai_suggestions(listing_id);

-- Enable RLS
ALTER TABLE ai_knowledge_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing_ai_suggestions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ai_knowledge_base
CREATE POLICY "Anyone can view active knowledge"
  ON ai_knowledge_base FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage knowledge"
  ON ai_knowledge_base FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- RLS Policies for ai_conversation_history
CREATE POLICY "Users can view own conversations"
  ON ai_conversation_history FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "Users can insert own conversations"
  ON ai_conversation_history FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- RLS Policies for listing_ai_suggestions
CREATE POLICY "Users can view suggestions for own listings"
  ON listing_ai_suggestions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_ai_suggestions.listing_id
      AND listings.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert suggestions for own listings"
  ON listing_ai_suggestions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_ai_suggestions.listing_id
      AND listings.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update suggestions for own listings"
  ON listing_ai_suggestions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_ai_suggestions.listing_id
      AND listings.owner_id = auth.uid()
    )
  );

-- Insert initial knowledge base data
INSERT INTO ai_knowledge_base (category, topic, content, language, priority) VALUES
-- Platform basics (English)
('chatbot_faq', 'platform_name', 'The platform is called Hyro - a professional equipment hire marketplace connecting equipment owners with renters.', 'en', 100),
('chatbot_faq', 'how_it_works', 'Hyro works by allowing equipment owners to list their machinery, tools, and vehicles for rent. Renters can search by location and date, browse available equipment, and send booking requests. Once confirmed, payment is processed securely and equipment can be collected or delivered.', 'en', 90),
('chatbot_faq', 'regions', 'Hyro currently operates in the United Kingdom (GB) and Indonesia (ID). Select your region when signing up to see equipment available in your area.', 'en', 95),

-- Platform basics (Indonesian)
('chatbot_faq', 'platform_name', 'Platform ini bernama Hyro - pasar sewa peralatan profesional yang menghubungkan pemilik peralatan dengan penyewa.', 'id', 100),
('chatbot_faq', 'how_it_works', 'Hyro bekerja dengan memungkinkan pemilik peralatan untuk mendaftarkan mesin, alat, dan kendaraan mereka untuk disewa. Penyewa dapat mencari berdasarkan lokasi dan tanggal, menjelajahi peralatan yang tersedia, dan mengirim permintaan pemesanan. Setelah dikonfirmasi, pembayaran diproses dengan aman dan peralatan dapat diambil atau dikirim.', 'id', 90),
('chatbot_faq', 'regions', 'Hyro saat ini beroperasi di Inggris Raya (GB) dan Indonesia (ID). Pilih wilayah Anda saat mendaftar untuk melihat peralatan yang tersedia di area Anda.', 'id', 95),

-- Listing equipment
('chatbot_faq', 'create_listing', 'To list equipment: 1) Sign in to your account 2) Click "My Listings" in the menu 3) Click "Create New Listing" 4) Fill in equipment details, pricing, location, and upload photos 5) Set your availability calendar 6) Publish your listing', 'en', 85),
('chatbot_faq', 'create_listing', 'Untuk mendaftarkan peralatan: 1) Masuk ke akun Anda 2) Klik "Daftar Saya" di menu 3) Klik "Buat Daftar Baru" 4) Isi detail peralatan, harga, lokasi, dan unggah foto 5) Atur kalender ketersediaan Anda 6) Publikasikan daftar Anda', 'id', 85),

-- Categories
('platform_policy', 'categories', 'Available categories: Construction Equipment, Vehicles, Power Tools, Gardening Equipment, Industrial Machinery, Event Equipment, Cleaning Equipment, Electronics & Tech', 'en', 80),
('platform_policy', 'categories', 'Kategori yang tersedia: Peralatan Konstruksi, Kendaraan, Alat Listrik, Peralatan Berkebun, Mesin Industri, Peralatan Acara, Peralatan Pembersihan, Elektronik & Teknologi', 'id', 80),

-- Booking process
('chatbot_faq', 'booking_process', 'To book equipment: 1) Search for equipment by location and dates 2) Click on an item you want 3) Select your rental period 4) Click "Request Booking" 5) Provide delivery details if needed 6) Wait for owner confirmation 7) Make payment when confirmed 8) Receive equipment', 'en', 85),
('chatbot_faq', 'booking_process', 'Untuk memesan peralatan: 1) Cari peralatan berdasarkan lokasi dan tanggal 2) Klik item yang Anda inginkan 3) Pilih periode sewa Anda 4) Klik "Minta Pemesanan" 5) Berikan detail pengiriman jika diperlukan 6) Tunggu konfirmasi pemilik 7) Lakukan pembayaran saat dikonfirmasi 8) Terima peralatan', 'id', 85),

-- Payment
('platform_policy', 'payment_methods', 'We accept all major credit and debit cards via Stripe. Payment is only charged after the owner confirms your booking. Funds are held securely and released to the owner after successful equipment handover.', 'en', 80),
('platform_policy', 'payment_methods', 'Kami menerima semua kartu kredit dan debit utama melalui Stripe. Pembayaran hanya dikenakan setelah pemilik mengkonfirmasi pemesanan Anda. Dana disimpan dengan aman dan dilepaskan kepada pemilik setelah penyerahan peralatan berhasil.', 'id', 80),

-- Pricing guidance
('pricing_guidance', 'daily_rate_calculation', 'Daily rates typically include: equipment cost amortization, maintenance, insurance, and profit margin. Consider market rates for similar equipment in your area.', 'en', 70),
('pricing_guidance', 'delivery_fees', 'Delivery fees should cover fuel, driver time, and vehicle wear. Typical range: £20-100 depending on distance and equipment size.', 'en', 70),

-- Contact/Support
('chatbot_faq', 'contact_support', 'Contact support at support@usehyro.com or call 0800-HYRO-HELP (0800-4976-4357). Available Monday to Friday, 9am-6pm GMT.', 'en', 90),
('chatbot_faq', 'contact_support', 'Hubungi dukungan di support@usehyro.com atau telepon 0800-HYRO-HELP (0800-4976-4357). Tersedia Senin hingga Jumat, 9am-6pm GMT.', 'id', 90),

-- Equipment data for AI enrichment
('equipment_data', 'construction_brands', '["JCB", "Caterpillar", "CAT", "Komatsu", "Volvo", "Hitachi", "Doosan", "Hyundai", "Liebherr", "Terex", "Case", "New Holland", "Bobcat"]', 'en', 60),
('equipment_data', 'vehicle_brands', '["Ford", "Mercedes", "Iveco", "MAN", "Scania", "DAF", "Volvo", "Renault", "Peugeot", "Citroen", "Volkswagen", "Toyota", "Nissan"]', 'en', 60),
('equipment_data', 'tool_brands', '["DeWalt", "Makita", "Bosch", "Milwaukee", "Hilti", "Festool", "Ryobi", "Black+Decker", "Stanley", "Metabo"]', 'en', 60);
