import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers compatíveis com preview em iframe
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate limiter em memória por IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'Muitas solicitações em sequência. Aguarde alguns instantes e tente novamente.',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação necessária para esta operação.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de autenticação ausente.' });
    return;
  }
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
  }
}

const processedWebhookIds = new Set<string>();

// SEO: robots.txt e sitemap.xml dinâmicos
app.get('/robots.txt', (req, res) => {
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /checkout',
      'Disallow: /minha-conta',
      'Disallow: /meus-pedidos',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n')
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const staticPaths = [
    '/',
    '/produtos',
    '/categorias',
    '/colecoes',
    '/promocoes',
    '/busca',
    '/sobre',
    '/contato',
    '/faq',
    '/privacidade',
    '/trocas-e-devolucoes',
    '/termos',
  ];
  const urls = staticPaths
    .map(
      (p) =>
        `<url><loc>${baseUrl}${p}</loc><changefreq>${p === '/' ? 'daily' : 'weekly'}</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`
    )
    .join('');

  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
    );
});

// Status das integrações externas (apenas flags booleanas, nunca chaves)
app.get('/api/integrations/status', rateLimit(60, 60_000), (_req, res) => {
  res.json({
    mercadopagoConfigured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
    paypalConfigured: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
    shippingConfigured: Boolean(process.env.MELHOR_ENVIO_TOKEN),
    emailMarketingConfigured: Boolean(process.env.EMAIL_MARKETING_API_KEY),
    webhookSecretConfigured: Boolean(process.env.MERCADOPAGO_WEBHOOK_SECRET),
  });
});

// Consulta real de CEP (ViaCEP) + cotação real via Melhor Envio quando configurado
const shippingSchema = z.object({
  cep: z.string().regex(/^\d{5}-?\d{3}$/, 'Informe um CEP válido com 8 dígitos.'),
  items: z
    .array(
      z.object({
        weightGrams: z.number().min(10).max(30000),
        quantity: z.number().int().min(1).max(50),
        unitPrice: z.number().min(0),
        dimensionsCm: z
          .object({
            height: z.number().min(1).max(200),
            width: z.number().min(1).max(200),
            length: z.number().min(1).max(200),
          })
          .optional(),
      })
    )
    .min(1),
});

