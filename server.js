var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// api/_lib/requireAdmin.ts
import { createClient } from "@supabase/supabase-js";
async function requireAdmin(req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token de autoriza\xE7\xE3o ausente" });
    return null;
  }
  const token = authHeader.split(" ")[1];
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    res.status(500).json({ error: "Configura\xE7\xE3o do Supabase incompleta no servidor" });
    return null;
  }
  const userClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: { user }, error: userError } = await userClient.auth.getUser(token);
  if (userError || !user) {
    res.status(401).json({ error: "Sess\xE3o inv\xE1lida ou expirada" });
    return null;
  }
  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { data: profRecord, error: profError } = await adminClient.from("professores").select("papel, ativo").eq("id", user.id).maybeSingle();
  if (profError) {
    res.status(500).json({ error: profError.message });
    return null;
  }
  if (!profRecord || profRecord.papel !== "admin" || !profRecord.ativo) {
    res.status(403).json({ error: "Acesso negado. Apenas administradores ativos podem realizar esta opera\xE7\xE3o." });
    return null;
  }
  return { adminClient, user };
}
var init_requireAdmin = __esm({
  "api/_lib/requireAdmin.ts"() {
    "use strict";
  }
});

// api/professores/excluir-chamada.ts
var excluir_chamada_exports = {};
__export(excluir_chamada_exports, {
  default: () => handler8
});
async function handler8(req, res) {
  if (req.method !== "POST" && req.method !== "DELETE") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;
  const { adminClient } = auth;
  const { id: chamadaId } = req.body;
  if (!chamadaId) {
    return res.status(400).json({ error: "ID da chamada n\xE3o informado." });
  }
  await adminClient.from("presencas").delete().eq("chamada_id", chamadaId);
  const { error: deleteError } = await adminClient.from("chamadas").delete().eq("id", chamadaId);
  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }
  return res.status(200).json({ success: true });
}
var init_excluir_chamada = __esm({
  "api/professores/excluir-chamada.ts"() {
    "use strict";
    init_requireAdmin();
  }
});

// server.ts
import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// api/professores/criar.ts
init_requireAdmin();
async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;
  const { adminClient } = auth;
  const { nome, email, pin, papel = "professor" } = req.body;
  if (!nome || !email || !pin || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: "Nome, e-mail e PIN de exatamente 6 d\xEDgitos num\xE9ricos s\xE3o obrigat\xF3rios." });
  }
  const emailClean = email.trim().toLowerCase();
  const { data: authData, error: authCreateError } = await adminClient.auth.admin.createUser({
    email: emailClean,
    password: pin,
    email_confirm: true
  });
  if (authCreateError || !authData.user) {
    return res.status(400).json({ error: authCreateError?.message || "Erro ao criar usu\xE1rio no Auth" });
  }
  const newUserId = authData.user.id;
  const { error: insertError } = await adminClient.from("professores").insert({
    id: newUserId,
    nome,
    email: emailClean,
    papel,
    ativo: true
  });
  if (insertError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return res.status(400).json({ error: insertError.message || "Erro ao inserir professor na tabela" });
  }
  return res.status(200).json({ success: true, id: newUserId });
}

