'use client';

import { useState } from 'react';
import ModalShell, { modalCancel, modalDanger } from '@/app/components/editorial/ModalShell';
import { Spinner } from '@/app/components/editorial/forms';
import { UserProfile } from '@/app/models/User';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  userProfile: UserProfile | null;
}

const DELETED_ITEMS = [
  'Every recipe in your cookbook, with its photos',
  'Your profile and photo',
  'Your friends list and friend requests',
  'Recipes you sent or were sent, and your share links',
  'Your notifications',
];

export default function DeleteAccountModal({
  isOpen,
  onClose,
  onConfirm,
  userProfile,
}: DeleteAccountModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const hasActiveSub = userProfile?.subscriptionStatus === 'active';
  const isConfirmed = confirmText.trim().toUpperCase() === 'DELETE';

  const handleConfirm = async () => {
    if (!isConfirmed) return;
    setLoading(true);
    setFailed(false);
    try {
      await onConfirm();
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setConfirmText('');
    setFailed(false);
    onClose();
  };

  return (
    <ModalShell isOpen={isOpen} onClose={handleClose} title="Delete your account?" size="md" busy={loading}>
      <p className="mt-2 text-steel leading-relaxed">
        This can&rsquo;t be undone. All of this goes, straight away:
      </p>

      <ul className="mt-4 space-y-2">
        {DELETED_ITEMS.map(item => (
          <li key={item} className="flex gap-3 text-cast-iron leading-snug">
            <span className="mt-[0.45rem] w-1.5 h-1.5 shrink-0 rounded-full bg-tomato" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-steel leading-relaxed">
        Recipes friends already saved to their own cookbooks stay with them.
      </p>

      {hasActiveSub && (
        <div className="mt-5 rounded-2xl bg-cream border-l-4 border-tomato px-4 py-3.5">
          <p className="font-bold text-cast-iron">Your Pro plan ends now</p>
          <p className="mt-0.5 text-sm text-steel leading-relaxed">
            We cancel it as part of deleting your account. You won&rsquo;t be charged again, and the time left on it isn&rsquo;t refunded.
          </p>
        </div>
      )}

      <label className="mt-6 block">
        <span className="block font-bold text-cast-iron">
          Type <span className="font-mono">DELETE</span> to confirm
        </span>
        <input
          type="text"
          value={confirmText}
          onChange={e => setConfirmText(e.target.value)}
          disabled={loading}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="mt-2 w-full rounded-xl border-2 border-cast-iron/15 bg-white px-4 py-3 font-mono text-cast-iron transition-colors focus:outline-none focus:border-tomato disabled:opacity-50"
        />
      </label>

      {failed && (
        <p role="alert" className="mt-3 text-sm font-bold text-tomato">
          Something went wrong. Try again, or get in touch through the contact page.
        </p>
      )}

      <div className="mt-6 flex gap-2.5">
        <button onClick={handleClose} disabled={loading} className={modalCancel}>
          Keep my account
        </button>
        <button onClick={handleConfirm} disabled={!isConfirmed || loading} className={modalDanger}>
          {loading ? <><Spinner /> Deleting...</> : 'Delete account'}
        </button>
      </div>
    </ModalShell>
  );
}
