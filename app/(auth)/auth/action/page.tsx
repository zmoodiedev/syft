'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { applyActionCode, confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '@/app/lib/firebase';
import AuthShell from '@/app/components/editorial/AuthShell';
import { AuthHeading, InkSubmit, Notice, PasswordField, Spinner, TextLink } from '@/app/components/editorial/forms';

type State =
  | { kind: 'loading' }
  | { kind: 'reset'; email: string }
  | { kind: 'reset-done' }
  | { kind: 'verified' }
  | { kind: 'bad-link'; reason: 'expired' | 'used' | 'unknown' };

const codeOf = (err: unknown) => (err as { code?: string }).code ?? '';

function badLinkReason(err: unknown): 'expired' | 'used' | 'unknown' {
  const code = codeOf(err);
  if (code === 'auth/expired-action-code') return 'expired';
  if (code === 'auth/invalid-action-code') return 'used';
  return 'unknown';
}

const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white py-3.5 px-8 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';

function Action() {
  const params = useSearchParams();
  const mode = params.get('mode');
  const oobCode = params.get('oobCode') ?? '';
  const [state, setState] = useState<State>({ kind: 'loading' });
  const started = useRef(false);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Codes work once, so don't let a double effect run spend it twice.
    if (started.current) return;
    started.current = true;

    if (!oobCode) { setState({ kind: 'bad-link', reason: 'unknown' }); return; }

    if (mode === 'resetPassword') {
      verifyPasswordResetCode(auth, oobCode)
        .then((email) => setState({ kind: 'reset', email }))
        .catch((err) => setState({ kind: 'bad-link', reason: badLinkReason(err) }));
    } else if (mode === 'verifyEmail') {
      applyActionCode(auth, oobCode)
        .then(async () => {
          // If they're signed in on this device, pick up the new verified status right away.
          if (auth.currentUser) await auth.currentUser.reload().catch(() => {});
          setState({ kind: 'verified' });
        })
        .catch((err) => setState({ kind: 'bad-link', reason: badLinkReason(err) }));
    } else {
      setState({ kind: 'bad-link', reason: 'unknown' });
    }
  }, [mode, oobCode]);

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Use at least 6 characters.'); return; }
    if (password !== confirm) { setError("Those passwords don't match."); return; }
    setSaving(true);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setState({ kind: 'reset-done' });
    } catch (err) {
      const code = codeOf(err);
      if (code === 'auth/weak-password') setError('That password is too weak. Try a longer one.');
      else if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') setState({ kind: 'bad-link', reason: badLinkReason(err) });
      else setError("We couldn't save that. Try again in a minute.");
    } finally {
      setSaving(false);
    }
  };

  if (state.kind === 'loading') {
    return (
      <div className="flex items-center gap-3 text-moss" role="status">
        <Spinner light={false} /> Checking your link...
      </div>
    );
  }

  if (state.kind === 'reset') {
    return (
      <>
        <AuthHeading
          title="Pick a new password."
          lede={<>For <span className="font-bold text-spruce">{state.email}</span>.</>}
        />
        {error && <Notice>{error}</Notice>}
        <form onSubmit={savePassword} className="space-y-5">
          <PasswordField label="New password" id="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <PasswordField label="Type it again" id="confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          <InkSubmit type="submit" disabled={saving} className="!mt-7">
            {saving ? <><Spinner />Saving...</> : 'Save password'}
          </InkSubmit>
        </form>
      </>
    );
  }

  if (state.kind === 'reset-done') {
    return (
      <>
        <AuthHeading title="You're all set." lede="Your new password is saved. Sign in with it now." />
        <Link href="/login" className={pillInk}>Sign in</Link>
      </>
    );
  }

  if (state.kind === 'verified') {
    const signedIn = Boolean(auth.currentUser);
    return (
      <>
        <AuthHeading title="Email confirmed." lede={signedIn ? 'Thanks. Your cookbook is ready.' : 'Thanks. Sign in and your cookbook is ready.'} />
        <Link href={signedIn ? '/recipes' : '/login'} className={pillInk}>{signedIn ? 'Go to my recipes' : 'Sign in'}</Link>
      </>
    );
  }

  const isReset = mode === 'resetPassword';
  const lede =
    state.reason === 'expired'
      ? 'Links only work for a while, and this one ran out.'
      : state.reason === 'used'
        ? 'It may have been used already. Each link only works once.'
        : "Something's off with this link. Try copying the whole thing from the email.";
  return (
    <>
      <AuthHeading title="That link didn't work." lede={lede} />
      {isReset ? (
        <Link href="/forgot-password" className={pillInk}>Send a new link</Link>
      ) : (
        <p className="text-moss">
          Sign in and we&apos;ll send you a fresh one. Already confirmed? You can just <TextLink href="/login">sign in</TextLink>.
        </p>
      )}
    </>
  );
}

export default function AuthActionPage() {
  return (
    <AuthShell note={<>Almost back in the kitchen.</>}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <Suspense fallback={null}>
          <Action />
        </Suspense>
      </motion.div>
    </AuthShell>
  );
}