// api/professores/atualizar.ts
init_requireAdmin();
async function handler2(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;
  const { adminClient } = auth;
  const { id, nome, email, papel, ativo, pin } = req.body || {};
  if (!id) {
    return res.status(400).json({ error: "ID do professor n\xE3o informado." });
  }
  if (pin !== void 0 && pin !== null && pin !== "" && !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: "O PIN deve ter exatamente 6 d\xEDgitos num\xE9ricos." });
  }
  if (papel !== void 0 && !["admin", "professor"].includes(papel)) {
    return res.status(400).json({ error: "Papel inv\xE1lido." });
  }
  const { data: atual, error: atualError } = await adminClient.from("professores").select("id, email, papel, ativo").eq("id", id).maybeSingle();
  if (atualError) return res.status(500).json({ error: atualError.message });
  if (!atual) return res.status(404).json({ error: "Professor n\xE3o encontrado." });
  const virariaNaoAdmin = atual.papel === "admin" && atual.ativo && (papel === "professor" || ativo === false);
  if (virariaNaoAdmin) {
    const { data: admins } = await adminClient.from("professores").select("id").eq("papel", "admin").eq("ativo", true);
    if (!admins || admins.filter((a) => a.id !== id).length === 0) {
      return res.status(400).json({ error: "N\xE3o \xE9 poss\xEDvel rebaixar ou desativar o \xFAnico administrador ativo." });
    }
  }
  const emailClean = typeof email === "string" ? email.trim().toLowerCase() : void 0;
  const authUpdate = {};
  if (emailClean) {
    authUpdate.email = emailClean;
    authUpdate.email_confirm = true;
  }
  if (pin && /^\d{6}$/.test(pin)) {
    authUpdate.password = pin;
  }
  if (Object.keys(authUpdate).length > 0) {
    const { error: authError } = await adminClient.auth.admin.updateUserById(id, authUpdate);
    if (authError) {
      const naoExiste = authError.status === 404 || authError.code === "user_not_found" || /not.?found/i.test(authError.message || "");
      if (!naoExiste) {
        return res.status(400).json({ error: authError.message });
      }
      if (!(pin && /^\d{6}$/.test(pin))) {
        return res.status(409).json({
          error: "Este professor ainda n\xE3o tem acesso ao login. Informe um PIN de 6 n\xFAmeros para criar o acesso."
        });
      }
      const { error: criarError } = await adminClient.auth.admin.createUser({
        id,
        email: emailClean || atual.email,
        password: pin,
        email_confirm: true
      });
      if (criarError) {
        const jaExiste = /already|registered|exists/i.test(criarError.message || "");
        return res.status(400).json({
          error: jaExiste ? "J\xE1 existe uma conta de login com este e-mail ligada a outro cadastro. Use outro e-mail." : criarError.message
        });
      }
    }
  }
  const rowUpdate = {};
  if (typeof nome === "string" && nome.trim()) rowUpdate.nome = nome.trim();
  if (emailClean) rowUpdate.email = emailClean;
  if (papel) rowUpdate.papel = papel;
  if (typeof ativo === "boolean") rowUpdate.ativo = ativo;
  if (Object.keys(rowUpdate).length > 0) {
    const { error: rowError } = await adminClient.from("professores").update(rowUpdate).eq("id", id);
    if (rowError) {
      return res.status(500).json({ error: rowError.message });
    }
  }
  return res.status(200).json({ success: true });
}

// api/professores/excluir.ts
init_requireAdmin();
async function handler3(req, res) {
  if (req.method !== "POST" && req.method !== "DELETE") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;
  const { adminClient } = auth;
  const { id: targetId } = req.body || req.query;
  if (!targetId) {
    return res.status(400).json({ error: "ID do professor n\xE3o informado." });
  }
  const { data: admins } = await adminClient.from("professores").select("id").eq("papel", "admin").eq("ativo", true);
  if (admins && admins.length <= 1 && admins.some((a) => a.id === targetId)) {
    return res.status(400).json({ error: "N\xE3o \xE9 poss\xEDvel excluir o \xFAnico administrador ativo do sistema." });
  }
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
  if (deleteError) {
    const naoExiste = deleteError.status === 404 || deleteError.code === "user_not_found" || /not.?found/i.test(deleteError.message || "");
    if (!naoExiste) {
      return res.status(400).json({ error: deleteError.message });
    }
  }
  const { error: rowError } = await adminClient.from("professores").delete().eq("id", targetId);
  if (rowError) {
    return res.status(400).json({ error: rowError.message });
  }
  return res.status(200).json({ success: true });
}

// api/professores/redefinir-pin.ts
init_requireAdmin();
async function handler4(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;
  const { adminClient } = auth;
  const { id: targetId, pin } = req.body;
  if (!targetId || !pin || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: "ID e novo PIN de exatamente 6 d\xEDgitos num\xE9ricos s\xE3o obrigat\xF3rios." });
  }
  const { error: updateError } = await adminClient.auth.admin.updateUserById(targetId, {
    password: pin
  });
  if (updateError) {
    return res.status(400).json({ error: updateError.message });
  }
  return res.status(200).json({ success: true });
}

