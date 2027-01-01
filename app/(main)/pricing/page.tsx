'use client';

import { useInApp } from '@/app/hooks/useInApp';
import { IMPORTS_PER_DAY, SCANS_PER_DAY } from '@/app/lib/limits';
import NotInApp from '@/app/components/NotInApp';
import { useAuth } from '@/app/context/AuthContext';
import { auth } from '@/app/lib/firebase';
import { useState } from 'react';
import { useDetectedCurrency, Currency } from '@/app/hooks/useDetectedCurrency';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import FaqList, { Faq } from '@/app/components/editorial/FaqList';

interface Plan {
  id: 'free' | 'yearly' | 'monthly';
  name: string;
  priceUSD: number;
  priceCAD: number;
  unit?: string;
  description: string;
  note?: string;
}

const plans: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    priceUSD: 0,
    priceCAD: 0,
    description: 'Up to 15 recipes. No time limit, no card.',
  },
  {
    id: 'yearly',
    name: 'Pro, yearly',
    priceUSD: 24.99,
    priceCAD: 34.49,
    unit: 'year',
    description: 'Unlimited recipes, friends and sharing. A year costs less than eight months of monthly.',
    note: 'Best value',
  },
  {
    id: 'monthly',
    name: 'Pro, monthly',
    priceUSD: 3.49,
    priceCAD: 4.82,
    unit: 'month',
    description: 'Everything in Pro. Cancel whenever you like.',
  },
];

const comparison: { label: string; free: boolean | string; pro: boolean | string }[] = [
  { label: 'Recipes', free: 'Up to 15', pro: 'Unlimited' },
  { label: 'Save from recipe sites, photos or by hand', free: true, pro: true },
  { label: 'Categories, search and cook mode', free: true, pro: true },
  { label: 'Friends', free: false, pro: true },
  { label: 'Send recipes to friends and share links', free: false, pro: true },
  { label: 'Priority support', free: false, pro: true },
];

const faqs: Faq[] = [
  {
    q: 'Can I change my plan anytime?',
    a: 'Yes. Pro starts as soon as you pay. You can switch between monthly and yearly, or cancel, from your billing page. If you cancel, you keep Pro until the end of the time you paid for.',
  },
  {
    q: 'What happens to my recipes if I downgrade?',
    a: "Nothing gets deleted. Your oldest 15 stay fully yours to edit, and the rest become read-only until you upgrade again. Adding friends and sharing recipes are paused too.",
  },
  {
    q: 'Can I get a refund?',
    a: "We don't refund part of a month or year, except where the law requires it. Cancel any time and you won't be charged again.",
  },
  {
    q: 'Is there a free trial?',
    a: "No trial, because Free doesn't expire. Use it as long as you like, and upgrade when you want unlimited recipes and sharing.",
  },
  {
    q: 'Are there any limits on importing?',
    a: `Importing and scanning recipes uses AI, so every account can import up to ${IMPORTS_PER_DAY} recipes and scan up to ${SCANS_PER_DAY} photos a day, on any plan. That's plenty for cooking. It just stops bots from running up the bill.`,
  },
  {
    q: 'How do payments work?',
    a: 'Payments run through Stripe. Your card details never touch Syft\'s servers.',
  },
];

