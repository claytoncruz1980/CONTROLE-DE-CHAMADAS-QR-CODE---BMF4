import { supabase } from './supabase';

const STORAGE_LAST_EMAIL = 'bmf4_email_destino';
const STORAGE_LEGACY_TELAO_EMAIL = 'bmf4_email_telao';
const STORAGE_RECENT_EMAILS = 'bmf4_recent_emails';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface TelaoShareInput {
  chamadaId: string;
  telaoKey: string;
  periodo?: string;
  titulo?: string;
  turmaNome?: string;
  disciplinaNome?: string;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /android|iphone|ipad|ipod|mobile/i.test(ua);
}

export function buildTelaoShareContent(input: TelaoShareInput) {
  const periodo = input.periodo || '1a';
  const publicLink = `${window.location.origin}/telao/${input.chamadaId}?k=${encodeURIComponent(input.telaoKey)}&p=${encodeURIComponent(periodo)}`;

  const partesTitulo = [input.disciplinaNome || input.titulo || 'Aula', input.turmaNome].filter(Boolean);
  const periodoLabel =
    periodo === '2a' ? '2ª Aula' : periodo === 'integral' ? 'Período Integral' : '1ª Aula';
  const dataHoje = new Date().toLocaleDateString('pt-BR');
  const contexto = partesTitulo.join(' - ');

  const assunto = `Acesso ao Telão de Chamada (${contexto}) - ${dataHoje}`;

  const corpo = [
    'Olá,',
    '',
    `Segue o acesso do telão da chamada (${contexto}, ${periodoLabel}) para abrir no computador ou projetor da sala:`,
    '',
    publicLink,
    '',
    'Se desejar visualizar em tela cheia para os alunos registrarem a presença, pressione F11 após abrir a página.',
    '',
    'Atenciosamente,',
    'Chamada BMF4 - Medicina Uninove',
  ].join('\n');

  return { publicLink, assunto, corpo };
}

export function parseRecipients(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

export function formatRecipients(raw: string): string {
  return Array.from(new Set(parseRecipients(raw))).join(', ');
}

export function findInvalidEmail(raw: string): string | null {
  const list = parseRecipients(raw);
  for (const item of list) {
    if (!EMAIL_RE.test(item)) return item;
  }
  return null;
}

export function buildGmailWebUrl(toRaw: string, subject: string, body: string): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    su: subject,
    body,
  });
  const to = formatRecipients(toRaw);
  if (to) {
    params.set('to', to);
  }
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildOutlookWebUrl(toRaw: string, subject: string, body: string): string {
  const params = new URLSearchParams({
    subject,
    body,
  });
  const to = formatRecipients(toRaw);
  if (to) {
    params.set('to', to);
  }
  return `https://outlook.office.com/mail/deeplink/compose?${params.toString()}`;
}

export function buildMailtoUrl(toRaw: string, subject: string, body: string): string {
  const to = formatRecipients(toRaw);
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function getSavedEmail(fallbackEmail = ''): string {
  try {
    return (
      localStorage.getItem(STORAGE_LAST_EMAIL) ||
      localStorage.getItem(STORAGE_LEGACY_TELAO_EMAIL) ||
      fallbackEmail ||
      ''
    );
  } catch {
    return fallbackEmail || '';
  }
}

export function getRecentEmails(currentEmail = ''): string[] {
  const list: string[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_EMAILS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && EMAIL_RE.test(item.trim().toLowerCase())) {
            list.push(item.trim().toLowerCase());
          }
        }
      }
    }
    for (const legacyKey of [STORAGE_LAST_EMAIL, STORAGE_LEGACY_TELAO_EMAIL]) {
      const legacy = localStorage.getItem(legacyKey);
      if (legacy) {
        for (const e of parseRecipients(legacy)) {
          if (EMAIL_RE.test(e)) list.push(e);
        }
      }
    }
  } catch {
    // ignore storage read errors
  }

  const normalizedCurrent = currentEmail.trim().toLowerCase();
  if (normalizedCurrent && EMAIL_RE.test(normalizedCurrent)) {
    list.push(normalizedCurrent);
  }

  return Array.from(new Set(list)).slice(0, 5);
}

export function saveEmailDestination(raw: string): string[] {
  const trimmed = raw.trim();
  try {
    localStorage.setItem(STORAGE_LAST_EMAIL, trimmed);
    localStorage.setItem(STORAGE_LEGACY_TELAO_EMAIL, trimmed);

    const validos = parseRecipients(trimmed).filter(e => EMAIL_RE.test(e));
    if (validos.length > 0) {
      const atuais = getRecentEmails();
      const atualizados = Array.from(new Set([...validos, ...atuais])).slice(0, 5);
      localStorage.setItem(STORAGE_RECENT_EMAILS, JSON.stringify(atualizados));
      return atualizados;
    }
  } catch {
    // ignore storage write errors
  }
  return getRecentEmails();
}

export function removeRecentEmail(emailToRemove: string): string[] {
  const target = emailToRemove.trim().toLowerCase();
  try {
    const atuais = getRecentEmails().filter(e => e !== target);
    localStorage.setItem(STORAGE_RECENT_EMAILS, JSON.stringify(atuais));
    return atuais;
  } catch {
    return [];
  }
}

export async function copyToClipboardSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function canNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function checkDirectEmailConfigured(): Promise<boolean> {
  try {
    if (!supabase) return false;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return false;

    const res = await fetch('/api/enviar-email', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(data?.configured);
  } catch {
    return false;
  }
}

export async function sendDirectEmail(payload: {
  to: string;
  subject: string;
  text: string;
  link: string;
  turmaNome?: string;
  disciplinaNome?: string;
}): Promise<{ success: boolean; recipients?: string[]; error?: string; notConfigured?: boolean }> {
  try {
    if (!supabase) {
      return { success: false, error: 'Sessão não inicializada.' };
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      return { success: false, error: 'Faça login novamente para enviar e-mails diretamente.' };
    }

    const res = await fetch('/api/enviar-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        notConfigured: data?.code === 'EMAIL_NOT_CONFIGURED' || res.status === 503,
        error: data?.error || 'Não foi possível enviar o e-mail.',
      };
    }

    return {
      success: true,
      recipients: data?.recipients,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Erro de rede ao enviar e-mail.',
    };
  }
}
