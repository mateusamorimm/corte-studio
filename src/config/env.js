// Leitura e validação das variáveis de ambiente.
// Nenhum valor sensível tem padrão no código: sem .env válido o servidor não sobe.
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.string({ error: "não definida" }).min(1, "não definida"),
  DIRECT_URL: z.string({ error: "não definida" }).min(1, "não definida"),
  SESSION_SECRET: z.string({ error: "não definida" }).min(32, "SESSION_SECRET precisa de pelo menos 32 caracteres"),
  SESSION_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  // Brevo (envio por API HTTPS): use quando a hospedagem bloqueia SMTP, como o plano gratuito do Render
  BREVO_API_KEY: z.string().min(20, "BREVO_API_KEY inválida").optional(),
  EMAIL_REMETENTE: z.email("EMAIL_REMETENTE inválido").optional(),
  EMAIL_NOME: z.string().max(80).default("Studio Corte"),
  // Cloudinary (fotos, vídeos e modelos 3D). Sem as três credenciais, o envio usa o armazenamento local.
  CLOUDINARY_CLOUD_NAME: z.string().regex(/^[a-z0-9_-]+$/i, "CLOUDINARY_CLOUD_NAME inválido").optional(),
  CLOUDINARY_API_KEY: z.string().regex(/^\d+$/, "CLOUDINARY_API_KEY inválida").optional(),
  CLOUDINARY_API_SECRET: z.string().min(10).optional(),
  // Chave que cifra os documentos de funcionários: 64 caracteres hexadecimais (32 bytes)
  CHAVE_DADOS: z.string().regex(/^[0-9a-f]{64}$/i, "CHAVE_DADOS deve ter 64 caracteres hexadecimais").optional(),
  // Pasta raiz no Cloudinary (separa produção de testes na mesma conta)
  CLOUDINARY_PASTA: z.string().regex(/^[a-z0-9_-]+$/i, "CLOUDINARY_PASTA inválida").default("studio-corte"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("\n✖ Configuração inválida. Verifique o arquivo .env (veja .env.example):");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
export const brevoConfigurado = Boolean(env.BREVO_API_KEY && env.EMAIL_REMETENTE);
if (env.BREVO_API_KEY && !env.EMAIL_REMETENTE) console.warn("[email] BREVO_API_KEY definida sem EMAIL_REMETENTE: o envio pelo Brevo fica desligado.");
export const smtpConfigurado = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
export const cloudinaryConfigurado = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
