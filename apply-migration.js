const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabaseUrl = process.env.VITE_SUPABASE_URL;
// Service role key needed - this would need to be provided
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  console.error('Please provide SUPABASE_SERVICE_ROLE_KEY environment variable');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function applyMigration(filename) {
  const content = fs.readFileSync(filename, 'utf8');
  // Extract SQL after the comment block
  const sql = content.split('*/')[1].trim();

  console.log('Applying migration:', filename);
  console.log('SQL:', sql);

  const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql });

  if (error) {
    console.error('Error applying migration:', error);
    process.exit(1);
  }

  console.log('Migration applied successfully');
}

const migrationFile = process.argv[2] || 'supabase/migrations/20251021162000_drop_booking_participants_policy.sql';
applyMigration(migrationFile);
