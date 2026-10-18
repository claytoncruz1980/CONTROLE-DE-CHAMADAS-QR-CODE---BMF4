import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    // Also allow query param secret for easy cron testing
    const qSecret = req.query?.secret;
    if (qSecret !== cronSecret) {
      return res.status(401).json({ error: 'Unauthorized cron request' });
    }
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: 'Supabase credentials missing' });
  }

  const client = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { data, error } = await client.from('turmas').select('id').limit(1);

  if (error) {
    return res.status(500).json({ success: false, error: error.message });
  }

  return res.status(200).json({ success: true, timestamp: new Date().toISOString(), count: data?.length || 0 });
}
