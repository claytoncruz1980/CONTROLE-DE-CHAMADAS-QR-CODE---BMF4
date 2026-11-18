import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import criarHandler from './api/professores/criar.js';
import atualizarHandler from './api/professores/atualizar.js';
import excluirHandler from './api/professores/excluir.js';
import redefinirPinHandler from './api/professores/redefinir-pin.js';
import setupHandler from './api/professores/setup.js';
import meuPerfilHandler from './api/professores/meu-perfil.js';
import keepaliveHandler from './api/keepalive.js';
import enviarEmailHandler from './api/enviar-email.js';
import loginHandler from './api/auth/login.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json());

  // API Routes
  app.post('/api/professores/criar', (req, res) => criarHandler(req, res));
  app.post('/api/professores/atualizar', (req, res) => atualizarHandler(req, res));
  app.post('/api/professores/excluir', (req, res) => excluirHandler(req, res));
  app.delete('/api/professores/excluir', (req, res) => excluirHandler(req, res));
  app.post('/api/professores/excluir-chamada', (req, res) => import('./api/professores/excluir-chamada.js').then(h => h.default(req, res)));
  app.post('/api/professores/redefinir-pin', (req, res) => redefinirPinHandler(req, res));
  app.post('/api/professores/setup', (req, res) => setupHandler(req, res));
  app.post('/api/professores/meu-perfil', (req, res) => meuPerfilHandler(req, res));
  app.put('/api/professores/meu-perfil', (req, res) => meuPerfilHandler(req, res));
  app.get('/api/keepalive', (req, res) => keepaliveHandler(req, res));
  app.post('/api/keepalive', (req, res) => keepaliveHandler(req, res));
  app.get('/api/enviar-email', (req, res) => enviarEmailHandler(req, res));
  app.post('/api/enviar-email', (req, res) => enviarEmailHandler(req, res));
  app.post('/api/auth/login', (req, res) => loginHandler(req, res));

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const compression = (await import('compression')).default;
    app.use(compression() as any);
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*' as any, (_req: any, res: any) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
