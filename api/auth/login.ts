import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email, pin } = req.body;
  if (!email || !pin || typeof pin !== 'string') {
    return res.status(400).json({ error: 'E-mail e PIN são obrigatórios.' });
  }

  const emailClean = email.trim().toLowerCase();
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey || !supabaseAnonKey) {
    return res.status(500).json({ error: 'Configuração do Supabase incompleta no servidor' });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  // 1. Verificar bloqueio por tentativas excessivas
  const { data: tentativaRecord } = await adminClient
    .from('tentativas_login')
    .select('tentativas, bloqueado_ate')
    .eq('email', emailClean)
    .maybeSingle();

  const now = new Date();
  if (tentativaRecord && tentativaRecord.bloqueado_ate) {
    const bloqueadoAte = new Date(tentativaRecord.bloqueado_ate);
    if (bloqueadoAte > now) {
      const minutosRestantes = Math.ceil((bloqueadoAte.getTime() - now.getTime()) / 60000);
      return res.status(429).json({
        error: `Muitas tentativas, tente em ${minutosRestantes} minuto(s).`,
      });
    }
  }

  // 2. Tentar autenticação usando cliente anon
  const authClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
    email: emailClean,
    password: pin.trim(),
  });

  if (authError || !authData.session) {
    // Registrar falha de tentativa
    const currentTentativas = (tentativaRecord?.tentativas || 0) + 1;
    const bloqueadoAte = currentTentativas >= 5 ? new Date(now.getTime() + 15 * 60000).toISOString() : null;

    await adminClient.from('tentativas_login').upsert({
      email: emailClean,
      tentativas: currentTentativas,
      bloqueado_ate: bloqueadoAte,
      updated_at: now.toISOString(),
    });

    if (bloqueadoAte) {
      return res.status(429).json({
        error: 'Muitas tentativas incorretas. Conta temporariamente bloqueada por 15 minutos.',
      });
    }

    return res.status(401).json({ error: 'PIN incorreto.' });
  }

  // 3. Sucesso: zerar tentativas
  await adminClient.from('tentativas_login').upsert({
    email: emailClean,
    tentativas: 0,
    bloqueado_ate: null,
    updated_at: now.toISOString(),
  });

  return res.status(200).json({
    success: true,
    session: authData.session,
    user: authData.user,
  });
}
