// Vercel serverless function: emails a contact form or mailing-list signup
// through Resend. Needs RESEND_API_KEY in the Vercel project's environment.
// ENQUIRY_TO and ENQUIRY_FROM are optional overrides.
const DEFAULT_TO = 'edwardhallam07@gmail.com';
const DEFAULT_FROM = 'Edward Hallam website <onboarding@resend.dev>';
const LISTS = ['AquaCRM', 'NOVEM', 'Lucid OS'];
const EMAIL_PATTERN = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const oneLine = (value, max) => clean(value, max).replace(/[\r\n]+/g, ' ');

function sameSite(req) {
  const { origin, host } = req.headers;
  if (!origin) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function buildMessage(body) {
  const email = oneLine(body.email, 200);
  if (email && !EMAIL_PATTERN.test(email)) return null;
  if (body.consent !== true) return null;

  if (body.kind === 'list') {
    if (!email || !LISTS.includes(body.list)) return null;
    return { subject: `${body.list} mailing list signup`, text: `List: ${body.list}\nEmail: ${email}`, replyTo: email };
  }

  if (body.kind === 'enquiry') {
    const name = oneLine(body.name, 120);
    const number = oneLine(body.number, 60);
    if (!name || !number) return null;
    const message = clean(body.message, 4000);
    const lines = [`Name: ${name}`, `Number: ${number}`];
    if (email) lines.push(`Email: ${email}`);
    if (message) lines.push('', message);
    return { subject: `Website enquiry from ${name}`, text: lines.join('\n'), replyTo: email };
  }

  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false });
  }
  if (!sameSite(req)) return res.status(403).json({ ok: false });

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false });
  // Hidden field that people never see; bots tend to fill it in.
  if (body.website) return res.status(200).json({ ok: true });

  const message = buildMessage(body);
  if (!message) return res.status(400).json({ ok: false });

  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set');
    return res.status(503).json({ ok: false });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.ENQUIRY_FROM || DEFAULT_FROM,
        to: [process.env.ENQUIRY_TO || DEFAULT_TO],
        subject: message.subject,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error('Resend refused the email', response.status);
      return res.status(502).json({ ok: false });
    }
  } catch {
    console.error('Could not reach Resend');
    return res.status(502).json({ ok: false });
  }

  return res.status(200).json({ ok: true });
};
