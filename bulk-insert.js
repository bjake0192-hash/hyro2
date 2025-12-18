import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const OWNER_ID = '9506ca22-63c4-4bc2-9915-1e7f3f5d2d02';

// Read SQL file and execute
async function executeSQLBatches() {
  const sql = readFileSync('/tmp/final-listings.sql', 'utf8');
  const statements = sql.split(';').filter(s => s.trim()).slice(0, 1000);

  console.log(`Executing ${statements.length} INSERT statements`);

  let successCount = 0;
  let errorCount = 0;

  for (let i = 0; i < statements.length; i += 10) {
    const batch = statements.slice(i, i + 10);
    const batchSQL = batch.join(';') + ';';

    try {
      const { error } = await supabase.rpc('exec_sql', { sql_query: batchSQL });

      if (error) {
        console.error(`Batch ${Math.floor(i/10) + 1} error:`, error.message);
        errorCount += batch.length;
      } else {
        successCount += batch.length;
        if ((i + 10) % 100 === 0) {
          console.log(`Progress: ${successCount} inserted`);
        }
      }
    } catch (e) {
      console.error(`Batch ${Math.floor(i/10) + 1} exception:`, e.message);
      errorCount += batch.length;
    }
  }

  console.log(`\nComplete: ${successCount} successful, ${errorCount} errors`);
}

executeSQLBatches().catch(console.error);
