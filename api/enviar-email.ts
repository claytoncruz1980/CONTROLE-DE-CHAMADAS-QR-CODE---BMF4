import nodemailer from 'nodemailer';
import { requireProfessor } from './_lib/requireProfessor';
 
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
 
/**
 * Só aceita o link do telão deste mesmo app: mesmo endereço de onde veio o pedido
 * (ou um dos endereços em APP_ALLOWED_HOSTS), caminho /telao/... e com a chave ?k=.
 * Impede usar o envio para disparar links de outros sites (phishing).
 */
function linkPermitido(raw: string, req: any): boolean {
  try {
    const u = new URL(raw);
    const hostReq = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const extras = (process.env.APP_ALLOWED_HOSTS || '')
      .split(',')
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean);
    const host = u.host.toLowerCase();
    const hostOk = host === hostReq || extras.includes(host);
    const protoOk = u.protocol === 'https:' || (u.protocol === 'http:' && /^localhost(:\d+)?$/.test(host));
    return hostOk && protoOk && u.pathname.startsWith('/telao/') && u.searchParams.has('k');
  } catch {
    return false;
  }
}
 
/** Limite simples por professor (melhor esforço: vale por instância do servidor). */
const envios = new Map<string, number[]>();
function excedeuLimite(chave: string, max = 10, janelaMs = 10 * 60 * 1000): boolean {
  const agora = Date.now();
  const recentes = (envios.get(chave) || []).filter((t) => agora - t < janelaMs);
  if (recentes.length >= max) {
    envios.set(chave, recentes);
    return true;
  }
  recentes.push(agora);
  envios.set(chave, recentes);
  return false;
}
 
function getEmailProviderConfig() {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHostEnv = process.env.SMTP_HOST?.trim();
 
  if (resendApiKey) {
    return {
      provider: 'resend' as const,
      resendApiKey,
      from: process.env.EMAIL_FROM?.trim() || 'BMF4 Neuro <onboarding@resend.dev>',
    };
  }
 
  if (smtpUser && smtpPass) {
    const isGmail = /@(gmail|googlemail)\.com$/i.test(smtpUser);
    const host = smtpHostEnv || (isGmail ? 'smtp.gmail.com' : '');
    if (host) {
      const port = Number(process.env.SMTP_PORT || 465);
      return {
        provider: 'smtp' as const,
        host,
        port,
        secure: port === 465,
        user: smtpUser,
        pass: smtpPass,
        from: process.env.EMAIL_FROM?.trim() || `"BMF4 Neuro" <${smtpUser}>`,
      };
    }
  }
 
  return null;
}
 
