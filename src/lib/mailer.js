// Envio de e-mails. Ordem de preferência:
//  1. Brevo (API HTTPS) — funciona em hospedagens que bloqueiam SMTP, como o plano gratuito do Render.
//  2. SMTP (nodemailer) — servidores próprios ou planos que liberam as portas 465/587.
//  3. Nenhum: em desenvolvimento o conteúdo aparece no console; em produção, só um aviso (sem o link).
import nodemailer from "nodemailer";
import { env, isProd, smtpConfigurado, brevoConfigurado } from "../config/env.js";

let transporteSmtp = null;
if (smtpConfigurado) {
  transporteSmtp = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: (env.SMTP_PORT || 587) === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
}

// Injetável nos testes (nenhuma chamada real ao Brevo)
export const transporteHttp = { fetch: (...args) => fetch(...args) };

// Caixa de saída em memória para testes automatizados.
export const caixaDeTeste = [];

async function enviarBrevo({ para, assunto, texto, html }) {
  const res = await transporteHttp.fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: env.EMAIL_REMETENTE, name: env.EMAIL_NOME },
      to: [{ email: para }],
      subject: assunto,
      textContent: texto,
      ...(html ? { htmlContent: html } : {}),
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    // A resposta do Brevo não contém o conteúdo do e-mail; o código ajuda a diagnosticar (ex.: remetente não verificado)
    const corpo = await res.json().catch(() => ({}));
    throw new Error(`Brevo recusou o envio (${res.status} ${corpo.code ?? ""}): ${corpo.message ?? "sem detalhes"}`);
  }
}

export async function enviarEmail({ para, assunto, texto, html }) {
  if (env.NODE_ENV === "test" && !process.env.TESTAR_ENVIO_EMAIL) {
    caixaDeTeste.push({ para, assunto, texto });
    return;
  }
  if (brevoConfigurado) return enviarBrevo({ para, assunto, texto, html });
  if (transporteSmtp) {
    await transporteSmtp.sendMail({ from: env.SMTP_FROM || env.SMTP_USER, to: para, subject: assunto, text: texto, html });
    return;
  }
  if (isProd) {
    console.warn(`[email] Envio de e-mail não configurado (BREVO_API_KEY ou SMTP): "${assunto}" não enviado.`);
  } else {
    console.log(`\n[email:dev] Envio não configurado — conteúdo exibido apenas no console\n  Para: ${para}\n  Assunto: ${assunto}\n  ${texto}\n`);
  }
}