// api/professores/setup.ts
import { createClient as createClient2 } from "@supabase/supabase-js";
async function handler5(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: "Configura\xE7\xE3o do Supabase incompleta no servidor" });
  }
  const adminClient = createClient2(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { count, error: countError } = await adminClient.from("professores").select("*", { count: "exact", head: true });
  if (countError) {
    return res.status(500).json({ error: countError.message });
  }
  if (count && count > 0) {
    return res.status(403).json({ error: "O sistema j\xE1 possui administradores cadastrados. Use o painel administrativo." });
  }
  const { nome, email, pin } = req.body;
  if (!nome || !email || !pin || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: "Nome, e-mail e PIN de exatamente 6 d\xEDgitos num\xE9ricos s\xE3o obrigat\xF3rios." });
  }
  const emailClean = email.trim().toLowerCase();
  const { data: authData, error: authCreateError } = await adminClient.auth.admin.createUser({
    email: emailClean,
    password: pin,
    email_confirm: true
  });
  if (authCreateError || !authData.user) {
    return res.status(400).json({ error: authCreateError?.message || "Erro ao criar usu\xE1rio no Auth" });
  }
  const newUserId = authData.user.id;
  const { error: insertError } = await adminClient.from("professores").insert({
    id: newUserId,
    nome,
    email: emailClean,
    papel: "admin",
    ativo: true
  });
  if (insertError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return res.status(400).json({ error: insertError.message || "Erro ao inserir professor administrador" });
  }
  return res.status(200).json({ success: true, id: newUserId });
}

// api/professores/meu-perfil.ts
import { createClient as createClient3 } from "@supabase/supabase-js";
async function handler6(req, res) {
  if (req.method !== "PUT" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Token de autoriza\xE7\xE3o ausente" });
  }
  const token = authHeader.split(" ")[1];
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return res.status(500).json({ error: "Configura\xE7\xE3o do Supabase incompleta no servidor" });
  }
  const userClient = createClient3(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: { user }, error: userError } = await userClient.auth.getUser(token);
  if (userError || !user) {
    return res.status(401).json({ error: "Sess\xE3o inv\xE1lida ou expirada" });
  }
  const { nome, email, pin } = req.body;
  const updatesAuth = {};
  const updatesDb = {};
  if (nome) updatesDb.nome = nome;
  if (pin) {
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({ error: "O PIN deve conter exatamente 6 d\xEDgitos num\xE9ricos." });
    }
    updatesAuth.password = pin;
  }
  if (email) {
    const emailClean = email.trim().toLowerCase();
    updatesAuth.email = emailClean;
    updatesDb.email = emailClean;
  }
  const adminClient = createClient3(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  if (Object.keys(updatesAuth).length > 0) {
    const { error: authError } = await adminClient.auth.admin.updateUserById(user.id, updatesAuth);
    if (authError) {
      return res.status(400).json({ error: "Erro ao atualizar dados no Auth: " + authError.message });
    }
  }
  if (Object.keys(updatesDb).length > 0) {
    const { error: dbError } = await adminClient.from("professores").update(updatesDb).eq("id", user.id);
    if (dbError) {
      return res.status(400).json({ error: "Erro ao atualizar tabela de professores: " + dbError.message });
    }
  }
  return res.status(200).json({ success: true, message: "Perfil atualizado com sucesso!" });
}

// api/keepalive.ts
import { createClient as createClient4 } from "@supabase/supabase-js";
async function handler7(req, res) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: "Unauthorized cron request" });
  }
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: "Supabase credentials missing on server" });
  }
  const client = createClient4(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { data, error } = await client.from("turmas").select("id").limit(1);
  if (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
  return res.status(200).json({ success: true, timestamp: (/* @__PURE__ */ new Date()).toISOString(), count: data?.length || 0 });
}

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
async function startServer() {
  const app = express();
  app.use(express.json());
  app.post("/api/professores/criar", (req, res) => handler(req, res));
  app.post("/api/professores/atualizar", (req, res) => handler2(req, res));
  app.post("/api/professores/excluir", (req, res) => handler3(req, res));
  app.delete("/api/professores/excluir", (req, res) => handler3(req, res));
  app.post("/api/professores/excluir-chamada", (req, res) => Promise.resolve().then(() => (init_excluir_chamada(), excluir_chamada_exports)).then((h) => h.default(req, res)));
  app.post("/api/professores/redefinir-pin", (req, res) => handler4(req, res));
  app.post("/api/professores/setup", (req, res) => handler5(req, res));
  app.post("/api/professores/meu-perfil", (req, res) => handler6(req, res));
  app.put("/api/professores/meu-perfil", (req, res) => handler6(req, res));
  app.get("/api/keepalive", (req, res) => handler7(req, res));
  app.post("/api/keepalive", (req, res) => handler7(req, res));
  const isProduction = process.env.NODE_ENV === "production";
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== "true" },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const compression = (await import("compression")).default;
    app.use(compression());
    app.use(express.static(path.resolve(__dirname, "dist")));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(__dirname, "dist", "index.html"));
    });
  }
  const port = Number(process.env.PORT || 3e3);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
