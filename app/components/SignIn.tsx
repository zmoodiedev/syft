'use client';

import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useIsIOS } from '../hooks/useIsIOS';
import { googleBlockedMessage, suspendedMessage } from '../lib/googleErrors';
import { Field, PasswordField, InkSubmit, OrDivider, GoogleButton, Notice, Spinner, SigningIn } from './editorial/forms';

export default function SignIn() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [signingIn, setSigningIn] = useState(false);
    const { signIn, signInWithGoogle } = useAuth();
    const router = useRouter();
    const isIOS = useIsIOS();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            await signIn(email, password);
            router.push('/recipes');
        } catch (err) {
            if (err instanceof Error && err.message === 'email-not-verified') {
                setError('email-not-verified');
            } else {
                setError(suspendedMessage(err) ?? 'Failed to sign in. Please check your credentials.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setError('');
        try {
            await signInWithGoogle(() => setSigningIn(true));
            setTimeout(() => {
                router.push('/recipes');
            }, 100);
        } catch (error) {
            setSigningIn(false);
            if ((error as { code?: string }).code === 'auth/cancelled-popup-request') return;
            if ((error as { code?: string }).code === 'app/native-google') { setError((error as Error).message); return; }
            console.error('Google sign-in error:', error);
            setError(suspendedMessage(error) ?? googleBlockedMessage(error) ?? 'Failed to sign in with Google. Please try again.');
        }
    };

    return (
        <div className="w-full">
            {signingIn && <SigningIn />}
            {error === 'email-not-verified' ? (
                <Notice tone="note" title="Email not verified">
                    We sent a new verification link to <span className="font-bold">{email}</span>. Click it, then sign in again.
                </Notice>
            ) : error ? (
                <Notice>{error}</Notice>
            ) : null}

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
                <PasswordField
                    label="Password"
                    id="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />
                <p className="!mt-2 text-right">
                    <Link href="/forgot-password" className="text-sm font-bold text-moss hover:text-spruce transition-colors">
                        Forgot password?
                    </Link>
                </p>
                <InkSubmit type="submit" disabled={submitting} className="!mt-7">
                    {submitting ? <><Spinner />Signing in...</> : 'Sign in'}
                </InkSubmit>
            </form>

            {!isIOS && (
                <>
                    <OrDivider />
                    <GoogleButton onClick={handleGoogleSignIn}>Continue with Google</GoogleButton>
                </>
            )}
        </div>
    );
}
