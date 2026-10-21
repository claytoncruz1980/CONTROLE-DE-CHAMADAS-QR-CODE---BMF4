import { requireAdmin } from '../_lib/requireAdmin';

// Atualiza nome, e-mail, papel, ativo e (opcionalmente) o PIN de um professor.
// O e-mail precisa mudar também no Auth, porque o login usa o e-mail do Auth.
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const { adminClient } = auth;
  const { id, nome, email, papel, ativo, pin } = req.body || {};

  if (!id) {
    return res.status(400).json({ error: 'ID do professor não informado.' });
  }
  if (pin !== undefined && pin !== null && pin !== '' && !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: 'O PIN deve ter exatamente 6 dígitos numéricos.' });
  }
  if (papel !== undefined && !['admin', 'professor'].includes(papel)) {
    return res.status(400).json({ error: 'Papel inválido.' });
  }

  const { data: atual, error: atualError } = await adminClient
    .from('professores')
    .select('id, email, papel, ativo')
    .eq('id', id)
    .maybeSingle();

  if (atualError) return res.status(500).json({ error: atualError.message });
  if (!atual) return res.status(404).json({ error: 'Professor não encontrado.' });

  // Nunca deixar o sistema sem administrador ativo
  const virariaNaoAdmin = atual.papel === 'admin' && atual.ativo && (papel === 'professor' || ativo === false);
  if (virariaNaoAdmin) {
    const { data: admins } = await adminClient
      .from('professores')
      .select('id')
      .eq('papel', 'admin')
      .eq('ativo', true);
    if (!admins || admins.filter((a: any) => a.id !== id).length === 0) {
      return res.status(400).json({ error: 'Não é possível rebaixar ou desativar o único administrador ativo.' });
    }
  }

  const emailClean = typeof email === 'string' ? email.trim().toLowerCase() : undefined;
  const targetEmail = emailClean || atual.email;

  // 1) Auth (e-mail / PIN) - Garante que o usuário existe no Auth do Supabase
  try {
    const { data: userCheck } = await adminClient.auth.admin.getUserById(id);
    if (!userCheck?.user) {
      // Se não existe no Auth, cria com o ID correspondente
      const passwordToUse = (pin && /^\d{6}$/.test(pin)) ? pin : '123456';
      await adminClient.auth.admin.createUser({
        id: id,
        email: targetEmail,
        password: passwordToUse,
        email_confirm: true,
      });
    } else {
      // Se existe, atualiza email e/ou senha se fornecidos
      const authUpdate: any = {};
      if (emailClean && emailClean !== userCheck.user.email) {
        authUpdate.email = emailClean;
        authUpdate.email_confirm = true;
      }
      if (pin && /^\d{6}$/.test(pin)) {
        authUpdate.password = pin;
      }
      if (Object.keys(authUpdate).length > 0) {
        const { error: authError } = await adminClient.auth.admin.updateUserById(id, authUpdate);
        if (authError) {
          return res.status(400).json({ error: authError.message });
        }
      }
    }
  } catch (authEx: any) {
    console.error('Aviso ao sincronizar Auth:', authEx);
  }

  // 2) Tabela professores
  const rowUpdate: any = {};
  if (typeof nome === 'string' && nome.trim()) rowUpdate.nome = nome.trim();
  if (emailClean) rowUpdate.email = emailClean;
  if (papel) rowUpdate.papel = papel;
  if (typeof ativo === 'boolean') rowUpdate.ativo = ativo;

  if (Object.keys(rowUpdate).length > 0) {
    const { error: rowError } = await adminClient.from('professores').update(rowUpdate).eq('id', id);
    if (rowError) {
      return res.status(500).json({ error: rowError.message });
    }
  }

  return res.status(200).json({ success: true });
}
