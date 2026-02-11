-- Migration to add site content to the AI knowledge base
-- This allows the chatbot to answer questions about the platform's features and mission.

INSERT INTO ai_knowledge_base (category, topic, language, content, priority)
VALUES 
-- How It Works
('platform', 'how it works', 'en', 'Hyro is a professional equipment hire marketplace. Here is how it works: 1. Browse and Search for equipment near you. 2. Book and Pay securely through our platform. 3. Pick up or get delivery of your equipment. 4. Return the equipment when you are done. We handle the insurance and verification to keep you safe.', 10),
('platform', 'booking process', 'en', 'To book equipment on Hyro: select your dates, choose any extras (like delivery), and complete the secure checkout. You will receive a confirmation once the owner accepts your request.', 9),
('platform', 'listing equipment', 'en', 'To list your equipment: click "List Equipment" in the menu, upload photos, set your pricing, and describe your item. Once verified, your listing will be visible to thousands of potential renters.', 9),
('platform', 'insurance', 'en', 'Hyro provides comprehensive insurance coverage for most rentals. This protects both owners and renters against accidental damage or theft during the hire period. Check our full insurance policy for details.', 8),
('platform', 'verification', 'en', 'We verify all users on Hyro to ensure a safe marketplace. This includes identity checks for renters and equipment condition checks for owners.', 8),

-- About Hyro
('company', 'about hyro', 'en', 'Hyro is the professional marketplace for equipment hire. Our mission is to make professional equipment accessible to everyone, everywhere, while helping owners monetize their idle assets.', 10),
('company', 'locations', 'en', 'Hyro is currently available in 12 countries, including the UK, USA, Ireland, Germany, Austria, Switzerland, France, Belgium, Netherlands, Spain, Italy, and Indonesia.', 10),
('company', 'mission', 'en', 'Our mission is to build the world''s most trusted and efficient equipment hire network, promoting a circular economy and reducing waste.', 7),

-- Support
('support', 'contact', 'en', 'You can contact Hyro support via email at support@usehyro.com or by calling our help line at 0800-HYRO-HELP. We are available Monday to Friday, 9am to 6pm GMT.', 10);

-- Indonesian translations
INSERT INTO ai_knowledge_base (category, topic, language, content, priority)
VALUES 
('platform', 'cara kerja', 'id', 'Hyro adalah marketplace penyewaan alat profesional. Cara kerjanya: 1. Cari alat di sekitar Anda. 2. Pesan dan Bayar dengan aman. 3. Ambil atau terima pengiriman. 4. Kembalikan alat setelah selesai. Kami menangani asuransi dan verifikasi.', 10),
('company', 'tentang hyro', 'id', 'Hyro adalah marketplace profesional untuk sewa alat. Misi kami adalah membuat alat profesional dapat diakses oleh siapa saja, di mana saja.', 10);
