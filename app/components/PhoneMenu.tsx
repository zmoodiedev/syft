'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { motion } from 'framer-motion';
import { FiX } from 'react-icons/fi';
import Logo from './Logo';
import { Sprig } from './editorial/PassedAround';
import { InkButton } from './editorial/ui';

const ease = [0.22, 1, 0.36, 1] as const;

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/about', label: 'Who we are' },
  { href: '/roadmap', label: 'Roadmap' },
  { href: '/contact', label: 'Contact' },
];

/** The signed-out menu on phones, written out like a recipe card. */
export default function PhoneMenu({ inApp }: { inApp: boolean }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="md:hidden -mr-2.5 w-11 h-11 rounded-full flex flex-col items-center justify-center gap-[7px] text-spruce focus-visible:outline-2 focus-visible:outline-garden"
      >
        <span className="w-6 h-[2.5px] rounded-full bg-current" aria-hidden="true" />
        <span className="w-6 h-[2.5px] rounded-full bg-current" aria-hidden="true" />
      </button>

      <Dialog open={open} onClose={close} className="md:hidden relative z-[130]">
        <DialogPanel className="paper-grain !fixed inset-0 overflow-y-auto overflow-x-hidden bg-pistachio">
          <div className="min-h-full px-6 pb-10 flex flex-col">
            <div className="h-16 flex items-center justify-between">
              <Link href="/" onClick={close} aria-label="Syft home"><Logo className="h-[42px] w-auto" variant="green" /></Link>
              <button type="button" onClick={close} aria-label="Close menu" className="-mr-2.5 w-11 h-11 rounded-full flex items-center justify-center text-spruce focus-visible:outline-2 focus-visible:outline-garden">
                <FiX className="w-7 h-7" strokeWidth={2.4} aria-hidden="true" />
              </button>
            </div>

            <div className="relative mt-12">
              <motion.div
                initial={{ opacity: 0, rotate: 0 }}
                animate={{ opacity: 1, rotate: 22 }}
                transition={{ duration: 0.6, delay: 0.15, ease }}
                className="absolute right-4 -top-20 w-24"
                aria-hidden="true"
              >
                <Sprig className="w-full h-auto" />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, rotate: 0 }}
                animate={{ opacity: 1, rotate: -3 }}
                transition={{ duration: 0.5, delay: 0.1, ease }}
                className="absolute inset-0 rounded-[6px] border border-spruce/10 bg-lemon"
                aria-hidden="true"
              />
              <motion.div
                initial={{ opacity: 0, y: 20, rotate: 0 }}
                animate={{ opacity: 1, y: 0, rotate: -0.75 }}
                transition={{ duration: 0.5, ease }}
                className="relative rounded-[6px] border border-spruce/10 bg-white px-7 pt-8 pb-5 shadow-[0_30px_60px_-25px_rgba(var(--shadow-rgb),0.45)]"
              >
                <DialogTitle className="font-display font-semibold text-spruce text-[2.4rem] leading-none tracking-[-0.03em] pb-5 border-b-2 border-spruce">
                  Menu
                </DialogTitle>
                <ul>
                  {LINKS.filter(l => !(inApp && (l.href === '/pricing' || l.href === '/'))).map(l => (
                    <li key={l.href} className="border-b border-dotted border-spruce/30 last:border-0">
                      <Link href={l.href} onClick={close} className="block py-3.5 text-lg font-bold text-spruce">{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
              <span onClick={close}><InkButton href="/signup">Start your cookbook</InkButton></span>
              <Link href="/login" onClick={close} className="py-2 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-[6px]">Sign in</Link>
            </div>
          </div>
        </DialogPanel>
      </Dialog>
    </>
  );
}
