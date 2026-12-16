'use client';

import { useState, useEffect } from 'react';
import { Dialog } from '@headlessui/react';
import { motion } from 'framer-motion';
import { FiX, FiCheck } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { logEvent } from '@/app/lib/analytics';
import { useDetectedCurrency, Currency } from '@/app/hooks/useDetectedCurrency';
import { Spinner } from '@/app/components/editorial/forms';
import { useInApp } from '@/app/hooks/useInApp';

export type UpgradeReason = 'recipe_limit' | 'social_features' | 'recipe_sharing' | 'reactivate' | 'upgrade';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  reason?: UpgradeReason;
}

const COPY: Record<UpgradeReason, { title: string; body: string }> = {
  recipe_limit: {
    title: 'Your cookbook is full.',
    body: 'Free holds 15 recipes. Pro has no limit.',
  },
  social_features: {
    title: 'Friends are on Pro.',
    body: 'Add friends, see their cookbooks and send each other recipes.',
  },
  recipe_sharing: {
    title: 'Sharing is on Pro.',
    body: 'Send recipes to friends, or share a link anyone can open.',
  },
  reactivate: {
    title: 'Pick Pro back up.',
    body: 'Your read-only recipes unlock the moment you’re back.',
  },
  upgrade: {
    title: 'Go Pro.',
    body: 'More room, and your friends in the mix.',
  },
};

// Inside the Android app there's no checkout (Play only allows Play billing), so say what the
// limit is and leave it there.
const APP_COPY: Record<UpgradeReason, { title: string; body: string }> = {
  recipe_limit: {
    title: 'Your cookbook is full.',
    body: 'A free account holds 15 recipes. Delete one to make room for a new one.',
  },
  social_features: {
    title: 'Friends are on Pro.',
    body: 'Friends and their cookbooks are part of Syft Pro, which isn’t available in the app.',
  },
  recipe_sharing: {
    title: 'Sharing is on Pro.',
    body: 'Sending recipes and share links are part of Syft Pro, which isn’t available in the app.',
  },
  reactivate: {
    title: 'Pro has ended.',
    body: 'Recipes past the first 15 are read-only for now. Everything is still there.',
  },
  upgrade: {
    title: 'Syft Pro.',
    body: 'Syft Pro isn’t available in the app.',
  },
};

const FEATURES = ['Unlimited recipes', 'Friends and their cookbooks', 'Send recipes and share links'];

type Cycle = 'yearly' | 'monthly';

const PLANS: { id: Cycle; name: string; price: Record<Currency, string>; per: string; note: string }[] = [
  { id: 'yearly', name: 'Yearly', price: { USD: '$24.99', CAD: 'C$34.49' }, per: '/ yr', note: 'Less than eight months of monthly' },
  { id: 'monthly', name: 'Monthly', price: { USD: '$3.49', CAD: 'C$4.82' }, per: '/ mo', note: 'Cancel whenever you like' },
];

export default function UpgradeModal({ isOpen, onClose, reason = 'upgrade' }: UpgradeModalProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [cycle, setCycle] = useState<Cycle>('yearly');
  const [currency, setCurrency] = useDetectedCurrency();
  const inApp = useInApp();
  const copy = (inApp ? APP_COPY : COPY)[reason];

  useEffect(() => {
    if (isOpen && user) logEvent(user, 'upgrade_modal_opened', { reason });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleUpgrade = async () => {
    if (!user) {
      router.push('/login');
      return;
    }
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planId: cycle, currency }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      toast.error('Checkout didn’t start. Try again.');
    } catch {
      toast.error('Something went wrong.');
    }
    setLoading(false);
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-[130]">
      <div className="fixed inset-0 bg-cast-iron/50" aria-hidden="true" />
      <div className="fixed inset-0 flex items-end sm:items-center justify-center sm:p-4">
        <Dialog.Panel
          as={motion.div}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-eggshell rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 sm:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="font-display font-semibold text-cast-iron text-[2rem] leading-[1.05] tracking-[-0.03em] text-balance">
              {copy.title}
            </Dialog.Title>
            <button
              onClick={onClose}
              aria-label="Close"
              className="-mt-1 -mr-2 w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-steel hover:text-cast-iron hover:bg-cast-iron/5"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
          <p className="mt-2 text-steel leading-relaxed">{copy.body}</p>

          {inApp ? (
            <button
              onClick={onClose}
              className="mt-6 w-full inline-flex items-center justify-center rounded-full bg-cast-iron text-cream py-3.5 font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
            >
              Got it
            </button>
          ) : (<>
          <ul className="mt-5 space-y-2">
            {FEATURES.map(f => (
              <li key={f} className="flex items-center gap-2.5 text-cast-iron">
                <FiCheck className="w-4 h-4 text-light-green shrink-0" strokeWidth={3} aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>

          <fieldset className="mt-6">
            <legend className="sr-only">Billing cycle</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {PLANS.map(plan => {
                const on = cycle === plan.id;
                return (
                  <label
                    key={plan.id}
                    className={`flex flex-col rounded-2xl border-2 p-4 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tomato ${
                      on ? 'border-cast-iron bg-white' : 'border-cast-iron/10 bg-white/60 hover:border-cast-iron/30'
                    }`}
                  >
                    <input type="radio" name="upgrade-cycle" value={plan.id} checked={on} onChange={() => setCycle(plan.id)} className="sr-only" />
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cast-iron">{plan.name}</span>
                      <span aria-hidden="true" className={`w-4 h-4 shrink-0 rounded-full border-2 flex items-center justify-center ${on ? 'border-cast-iron' : 'border-cast-iron/30'}`}>
                        {on && <span className="w-2 h-2 rounded-full bg-tomato" />}
                      </span>
                    </span>
                    <span className="mt-2 flex items-baseline gap-1">
                      <span className="font-display font-semibold text-cast-iron text-2xl tracking-[-0.02em] tabular-nums">{plan.price[currency]}</span>
                      <span className="text-sm text-steel">{plan.per}</span>
                    </span>
                    <span className="mt-1 text-xs text-steel leading-snug">{plan.note}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <button
            onClick={handleUpgrade}
            disabled={loading}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full bg-cast-iron text-cream py-3.5 font-bold shadow-[0_14px_30px_-12px_rgba(44,26,14,0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
          >
            {loading ? <><Spinner /> Opening checkout...</> : `Go Pro, ${cycle}`}
          </button>

          <div className="mt-4 flex items-center justify-between gap-4 text-sm">
            <p className="text-steel">Payments run through Stripe. Cancel any time.</p>
            <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Currency">
              {(['USD', 'CAD'] as Currency[]).map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  aria-pressed={currency === c}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${currency === c ? 'bg-cast-iron text-cream' : 'text-steel hover:text-cast-iron'}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          </>)}
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
