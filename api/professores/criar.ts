import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autorização ausente' });
  }

  const token = authHeader.split(' ')[1];
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return res.status(500).json({ error: 'Configuração do Supabase incompleta no servidor' });
  }

  // Verify caller is admin
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser(token);
  if (userError || !user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada' });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: profRecord, error: profError } = await adminClient
    .from('professores')
    .select('papel, ativo')
    .eq('id', user.id)
    .single();

  if (profError || !profRecord || profRecord.papel !== 'admin' || !profRecord.ativo) {
    return res.status(403).json({ error: 'Acesso negado. Apenas administradores ativos podem gerenciar professores.' });
  }

  const { nome, email, pin, papel = 'professor' } = req.body;
  if (!nome || !email || !pin || pin.length < 4) {
    return res.status(400).json({ error: 'Nome, e-mail e PIN válidos são obrigatórios.' });
  }

  // Create auth user
  const { data: authData, error: authCreateError } = await adminClient.auth.admin.createUser({
    email,
    password: pin,
    email_confirm: true,
  });

  if (authCreateError || !authData.user) {
    return res.status(400).json({ error: authCreateError?.message || 'Erro ao criar usuário no Auth' });
  }

  const newUserId = authData.user.id;

  // Insert into professores
  const { error: insertError } = await adminClient.from('professores').insert({
    id: newUserId,
    nome,
    email,
    papel,
    ativo: true,
  });

  if (insertError) {
    // Rollback auth user if insertion fails
    await adminClient.auth.admin.deleteUser(newUserId);
    return res.status(400).json({ error: insertError.message || 'Erro ao inserir professor na tabela' });
  }

  return res.status(200).json({ success: true, id: newUserId });
}
