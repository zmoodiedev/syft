'use client';

import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { motion } from 'framer-motion';
import { auth } from '@/app/lib/firebase';
import AuthShell from '@/app/components/editorial/AuthShell';
import { AuthHeading, Field, InkSubmit, Notice, Spinner, TextLink } from '@/app/components/editorial/forms';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSending(true);
        const address = email.trim();
        try {
            const res = await fetch('/api/auth/password-reset', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: address }),
            });
            if (res.ok) {
                setSent(true);
            } else if (res.status === 400) {
                setError("That email doesn't look right.");
            } else if (res.status === 429) {
                setError('Too many tries. Wait a few minutes and try again.');
            } else {
                // Our email didn't go out. Firebase's plain one still gets them in.
                try { await sendPasswordResetEmail(auth, address); } catch {}
                setSent(true);
            }
        } catch {
            setError("We couldn't send the email. Check your connection and try again.");
        } finally {
            setSending(false);
        }
    };

    return (
        <AuthShell note={<>Happens to everyone.</>}>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                {sent ? (
                    <>
                        <AuthHeading
                            title="Check your email."
                            lede={<>If there&apos;s a Syft account for <span className="font-bold text-cast-iron">{email.trim()}</span>, a link to set a new password is on its way. It can take a minute, and it might land in spam.</>}
                        />
                        <p className="text-sm text-steel">
                            Signed up with Google? The link works for you too. It adds a password to the same account.
                        </p>
                        <p className="mt-8 text-sm text-steel">
                            <TextLink href="/login">Back to sign in</TextLink>
                        </p>
                    </>
                ) : (
                    <>
                        <AuthHeading title="Forgot your password?" lede="Enter your email and we'll send you a link to set a new one." />
                        {error && <Notice>{error}</Notice>}
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <Field
                                label="Email"
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                            <InkSubmit type="submit" disabled={sending} className="!mt-7">
                                {sending ? <><Spinner />Sending...</> : 'Send the link'}
                            </InkSubmit>
                        </form>
                        <p className="mt-8 text-sm text-steel">
                            Remembered it? <TextLink href="/login">Sign in</TextLink>
                        </p>
                    </>
                )}
            </motion.div>
        </AuthShell>
    );
}
