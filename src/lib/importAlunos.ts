// Leitura de listas de alunos: Excel/CSV, Word, PDF ou texto colado.

export interface AlunoImport {
  ra: string;
  nome: string;
  email?: string;
}

const RA_REGEX = /\b(?:[A-Za-z]{2,4}-)?\d{5,12}\b/;
const EMAIL_REGEX = /[\w.+-]+@[\w-]+\.[\w.-]+/;

function limparNome(s: string): string {
  return s
    .replace(/[^\p{L}\s.'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.'-]+|[\s.'-]+$/g, '')
    .trim();
}

function temLetras(s: string): boolean {
  return /\p{L}{2,}/u.test(s);
}

// Cada linha deve ter um RA (5 a 12 dígitos) e um nome. Se o nome estiver na linha
// seguinte (tabelas do Word), ele é usado.
export function parseTextoAlunos(texto: string): AlunoImport[] {
  const linhas = texto
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const saida: AlunoImport[] = [];
  const vistos = new Set<string>();

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i];
    const m = linha.match(RA_REGEX);
    if (!m) continue;
    const ra = m[0];
    const email = linha.match(EMAIL_REGEX)?.[0];
    let resto = linha.replace(ra, ' ');
    if (email) resto = resto.replace(email, ' ');
    let nome = limparNome(resto);

    if (nome.length < 3 && i + 1 < linhas.length) {
      const prox = linhas[i + 1];
      if (!RA_REGEX.test(prox) && temLetras(prox)) {
        nome = limparNome(prox);
        i++;
      }
    }

    if (nome.length < 3 || vistos.has(ra)) continue;
    vistos.add(ra);
    saida.push({ ra, nome, email });
  }
  return saida;
}

function normalizar(s: any): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

async function lerPlanilha(file: File): Promise<AlunoImport[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer());
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const linhas: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });

  // Procura uma linha de cabeçalho com colunas de RA e Nome
  for (let i = 0; i < Math.min(linhas.length, 15); i++) {
    const cab = linhas[i].map(normalizar);
    const iRa = cab.findIndex(c => /^(ra|matricula|registro|n[o°º]? ?matricula)/.test(c));
    const iNome = cab.findIndex(c => /^nome/.test(c));
    if (iRa >= 0 && iNome >= 0) {
      const iEmail = cab.findIndex(c => c.includes('mail'));
      const saida: AlunoImport[] = [];
      const vistos = new Set<string>();
      for (const l of linhas.slice(i + 1)) {
        const ra = String(l[iRa] ?? '').trim();
        const nome = String(l[iNome] ?? '').replace(/\s+/g, ' ').trim();
        if (!ra || nome.length < 3 || vistos.has(ra)) continue;
        vistos.add(ra);
        const email = iEmail >= 0 ? String(l[iEmail] ?? '').trim() : '';
        saida.push({ ra, nome, email: email || undefined });
      }
      return saida;
    }
  }
  // Sem cabeçalho: trata cada linha como texto
  return parseTextoAlunos(linhas.map(l => l.join(' ')).join('\n'));
}

async function lerWord(file: File): Promise<AlunoImport[]> {
  const mammoth: any = await import('mammoth');
  const html: string = (await (mammoth.default || mammoth).convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const linhas: string[] = [];
  doc.querySelectorAll('tr').forEach(tr => {
    const celulas = Array.from(tr.querySelectorAll('td,th')).map(c => (c.textContent || '').trim());
    linhas.push(celulas.join(' '));
  });
  doc.querySelectorAll('p').forEach(p => {
    if (!p.closest('table')) linhas.push((p.textContent || '').trim());
  });
  return parseTextoAlunos(linhas.join('\n'));
}

async function lerPdf(file: File): Promise<AlunoImport[]> {
  const pdfjs: any = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const linhasTexto: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    // Agrupa os trechos pela altura (y) para reconstruir as linhas
    const porLinha = new Map<number, { x: number; s: string }[]>();
    for (const item of content.items as any[]) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 3);
      const lista = porLinha.get(y) || [];
      lista.push({ x: item.transform[4], s: item.str });
      porLinha.set(y, lista);
    }
    Array.from(porLinha.entries())
      .sort((a, b) => b[0] - a[0])
      .forEach(([, itens]) => {
        linhasTexto.push(itens.sort((a, b) => a.x - b.x).map(i => i.s).join(' '));
      });
  }
  return parseTextoAlunos(linhasTexto.join('\n'));
}

export async function lerArquivoAlunos(file: File): Promise<AlunoImport[]> {
  const nome = file.name.toLowerCase();
  if (nome.endsWith('.xlsx') || nome.endsWith('.xls')) return lerPlanilha(file);
  if (nome.endsWith('.docx')) return lerWord(file);
  if (nome.endsWith('.doc')) {
    throw new Error('Arquivos .doc antigos não são lidos. Salve como .docx e tente de novo.');
  }
  if (nome.endsWith('.pdf')) return lerPdf(file);
  // csv, txt e demais: texto puro
  return parseTextoAlunos(await file.text());
}
