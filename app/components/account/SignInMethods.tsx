'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import { FiCheck } from 'react-icons/fi';
import { auth } from '@/app/lib/firebase';
import { hasNativeGoogle, nativeGoogleCredential } from '@/app/lib/nativeGoogle';

// Firebase's own error for a closed popup, so the app's account picker reads the same way.
const cancelled = () => Object.assign(new Error('Cancelled.'), { code: 'auth/popup-closed-by-user' });

/** Confirm it's you with Google: Android's account picker in the app, a popup on the web. */
async function reauthWithGoogle(user: User) {
  if (!hasNativeGoogle()) return reauthenticateWithPopup(user, new GoogleAuthProvider());
  const credential = await nativeGoogleCredential();
  if (!credential) throw cancelled();
  return reauthenticateWithCredential(user, credential);
}

/** Add Google as a way in: Android's account picker in the app, a popup on the web. */
async function linkGoogle(user: User) {
  if (!hasNativeGoogle()) return linkWithPopup(user, new GoogleAuthProvider());
  const credential = await nativeGoogleCredential();
  if (!credential) throw cancelled();
  return linkWithCredential(user, credential);
}
import { PasswordField, Spinner } from '@/app/components/editorial/forms';

const pillOutline =
  'inline-flex shrink-0 self-start sm:self-auto items-center justify-center gap-2 rounded-full border-2 border-spruce/15 text-spruce px-5 py-2 font-bold transition-colors hover:border-spruce/40 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';
const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-6 py-2.5 font-bold transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';

const codeOf = (err: unknown) => (err as { code?: string }).code ?? '';

function providersOf(user: User) {
  return new Set(user.providerData.map((p) => p.providerId));
}

function Row({ title, status, action, children }: { title: string; status: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-x-8 gap-y-3">
        <div className="min-w-0 break-words">
          <p className="font-bold text-spruce">{title}</p>
          <p className="mt-0.5 text-moss">{status}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export default function SignInMethods({ user }: { user: User }) {
  const [providers, setProviders] = useState(() => providersOf(user));
  const [settingPassword, setSettingPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState<'password' | 'google' | 'reset' | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const hasPassword = providers.has('password');
  const hasGoogle = providers.has('google.com');
  const email = user.email ?? '';

  const refresh = async () => {
    await user.reload();
    setProviders(providersOf(auth.currentUser ?? user));
  };

  const addPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNote('');
    if (password.length < 6) { setError('Use at least 6 characters.'); return; }
    if (password !== confirm) { setError("Those passwords don't match."); return; }

    setBusy('password');
    const credential = EmailAuthProvider.credential(email, password);
    try {
      try {
        await linkWithCredential(user, credential);
      } catch (err) {
        // Firebase wants a fresh sign-in before adding a way in. Confirm with Google, then retry.
        if (codeOf(err) !== 'auth/requires-recent-login') throw err;
        await reauthWithGoogle(user);
        await linkWithCredential(user, credential);
      }
      await refresh();
      setSettingPassword(false);
      setPassword('');
      setConfirm('');
      setNote(`Done. You can now sign in with ${email} and this password.`);
    } catch (err) {
      const code = codeOf(err);
      if (code === 'auth/weak-password') setError('That password is too weak. Try a longer one.');
      else if (code === 'auth/provider-already-linked') { await refresh(); setSettingPassword(false); }
      else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') setError('You need to confirm with Google to add a password.');
      else setError("We couldn't add a password right now. Try again in a minute.");
    } finally {
      setBusy(null);
    }
  };

  const connectGoogle = async () => {
    setError('');
    setNote('');
    setBusy('google');
    try {
      await linkGoogle(user);
      await refresh();
      setNote('Google is connected. Use either one to sign in.');
    } catch (err) {
      const code = codeOf(err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      if (code === 'auth/credential-already-in-use') setError('That Google account is already linked to a different Syft account.');
      else if (code === 'auth/popup-blocked') setError('Your browser blocked the Google window. Allow popups for Syft and try again.');
      else setError("We couldn't connect Google right now. Try again in a minute.");
    } finally {
      setBusy(null);
    }
  };

  const sendReset = async () => {
    setError('');
    setNote('');
    setBusy('reset');
    try {
      const res = await fetch('/api/auth/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (res.status === 429) { setError('Too many tries. Wait a few minutes and try again.'); return; }
      if (!res.ok) await sendPasswordResetEmail(auth, email);
      setNote(`We sent a link to ${email}. Use it to pick a new password.`);
    } catch {
      setError("We couldn't send the email. Try again in a minute.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="divide-y divide-spruce/10">
        <Row
          title="Google"
          status={hasGoogle ? <span className="inline-flex items-center gap-1.5"><FiCheck className="text-garden" aria-hidden="true" />Connected</span> : 'Not connected'}
          action={!hasGoogle && (
            <button type="button" onClick={connectGoogle} disabled={busy !== null} className={pillOutline}>
              {busy === 'google' ? <><Spinner light={false} /> Connecting...</> : 'Connect Google'}
            </button>
          )}
        />

        <Row
          title="Email and password"
          status={hasPassword
            ? <span className="inline-flex items-center gap-1.5"><FiCheck className="text-garden" aria-hidden="true" />{email}</span>
            : 'No password yet. Add one to sign in with your email too.'}
          action={hasPassword ? (
            <button type="button" onClick={sendReset} disabled={busy !== null} className={pillOutline}>
              {busy === 'reset' ? <><Spinner light={false} /> Sending...</> : 'Change password'}
            </button>
          ) : !settingPassword ? (
            <button type="button" onClick={() => { setSettingPassword(true); setError(''); setNote(''); }} disabled={busy !== null || !email} className={pillOutline}>
              Add a password
            </button>
          ) : null}
        >
          <AnimatePresence initial={false}>
            {!hasPassword && settingPassword && (
              <motion.form
                onSubmit={addPassword}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="mt-5 grid gap-5 sm:grid-cols-2 max-w-xl">
                  <PasswordField label="New password" id="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  <PasswordField label="Type it again" id="confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                </div>
                <div className="mt-5 flex items-center gap-4">
                  <button type="submit" disabled={busy !== null} className={pillInk}>
                    {busy === 'password' ? <><Spinner /> Saving...</> : 'Save password'}
                  </button>
                  <button type="button" onClick={() => { setSettingPassword(false); setPassword(''); setConfirm(''); setError(''); }} className="text-sm font-bold text-moss hover:text-spruce transition-colors">
                    Cancel
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </Row>
      </div>

      {(error || note) && (
        <p role={error ? 'alert' : 'status'} className={`mt-6 text-sm font-bold ${error ? 'text-paprika-deep' : 'text-spruce'}`}>
          {error || note}
        </p>
      )}
    </div>
  );
}