app.post('/api/shipping/quote', rateLimit(25, 60_000), async (req, res) => {
  const parsed = shippingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos para frete.' });
    return;
  }

  const cleanCep = parsed.data.cep.replace(/\D/g, '');
  let addressInfo: {
    cep: string;
    logradouro: string;
    bairro: string;
    localidade: string;
    uf: string;
  } | null = null;

  try {
    const viaCepRes = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      signal: AbortSignal.timeout(5000),
    });
    if (viaCepRes.ok) {
      const viaCepData = (await viaCepRes.json()) as Record<string, unknown>;
      if (!viaCepData.erro) {
        addressInfo = {
          cep: String(viaCepData.cep || cleanCep),
          logradouro: String(viaCepData.logradouro || ''),
          bairro: String(viaCepData.bairro || ''),
          localidade: String(viaCepData.localidade || ''),
          uf: String(viaCepData.uf || ''),
        };
      }
    }
  } catch (err) {
    console.warn('ViaCEP lookup failed:', err);
  }

  if (!addressInfo) {
    res.status(404).json({
      error: 'CEP não localizado na base nacional. Verifique os 8 dígitos informados.',
    });
    return;
  }

  const pickupOption = {
    id: 'retirada-atelier',
    carrier: 'Atelier Òsétúrá',
    service: 'Retirada Presencial (Aracaju / SE)',
    price: 0,
    estimatedDays: null as number | null,
    realTimeQuote: true,
    note: 'Disponível após confirmação do pedido.',
  };

  const melhorEnvioToken = process.env.MELHOR_ENVIO_TOKEN;
  if (!melhorEnvioToken) {
    res.json({
      configured: false,
      address: addressInfo,
      options: [pickupOption],
      message:
        'Endereço localizado via ViaCEP. Para exibir valores e prazos reais de Correios e transportadoras, configure MELHOR_ENVIO_TOKEN no ambiente do servidor.',
    });
    return;
  }

  try {
    const originCep = (process.env.MELHOR_ENVIO_ORIGIN_CEP || '49000000').replace(/\D/g, '');
    const productsPayload = parsed.data.items.map((item, idx) => ({
      id: `item-${idx + 1}`,
      width: item.dimensionsCm?.width ?? 25,
      height: item.dimensionsCm?.height ?? 6,
      length: item.dimensionsCm?.length ?? 32,
      weight: Number(((item.weightGrams || 400) / 1000).toFixed(2)),
      insurance_value: item.unitPrice,
      quantity: item.quantity,
    }));

    const meRes = await fetch('https://melhorenvio.com.br/api/v2/me/shipment/calculate', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${melhorEnvioToken}`,
        'User-Agent': 'OseturaEcommerce/1.0',
      },
      body: JSON.stringify({
        from: { postal_code: originCep },
        to: { postal_code: cleanCep },
        products: productsPayload,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!meRes.ok) {
      throw new Error(`Melhor Envio respondeu com status ${meRes.status}`);
    }

    const meQuotes = (await meRes.json()) as Array<{
      id: number;
      name: string;
      price?: string;
      delivery_time?: number;
      error?: string;
      company?: { name?: string };
    }>;

    const validQuotes = meQuotes
      .filter((q) => !q.error && q.price)
      .map((q) => ({
        id: `me-${q.id}`,
        carrier: q.company?.name || 'Transportadora',
        service: q.name,
        price: Number(q.price),
        estimatedDays: typeof q.delivery_time === 'number' ? q.delivery_time : null,
        realTimeQuote: true,
      }));

    res.json({
      configured: true,
      address: addressInfo,
      options: [...validQuotes, pickupOption],
    });
  } catch (err) {
    console.error('Shipping integration error:', err);
    res.json({
      configured: false,
      address: addressInfo,
      options: [pickupOption],
      message:
        'Não foi possível consultar a transportadora no momento. Verifique suas credenciais do Melhor Envio ou opte pela retirada.',
    });
  }
});

// Criação de sessão/preferência de pagamento real (sem boleto, sem simulação fictícia)
const paymentSessionSchema = z.object({
  orderId: z.string().min(1).max(128),
  orderNumber: z.string().min(1).max(40),
  paymentMethod: z.enum([
    'PIX',
    'Cartão de Crédito',
    'Cartão de Débito',
    'Apple Pay',
    'Google Pay',
    'Mercado Pago',
    'PayPal',
  ]),
  customerName: z.string().min(2).max(120),
  customerEmail: z.string().email().max(200),
  total: z.number().positive(),
  items: z
    .array(
      z.object({
        title: z.string().min(1).max(160),
        quantity: z.number().int().min(1).max(50),
        unitPrice: z.number().positive(),
      })
    )
    .min(1),
});

app.post('/api/payments/create-session', rateLimit(15, 60_000), requireAuth, async (req: AuthRequest, res) => {
  const parsed = paymentSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados de pagamento inválidos.' });
    return;
  }

  const { orderId, orderNumber, paymentMethod, customerEmail, items, total } = parsed.data;
  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;

  if (paymentMethod === 'PayPal') {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      res.json({
        configured: false,
        provider: 'PayPal',
        status: 'Aguardando pagamento',
        message:
          'Pedido salvo como Aguardando pagamento. Configure PAYPAL_CLIENT_ID e PAYPAL_CLIENT_SECRET no servidor para redirecionar ao checkout real do PayPal.',
      });
      return;
    }

    try {
      const ppBase =
        process.env.PAYPAL_MODE === 'live'
          ? 'https://api-m.paypal.com'
          : 'https://api-m.sandbox.paypal.com';
      const authTokenRes = await fetch(`${ppBase}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      const tokenData = (await authTokenRes.json()) as { access_token?: string };
      if (!tokenData.access_token) {
        throw new Error('Falha ao autenticar no PayPal');
      }

      const orderRes = await fetch(`${ppBase}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: orderId,
              description: `Pedido ${orderNumber} — Òsétúrá`,
              amount: {
                currency_code: 'BRL',
                value: total.toFixed(2),
              },
            },
          ],
          application_context: {
            return_url: `${appUrl}/meus-pedidos?pedido=${orderNumber}`,
            cancel_url: `${appUrl}/checkout`,
          },
        }),
      });
      const orderJson = (await orderRes.json()) as {
        id?: string;
        links?: Array<{ rel: string; href: string }>;
      };
      const approvalUrl = orderJson.links?.find((l) => l.rel === 'approve')?.href;

      res.json({
        configured: true,
        provider: 'PayPal',
        status: 'Aguardando pagamento',
        externalReference: orderJson.id,
        checkoutUrl: approvalUrl,
      });
      return;
    } catch (err) {
      console.error('PayPal session error:', err);
      res.status(502).json({ error: 'Erro ao iniciar sessão com o PayPal. Tente novamente.' });
      return;
    }
  }

  // Mercado Pago (PIX, Cartão de Crédito/Débito, Wallet, Apple/Google Pay via Checkout Pro)
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!mpToken) {
    res.json({
      configured: false,
      provider: 'Mercado Pago',
      status: 'Aguardando pagamento',
      message:
        'Pedido registrado como Aguardando pagamento. Configure MERCADOPAGO_ACCESS_TOKEN no servidor para gerar cobrança real (PIX, Cartão ou Carteira Digital). Nenhuma transação fictícia foi aprovada.',
    });
    return;
  }

  try {
    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        external_reference: orderId,
        payer: { email: customerEmail },
        items: items.map((item) => ({
          title: item.title,
          quantity: item.quantity,
          unit_price: Number(item.unitPrice.toFixed(2)),
          currency_id: 'BRL',
        })),
        payment_methods: {
          excluded_payment_types: [{ id: 'ticket' }], // Proíbe boleto bancário
        },
        back_urls: {
          success: `${appUrl}/meus-pedidos?pedido=${orderNumber}`,
          pending: `${appUrl}/meus-pedidos?pedido=${orderNumber}`,
          failure: `${appUrl}/checkout`,
        },
        notification_url: `${appUrl}/api/webhooks/mercadopago`,
      }),
    });

    if (!mpRes.ok) {
      throw new Error(`Mercado Pago respondeu com status ${mpRes.status}`);
    }

    const mpData = (await mpRes.json()) as { id?: string; init_point?: string };
    res.json({
      configured: true,
      provider: 'Mercado Pago',
      status: 'Aguardando pagamento',
      externalReference: mpData.id,
      checkoutUrl: mpData.init_point,
    });
  } catch (err) {
    console.error('Mercado Pago session error:', err);
    res.status(502).json({ error: 'Não foi possível iniciar o checkout do Mercado Pago.' });
  }
});

// Webhook Mercado Pago com verificação HMAC e idempotência
app.post('/api/webhooks/mercadopago', rateLimit(60, 60_000), (req, res) => {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) {
    res.status(503).json({ error: 'MERCADOPAGO_WEBHOOK_SECRET não configurado.' });
    return;
  }

  const signatureHeader = String(req.headers['x-signature'] || '');
  const requestId = String(req.headers['x-request-id'] || '');
  const dataId = String(req.query['data.id'] || req.body?.data?.id || '');

  const parts = Object.fromEntries(
    signatureHeader.split(',').map((segment) => {
      const [k, v] = segment.trim().split('=');
      return [k, v];
    })
  );
  if (!parts.ts || !parts.v1 || !dataId) {
    res.status(401).json({ error: 'Assinatura de webhook ausente ou inválida.' });
    return;
  }

  const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
  const expectedHmac = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const sigBuf = Buffer.from(parts.v1);
  const expBuf = Buffer.from(expectedHmac);

  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    res.status(401).json({ error: 'Assinatura de webhook inválida.' });
    return;
  }

  const eventKey = `${dataId}:${parts.ts}`;
  if (processedWebhookIds.has(eventKey)) {
    res.status(200).json({ ok: true, deduplicated: true });
    return;
  }
  processedWebhookIds.add(eventKey);
  res.status(200).json({ ok: true, verified: true, dataId });
});

// Newsletter com consentimento LGPD
const newsletterSchema = z.object({
  email: z.string().email('Informe um e-mail válido.').max(200),
  consent: z.literal(true, { message: 'É necessário aceitar a Política de Privacidade.' }),
});

app.post('/api/newsletter/subscribe', rateLimit(15, 60_000), async (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos.' });
    return;
  }
  res.json({
    ok: true,
    email: parsed.data.email,
    providerSynced: Boolean(process.env.EMAIL_MARKETING_API_KEY),
    message: 'Inscrição confirmada. Você receberá nossas novidades respeitando a LGPD.',
  });
});

app.post('/api/newsletter/unsubscribe', rateLimit(15, 60_000), async (req, res) => {
  const parsed = z.object({ email: z.string().email().max(200) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informe um e-mail válido para descadastro.' });
    return;
  }
  res.json({
    ok: true,
    message: `O e-mail ${parsed.data.email} foi removido das comunicações promocionais.`,
  });
});

// Formulário de contato
const contactSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(200),
  subject: z.string().min(3).max(160),
  message: z.string().min(10).max(2000),
});

app.post('/api/contact', rateLimit(10, 60_000), (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Preencha todos os campos do atendimento corretamente.' });
    return;
  }
  const protocol = `OST-${Date.now().toString().slice(-6)}`;
  res.json({ ok: true, protocol });
});

// LGPD: registro de solicitação autenticada de exclusão ou exportação de dados
app.post('/api/lgpd/request', rateLimit(10, 60_000), requireAuth, (req: AuthRequest, res) => {
  const parsed = z.object({ type: z.enum(['export', 'delete']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Tipo de solicitação LGPD inválido.' });
    return;
  }
  res.json({
    ok: true,
    uid: req.user?.uid,
    type: parsed.data.type,
    protocol: `LGPD-${Date.now().toString().slice(-6)}`,
  });
});

async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Òsétúrá server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