function Check({ value }: { value: boolean | string }) {
  if (typeof value === 'string') return <span className="font-semibold text-spruce">{value}</span>;
  if (value) {
    return (
      <svg viewBox="0 0 20 20" className="w-5 h-5 text-spruce inline-block" fill="none" role="img" aria-label="Included">
        <path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return <span className="text-moss" role="img" aria-label="Not included">–</span>;
}

function PricingPageContent() {
  const { user } = useAuth();
  const [currency, setCurrency] = useDetectedCurrency();
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

  const currentPlan = user ? 'free' : null;

  const formatPrice = (plan: Plan) => {
    const price = currency === 'USD' ? plan.priceUSD : plan.priceCAD;
    if (price === 0) return '$0';
    return `${currency === 'USD' ? '$' : 'C$'}${price.toFixed(2)}`;
  };

  const getButtonText = (planId: string) => {
    if (checkoutLoading === planId) return 'Redirecting...';
    if (!user) return planId === 'free' ? 'Start free' : 'Get started';
    if (currentPlan === planId) return 'Current plan';
    switch (planId) {
      case 'free':    return 'Downgrade to Free';
      case 'monthly': return 'Go monthly';
      case 'yearly':  return 'Go yearly';
      default:        return 'Get started';
    }
  };

  const isButtonDisabled = (planId: string) =>
    Boolean((user && currentPlan === planId) || checkoutLoading);

  const handleUpgrade = async (planId: string) => {
    // This page shows before sign-in is known, so make sure before sending anyone to sign up.
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) { window.location.href = `/signup?plan=${planId}`; return; }
    if (planId === 'free') return;
    setCheckoutLoading(planId);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planId: planId as 'monthly' | 'yearly', currency }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error('Could not start checkout. Please try again.');
      }
    } catch {
      toast.error('Something went wrong.');
    } finally {
      setCheckoutLoading(null);
    }
  };

  return (
    <div className="paper-grain bg-mint min-h-screen">

      {/* Header */}
      <div className="container mx-auto max-w-7xl px-6 pt-20 lg:pt-28 pb-12 lg:pb-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-7 font-display font-semibold text-spruce text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.95] tracking-[-0.035em]"
        >
          Free to start.
          <br />
          Cheap to keep.
        </motion.h1>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-4 lg:col-start-9"
        >
          <p className="text-lg text-moss leading-relaxed mb-6">
            Save your first 15 recipes for free. Go Pro to add friends, share recipes and save as many as you like.
          </p>
          <div className="flex items-center gap-1 text-sm" role="group" aria-label="Currency">
            <span className="text-moss mr-2">Prices in</span>
            {(['USD', 'CAD'] as Currency[]).map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                aria-pressed={currency === c}
                className={`px-2 py-1 font-bold underline-offset-[6px] decoration-2 transition-colors ${
                  currency === c
                    ? 'text-spruce underline decoration-garden'
                    : 'text-moss hover:text-spruce'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* The menu */}
      <div className="container mx-auto max-w-7xl px-6">
        <ul className="border-t-2 border-spruce">
          {plans.map((plan, i) => {
            const featured = plan.id === 'yearly';
            return (
              <motion.li
                key={plan.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 + i * 0.08 }}
                className="border-b border-spruce/15 py-8 lg:py-10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 md:gap-12 items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 sm:gap-x-4 gap-y-2">
                    <h2 className="font-display font-semibold text-spruce text-[clamp(1.4rem,7vw,1.75rem)] sm:text-[clamp(1.75rem,3vw,2.5rem)] leading-none tracking-[-0.025em] shrink-0">
                      {plan.name}
                    </h2>
                    {plan.note && (
                      <span className="hidden sm:inline text-sm font-bold text-garden shrink-0">{plan.note}</span>
                    )}
                    <span className="flex-1 min-w-3 sm:min-w-6 border-b-2 border-dotted border-spruce/25 -translate-y-1.5" aria-hidden="true" />
                    <span className="shrink-0 ml-auto text-right">
                      <span className="font-display font-semibold text-spruce text-[clamp(1.4rem,7vw,1.75rem)] sm:text-[clamp(1.75rem,3vw,2.5rem)] leading-none tracking-[-0.025em] tabular-nums">
                        {formatPrice(plan)}
                      </span>
                      {plan.unit && <span className="block sm:inline text-moss text-sm sm:ml-1 mt-1 sm:mt-0">/ {plan.unit}</span>}
                    </span>
                  </div>
                  <p className="mt-3 text-moss leading-relaxed max-w-xl">
                    {plan.note && <span className="sm:hidden font-bold text-garden">{plan.note}. </span>}
                    {plan.description}
                  </p>
                </div>

                <button
                  onClick={() => handleUpgrade(plan.id)}
                  disabled={isButtonDisabled(plan.id)}
                  className={`justify-self-start md:justify-self-end md:w-44 rounded-full px-6 py-3 text-sm font-bold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed enabled:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden ${
                    featured
                      ? 'bg-garden text-white shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)]'
                      : 'border-2 border-spruce/20 text-spruce enabled:hover:border-spruce'
                  }`}
                >
                  {getButtonText(plan.id)}
                </button>
              </motion.li>
            );
          })}
        </ul>
      </div>

      {/* Comparison */}
      <section className="container mx-auto max-w-7xl px-6 pt-24 lg:pt-32 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-4 font-display font-semibold text-spruce text-[clamp(2.2rem,4vw,3.25rem)] leading-[1] tracking-[-0.03em] text-balance"
        >
          What&apos;s included
        </motion.h2>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-7 lg:col-start-6"
        >
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-spruce">
                <th scope="col" className="py-3 font-normal"><span className="sr-only">Feature</span></th>
                <th scope="col" className="py-3 w-[4.5rem] sm:w-32 text-center font-display text-lg font-semibold text-spruce">Free</th>
                <th scope="col" className="py-3 w-[4.5rem] sm:w-32 text-center font-display text-lg font-semibold text-spruce">Pro</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr key={row.label} className="border-b border-spruce/15">
                  <th scope="row" className="py-4 pr-4 font-normal text-moss leading-snug">{row.label}</th>
                  <td className="py-4 text-center text-sm"><Check value={row.free} /></td>
                  <td className="py-4 text-center text-sm"><Check value={row.pro} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      </section>

      {/* Billing questions */}
      <section className="container mx-auto max-w-7xl px-6 py-24 lg:py-32 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-4"
        >
          <h2 className="font-display font-semibold text-spruce text-[clamp(2.2rem,4vw,3.25rem)] leading-[1] tracking-[-0.03em] text-balance mb-6">
            Billing questions
          </h2>
          <p className="text-moss text-lg leading-relaxed mb-6">Anything else on your mind?</p>
          <Link
            href="/contact"
            className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-[6px] hover:decoration-[3px]"
          >
            Get in touch
          </Link>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-7 lg:col-start-6"
        >
          <FaqList items={faqs} />
        </motion.div>
      </section>
    </div>
  );
}

export default function PricingPage() {
  // Inside the Android app there's no checkout (Google Play billing rules).
  const inApp = useInApp();
  return inApp ? <NotInApp /> : <PricingPageContent />;
}