function buildHtmlEmail({
  link,
  turmaNome,
  disciplinaNome,
  professorNome,
}: {
  link: string;
  turmaNome?: string;
  disciplinaNome?: string;
  professorNome?: string;
}) {
  const safeLink = escapeHtml(link);
  const detalhes = [disciplinaNome, turmaNome].filter((v): v is string => Boolean(v)).map(escapeHtml).join(' - ');
  const safeProfessor = professorNome ? escapeHtml(professorNome) : 'Docente BMF4';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:16px;background-color:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#1e293b;font-size:14px;line-height:1.6;">
  <div style="max-width:560px;margin:0 auto;">
    <p style="margin:0 0 12px;">Olá,</p>
    <p style="margin:0 0 12px;">
      ${safeProfessor} compartilhou o acesso ao telão da chamada${detalhes ? ` (${detalhes})` : ''} para projeção em sala de aula.
    </p>
    <p style="margin:0 0 16px;word-break:break-all;">
      <a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="color:#0f766e;text-decoration:underline;">${safeLink}</a>
    </p>
    <p style="margin:0 0 12px;color:#475569;font-size:13px;">
      Ao abrir a página no computador conectado ao projetor da sala, pressione F11 para visualizar em tela cheia.
    </p>
    <p style="margin:16px 0 0;color:#475569;font-size:13px;">
      Atenciosamente,<br />
      Chamada BMF4 - Medicina Uninove
    </p>
  </div>
</body>
</html>`;
}
 
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
 
  if (req.method === 'GET') {
    const auth = await requireProfessor(req, res);
    if (!auth) return;
    const cfg = getEmailProviderConfig();
    return res.status(200).json({
      configured: Boolean(cfg),
      provider: cfg?.provider || null,
    });
  }
 
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
 
  const auth = await requireProfessor(req, res);
  if (!auth) return;
 
  const cfg = getEmailProviderConfig();
  if (!cfg) {
    return res.status(503).json({
      code: 'EMAIL_NOT_CONFIGURED',
      error: 'Envio direto pelo servidor ainda não configurado (configure RESEND_API_KEY ou SMTP_USER/SMTP_PASS na Vercel).',
    });
  }
 
  const { to, subject, text, link, turmaNome, disciplinaNome } = req.body || {};
 
  const rawRecipients: string[] = Array.isArray(to)
    ? to.map((v: any) => String(v || '').trim().toLowerCase())
    : String(to || '')
        .split(/[,;\s]+/)
        .map((v) => v.trim().toLowerCase());
 
  const recipients = Array.from(new Set(rawRecipients.filter(Boolean)));
  if (recipients.length === 0) {
    return res.status(400).json({ error: 'Informe pelo menos um e-mail de destino.' });
  }
  if (recipients.length > 5) {
    return res.status(400).json({ error: 'Informe no máximo 5 destinatários por envio.' });
  }
  const invalid = recipients.find((email) => !EMAIL_RE.test(email));
  if (invalid) {
    return res.status(400).json({ error: `Endereço de e-mail inválido: ${invalid}` });
  }
 
  // Opcional: restringe os destinatários a certos domínios (ex.: EMAIL_ALLOWED_DOMAINS=gmail.com,uninove.br)
  const dominiosPermitidos = (process.env.EMAIL_ALLOWED_DOMAINS || '')
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  if (dominiosPermitidos.length > 0) {
    const fora = recipients.find((email) => !dominiosPermitidos.includes(email.split('@')[1]));
    if (fora) {
      return res.status(400).json({ error: `Destino não permitido: ${fora}` });
    }
  }
 
  // Textos sempre como texto, sem quebras de linha no assunto e com tamanho limitado
  const cleanSubject =
    String(subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150) || 'Telão BMF4 – Link de Chamada';
  const cleanText = String(text || '').trim().slice(0, 1500);
  const cleanLink = String(link || '').trim().slice(0, 600);
  const safeTurma = turmaNome ? String(turmaNome).slice(0, 80) : undefined;
  const safeDisciplina = disciplinaNome ? String(disciplinaNome).slice(0, 80) : undefined;
 
  if (!linkPermitido(cleanLink, req)) {
    return res.status(400).json({ error: 'Link do telão inválido.' });
  }
 
  const chaveLimite = String((auth.professor as any).id ?? auth.professor.email ?? auth.professor.nome ?? 'prof');
  if (excedeuLimite(chaveLimite)) {
    return res.status(429).json({ error: 'Muitos envios em pouco tempo. Aguarde alguns minutos e tente de novo.' });
  }
 
  const html = buildHtmlEmail({
    link: cleanLink,
    turmaNome: safeTurma,
    disciplinaNome: safeDisciplina,
    professorNome: auth.professor.nome,
  });

  const fallbackText = [
    'Olá,',
    '',
    `${auth.professor.nome || 'Docente BMF4'} compartilhou o acesso do telão da chamada:`,
    '',
    cleanLink,
    '',
    'Atenciosamente,',
    'Chamada BMF4 - Medicina Uninove',
  ].join('\n');

  try {
    if (cfg.provider === 'resend') {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.from,
          to: recipients,
          subject: cleanSubject,
          text: cleanText || fallbackText,
          html,
        }),
      });

      const payload: any = await response.json().catch(() => ({}));
      if (!response.ok) {
        return res.status(502).json({
          error: payload?.message || payload?.error || 'Falha ao enviar e-mail pelo provedor Resend.',
        });
      }

      return res.status(200).json({
        success: true,
        provider: 'resend',
        messageId: payload?.id || null,
        recipients,
      });
    }

    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });

    const profEmail = String(auth.professor.email || '').trim().toLowerCase();
    const replyTo = profEmail && profEmail === cfg.user.toLowerCase() ? profEmail : undefined;

    const info = await transporter.sendMail({
      from: cfg.from,
      to: recipients.join(', '),
      ...(replyTo ? { replyTo } : {}),
      subject: cleanSubject,
      text: cleanText || fallbackText,
      html,
    });
 
    return res.status(200).json({
      success: true,
      provider: 'smtp',
      messageId: info.messageId,
      recipients,
    });
  } catch (err: any) {
    console.error('Erro ao enviar e-mail:', err);
    return res.status(500).json({
      error: err?.message || 'Erro interno ao enviar e-mail.',
    });
  }
}
 