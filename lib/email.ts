import { Resend } from 'resend';
import { OLLIE_PNG_BASE64, OLLIE_WIDTH, OLLIE_HEIGHT } from './email-ollie';
import { LOGO_PNG_BASE64, LOGO_WIDTH, LOGO_HEIGHT } from './email-logo';

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = 'Syft <noreply@syft.cooking>';

// Email clients ignore CSS variables and web fonts, so the palette is spelled out here.
const C = {
  spruce: '#0D3F2F',
  moss: '#435D52',
  garden: '#0F6B48',
  mint: '#F4FAEE',
  line: '#D9E3D0',
};
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Nunito', 'Segoe UI', Helvetica, Arial, sans-serif";

/** Where links in emails point. Never taken from the request, so a forged Host header can't redirect them. */
export function appOrigin(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.syft.cooking';
  return url.replace(/\/+$/, '');
}

/** Turns a Firebase action link into one for our own /auth/action page. */
export function ownActionLink(firebaseLink: string, mode: 'resetPassword' | 'verifyEmail'): string {
  const oobCode = new URL(firebaseLink).searchParams.get('oobCode');
  if (!oobCode) throw new Error('Firebase link had no oobCode');
  const params = new URLSearchParams({ mode, oobCode });
  return `${appOrigin()}/auth/action?${params.toString()}`;
}

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Layout = {
  preview: string;
  heading: string;
  paragraphs: string[];
  button: { label: string; href: string };
  footnote: string;
};

function render({ preview, heading, paragraphs, button, footnote }: Layout): string {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.moss};">${escape(p)}</p>`)
    .join('');
  const href = escape(button.href);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${C.mint};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.mint};">
  <tr>
    <td align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
        <tr>
          <td style="padding:0 8px 24px;"><img src="cid:logo" width="${LOGO_WIDTH}" height="${LOGO_HEIGHT}" alt="Syft" style="display:block;border:0;font-family:${SERIF};font-size:28px;font-weight:bold;color:${C.garden};"></td>
        </tr>
        <tr>
          <td style="background:#ffffff;border:1px solid ${C.line};border-radius:20px;padding:36px 32px 32px;">
            <h1 style="margin:0 0 16px;font-family:${SERIF};font-size:28px;line-height:1.15;font-weight:bold;letter-spacing:-0.5px;color:${C.spruce};">${escape(heading)}</h1>
            ${body}
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px;">
              <tr>
                <td style="border-radius:999px;background:${C.garden};">
                  <a href="${href}" style="display:inline-block;padding:14px 30px;font-family:${SANS};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px;">${escape(button.label)}</a>
                </td>
              </tr>
            </table>
            <p style="margin:24px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.moss};">
              Button not working? Paste this into your browser:<br>
              <a href="${href}" style="color:${C.spruce};word-break:break-all;">${href}</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 8px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:bottom;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.moss};padding-right:16px;">
                  ${escape(footnote)}<br>
                  <a href="${escape(appOrigin())}" style="color:${C.moss};">syft.cooking</a>
                </td>
                <td width="${OLLIE_WIDTH}" style="vertical-align:bottom;">
                  <img src="cid:ollie" width="${OLLIE_WIDTH}" height="${OLLIE_HEIGHT}" alt="" style="display:block;border:0;">
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function plain({ heading, paragraphs, button, footnote }: Layout): string {
  return [heading, '', ...paragraphs.flatMap((p) => [p, '']), `${button.label}: ${button.href}`, '', footnote, '', 'Syft'].join('\n');
}

async function send(to: string, subject: string, layout: Layout) {
  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject,
    html: render(layout),
    text: plain(layout),
    attachments: [
      { filename: 'syft.png', content: LOGO_PNG_BASE64, contentType: 'image/png', contentId: 'logo' },
      { filename: 'ollie.png', content: OLLIE_PNG_BASE64, contentType: 'image/png', contentId: 'ollie' },
    ],
  });
  if (error) throw new Error(`Resend: ${error.message}`);
}

export function sendPasswordResetEmail(to: string, link: string) {
  return send(to, 'Reset your Syft password', {
    preview: 'Pick a new password. The link works for an hour.',
    heading: 'Pick a new password.',
    paragraphs: [
      `Someone, hopefully you, asked to reset the password for ${to}.`,
      'Tap the button to choose a new one. The link works for an hour.',
    ],
    button: { label: 'Set a new password', href: link },
    footnote: "Didn't ask for this? Ignore it. Your password stays the same.",
  });
}

export function sendVerificationEmail(to: string, link: string, name?: string) {
  const first = name?.trim().split(/\s+/)[0];
  return send(to, 'Confirm your email for Syft', {
    preview: 'One tap and your cookbook is ready.',
    heading: first ? `Welcome to Syft, ${first}.` : 'Welcome to Syft.',
    paragraphs: [
      `Confirm ${to} is yours and you're in.`,
      'Then save your first recipe. Paste a link from any recipe site and Syft keeps the ingredients and steps, minus the life story.',
    ],
    button: { label: 'Confirm my email', href: link },
    footnote: "Didn't sign up? Ignore this and nothing happens.",
  });
}
