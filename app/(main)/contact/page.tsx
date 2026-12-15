'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { Field, InkSubmit, Notice, Spinner } from '@/app/components/editorial/forms';

const TOPICS = [
  { id: 'bug', label: 'Found a bug', hint: 'What happened, and what did you expect? Your phone or browser helps too.' },
  { id: 'idea', label: 'Feature idea', hint: 'What would you like Syft to do? Tell us what you were trying to cook.' },
  { id: 'feedback', label: 'Feedback', hint: 'What works, what doesn’t, what bugs you. All of it helps.' },
  { id: 'hi', label: 'Just saying hi', hint: 'What’s cooking?' },
] as const;

type TopicId = (typeof TOPICS)[number]['id'];

const MAX_MESSAGE = 5000;

export default function ContactPage() {
  const { user } = useAuth();
  const [topic, setTopic] = useState<TopicId>('feedback');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const prefilled = useRef(false);

  // Signed in? Fill in who you are, once, without overwriting anything typed.
  useEffect(() => {
    if (!user || prefilled.current) return;
    prefilled.current = true;
    setName(n => n || user.displayName || '');
    setEmail(e => e || user.email || '');
  }, [user]);

  const current = TOPICS.find(t => t.id === topic)!;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: `Topic: ${current.label}\n\n${message.trim()}` }),
      });
      if (!res.ok) throw new Error();
      setSentTo(email.trim());
      setMessage('');
    } catch {
      setError('That didn’t send. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-eggshell">
      <div className="container mx-auto max-w-6xl px-6 pt-14 sm:pt-20 pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-16 gap-y-12 items-start">

          {/* The pitch */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-5 lg:col-start-1 lg:row-start-1"
          >
            <h1 className="font-display font-semibold text-cast-iron text-[clamp(3rem,7vw,5.25rem)] leading-[0.92] tracking-[-0.04em]">
              Say hello.
            </h1>
            <p className="mt-6 text-lg text-steel leading-relaxed max-w-md text-pretty">
              Found a bug, got an idea, or just want to talk food? Every message lands with the person who builds Syft.
            </p>
          </motion.div>

          {/* Right: the form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2"
          >
            <div className="rounded-[6px] bg-cream border border-cast-iron/10 p-6 sm:p-10">
              {sentTo ? (
                <div role="status" aria-live="polite" className="py-6">
                  <h2 className="font-display font-semibold text-cast-iron text-4xl tracking-[-0.03em]">Sent. Thank you.</h2>
                  <p className="mt-3 text-steel leading-relaxed max-w-md">
                    We&apos;ll reply to <span className="font-bold text-cast-iron break-all">{sentTo}</span>, usually within a day or two.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSentTo(null)}
                    className="mt-8 font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4 hover:decoration-[3px]"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <fieldset>
                    <legend className="font-display font-semibold text-cast-iron text-2xl tracking-[-0.02em] mb-4">
                      What&apos;s it about?
                    </legend>
                    <div className="flex flex-wrap gap-2.5">
                      {TOPICS.map(t => {
                        const active = topic === t.id;
                        return (
                          <label
                            key={t.id}
                            className={`cursor-pointer rounded-full border-2 px-3.5 sm:px-4 py-2 text-[0.95rem] sm:text-base font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tomato ${
                              active
                                ? 'bg-cast-iron border-cast-iron text-cream'
                                : 'bg-eggshell border-cast-iron/15 text-cast-iron hover:border-cast-iron/40'
                            }`}
                          >
                            <input
                              type="radio"
                              name="topic"
                              value={t.id}
                              checked={active}
                              onChange={() => setTopic(t.id)}
                              className="sr-only"
                            />
                            {t.label}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <Field
                      label="Your name"
                      id="name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                    <Field
                      label="Email"
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="So we can write back"
                    />
                  </div>

                  <div className="mt-5">
                    <div className="flex items-baseline justify-between gap-4 mb-2">
                      <label htmlFor="message" className="block text-sm font-bold text-cast-iron">Message</label>
                      {message.length > MAX_MESSAGE * 0.8 && (
                        <span className={`text-xs tabular-nums ${message.length > MAX_MESSAGE ? 'text-tomato font-bold' : 'text-steel'}`}>
                          {message.length} / {MAX_MESSAGE}
                        </span>
                      )}
                    </div>
                    <textarea
                      id="message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      required
                      maxLength={MAX_MESSAGE}
                      rows={7}
                      placeholder={current.hint}
                      className="w-full bg-white border border-cast-iron/15 rounded-xl py-3 px-4 text-cast-iron placeholder:text-steel/50 focus:outline-none focus:ring-2 focus:ring-light-green/25 focus:border-light-green transition-colors resize-y min-h-40 leading-relaxed"
                    />
                  </div>

                  {error && <div className="mt-5 -mb-1"><Notice>{error}</Notice></div>}

                  <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                    <InkSubmit type="submit" disabled={sending} className="sm:w-auto sm:px-8">
                      {sending ? <><Spinner /> Sending...</> : 'Send message'}
                    </InkSubmit>
                    <p className="text-sm text-steel">We only use your email to reply.</p>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
          {/* Notes: under the form on phones, under the heading on desktop */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="lg:col-span-5 lg:col-start-1 lg:row-start-2"
          >
            <dl className="border-t-2 border-cast-iron max-w-md">
              <div className="py-4 border-b border-cast-iron/15">
                <dt className="font-bold text-cast-iron">Replies</dt>
                <dd className="text-steel">Usually within a day or two. Sometimes faster.</dd>
              </div>
              <div className="py-4 border-b border-cast-iron/15">
                <dt className="font-bold text-cast-iron">Bugs</dt>
                <dd className="text-steel">Tell us what you tapped and what went wrong. You can reply with a screenshot later.</dd>
              </div>
            </dl>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="hidden lg:block mt-14 relative w-72 -rotate-2"
            >
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rotate-3 w-20 h-6 bg-tomato/25 border border-tomato/20 z-10" aria-hidden="true" />
              <div className="bg-white p-2.5 rounded-[6px] border border-cast-iron/10 shadow-[0_30px_60px_-30px_rgba(44,26,14,0.5)]">
                <Image
                  src="/images/branding/ollie_arthur.png"
                  alt="Ollie and Arthur, the Syft corgis"
                  width={1006}
                  height={728}
                  className="w-full h-auto rounded-[3px]"
                />
              </div>
            </motion.div>
          </motion.div>

        </div>
      </div>
    </div>
  );
}
