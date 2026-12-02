// Envio de e-mails pelo Brevo (API simulada: nenhuma chamada real, nenhum e-mail enviado).
import { test } from "node:test";
import assert from "node:assert/strict";

// Antes do import do código (a configuração é lida uma vez)
process.env.NODE_ENV = "test";
process.env.TESTAR_ENVIO_EMAIL = "1";
process.env.DATABASE_URL ||= "postgresql://x:x@127.0.0.1:1/x";
process.env.DIRECT_URL ||= process.env.DATABASE_URL;
process.env.SESSION_SECRET ||= "segredo-apenas-para-testes-automatizados-0123456789";
process.env.BREVO_API_KEY = "xkeysib-chave-falsa-apenas-para-testes-0123456789";
process.env.EMAIL_REMETENTE = "salao@exemplo.com";
process.env.EMAIL_NOME = "Studio Corte";
delete process.env.SMTP_HOST;

const { enviarEmail, transporteHttp } = await import("../src/lib/mailer.js");

test("envia pelo Brevo com remetente, destinatário e texto", async () => {
  const chamadas = [];
  transporteHttp.fetch = async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    return new Response(JSON.stringify({ messageId: "<1@brevo>" }), { status: 201 });
  };
  await enviarEmail({ para: "cliente@exemplo.com", assunto: "Assunto", texto: "Link: https://x/redefinir#token=abc" });
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(chamadas[0].opcoes.headers["api-key"], process.env.BREVO_API_KEY);
  const corpo = JSON.parse(chamadas[0].opcoes.body);
  assert.deepEqual(corpo.sender, { email: "salao@exemplo.com", name: "Studio Corte" });
  assert.deepEqual(corpo.to, [{ email: "cliente@exemplo.com" }]);
  assert.equal(corpo.subject, "Assunto");
  assert.match(corpo.textContent, /token=abc/);
});

test("recusa do Brevo vira erro com o motivo, sem expor o conteúdo", async () => {
  transporteHttp.fetch = async () => new Response(JSON.stringify({ code: "unauthorized", message: "sender not valid" }), { status: 400 });
  await assert.rejects(
    enviarEmail({ para: "cliente@exemplo.com", assunto: "A", texto: "segredo-token" }),
    (err) => /Brevo recusou o envio \(400 unauthorized\): sender not valid/.test(err.message) && !err.message.includes("segredo-token")
  );
});
