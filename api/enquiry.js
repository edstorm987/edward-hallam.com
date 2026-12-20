// Vercel serverless function: emails a contact form or mailing-list signup
// through Resend. Needs RESEND_API_KEY in the Vercel project's environment.
// ENQUIRY_TO and ENQUIRY_FROM are optional overrides.
const DEFAULT_TO = 'edwardhallam07@gmail.com';
const DEFAULT_FROM = 'edward-hallam.com <onboarding@resend.dev>';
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

const escapeHtml = (value) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// One layout for every email: what it is, where it came from, then the details.
function layout({ subject, title, source, rows, message, replyTo }) {
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', dateStyle: 'full', timeStyle: 'short' });
  const reply = replyTo ? `Press Reply to answer ${replyTo}.` : 'No email address was given, so call or text the number above.';
  const all = [...rows, ['From', source], ['Received', when]];

  const text = [title.toUpperCase(), '', ...all.map(([label, value]) => `${label}: ${value}`), ...(message ? ['', 'Message:', message] : []), '', reply].join('\n');

  const cells = all.map(([label, value]) => `<tr><td style="padding:8px 16px 8px 0;color:#5b6660;vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:8px 0;font-weight:bold;color:#17291d">${escapeHtml(value)}</td></tr>`).join('');
  const note = message ? `<p style="margin:20px 0 6px;color:#5b6660">Message</p><p style="margin:0;padding:14px;background:#f4f1ea;border-radius:8px;color:#17291d;white-space:pre-wrap">${escapeHtml(message)}</p>` : '';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;max-width:560px;border:1px solid #d9d3c5;border-radius:12px;overflow:hidden"><div style="background:#17291d;color:#f7f4ec;padding:18px 20px"><div style="font-size:13px;color:#e2bd80">edward-hallam.com</div><div style="font-size:21px;font-weight:bold">${escapeHtml(title)}</div></div><div style="padding:16px 20px 20px"><table style="border-collapse:collapse">${cells}</table>${note}<p style="margin:20px 0 0;color:#5b6660">${escapeHtml(reply)}</p></div></div>`;

  return { subject, text, html, replyTo };
}

function buildMessage(body) {
  const email = oneLine(body.email, 200);
  if (email && !EMAIL_PATTERN.test(email)) return null;
  if (body.consent !== true) return null;

  if (body.kind === 'list') {
    const name = oneLine(body.name, 120);
    if (!name || !email || !LISTS.includes(body.list)) return null;
    return layout({
      subject: `${body.list} waiting list: ${name}`,
      title: `${name} joined the ${body.list} waiting list`,
      source: `"Coming soon" button on the ${body.list} card`,
      rows: [['Name', name], ['Waiting list', body.list], ['Email', email]],
      replyTo: email,
    });
  }

  if (body.kind === 'enquiry') {
    const name = oneLine(body.name, 120);
    const number = oneLine(body.number, 60);
    if (!name || !number) return null;
    return layout({
      subject: `Website enquiry: ${name}`,
      title: `New enquiry from ${name}`,
      source: '"Let’s talk" form ("let’s get in touch" link)',
      rows: [['Name', name], ['Number', number], ...(email ? [['Email', email]] : [])],
      message: clean(body.message, 4000),
      replyTo: email,
    });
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
        html: message.html,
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
