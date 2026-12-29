import { NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import { Resend } from 'resend';
import { checkRateLimit, clientIp, contactLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const { name, email, message } = await request.json() as {
    name: string;
    email: string;
    message: string;
  };

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  if (name.length > 100 || email.length > 200 || message.length > 5000 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return NextResponse.json({ error: 'Please check your details and try again.' }, { status: 400 });
  }

  try {
    const limited = await checkRateLimit(contactLimit, clientIp(request));
    if (limited) return limited;

    // Created here, not at the top of the file: it throws without an API key, and that should be logged.
    const resend = new Resend(process.env.RESEND_API_KEY);
    // Resend returns a rejected send as `error` instead of throwing it.
    const { error } = await resend.emails.send({
      from: 'Syft Contact <noreply@syft.cooking>',
      to: 'dev@zachmoodie.com',
      replyTo: email,
      subject: `[Contact] ${name}`,
      text: `From: ${name} <${email}>\n\n${message}`,
    });
    if (error) throw new Error(`Resend: ${error.message}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    await reportError('api/contact', error);
    return NextResponse.json({ error: 'That didn’t send. The problem is on our end, so please try again later.' }, { status: 500 });
  }
}
