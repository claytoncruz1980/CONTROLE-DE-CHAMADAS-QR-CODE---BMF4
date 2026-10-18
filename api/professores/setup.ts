import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: 'Configuração do Supabase incompleta no servidor' });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  // Double check if professores is empty
  const { count, error: countError } = await adminClient
    .from('professores')
    .select('*', { count: 'exact', head: true });

  if (countError) {
    return res.status(500).json({ error: countError.message });
  }

  if (count && count > 0) {
    return res.status(403).json({ error: 'O sistema já possui administradores cadastrados. Use o painel administrativo.' });
  }

  const { nome, email, pin } = req.body;
  if (!nome || !email || !pin || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: 'Nome, e-mail e PIN de exatamente 6 dígitos numéricos são obrigatórios.' });
  }

  const emailClean = email.trim().toLowerCase();

  const { data: authData, error: authCreateError } = await adminClient.auth.admin.createUser({
    email: emailClean,
    password: pin,
    email_confirm: true,
  });

  if (authCreateError || !authData.user) {
    return res.status(400).json({ error: authCreateError?.message || 'Erro ao criar usuário no Auth' });
  }

  const newUserId = authData.user.id;

  const { error: insertError } = await adminClient.from('professores').insert({
    id: newUserId,
    nome,
    email: emailClean,
    papel: 'admin',
    ativo: true,
  });

  if (insertError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return res.status(400).json({ error: insertError.message || 'Erro ao inserir professor administrador' });
  }

  return res.status(200).json({ success: true, id: newUserId });
}
