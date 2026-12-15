'use client';

import { ReactNode } from 'react';
import { Dialog } from '@headlessui/react';
import { motion } from 'framer-motion';
import { FiX } from 'react-icons/fi';

/** The editorial dialog: warm panel, big serif title, bottom sheet on phones. */
export default function ModalShell({
  isOpen,
  onClose,
  title,
  children,
  size = 'sm',
  busy = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md';
  /** While true, the dialog can't be dismissed. */
  busy?: boolean;
}) {
  const close = () => { if (!busy) onClose(); };
  return (
    <Dialog open={isOpen} onClose={close} className="relative z-[130]">
      <div className="fixed inset-0 bg-cast-iron/50" aria-hidden="true" />
      <div className="fixed inset-0 flex items-end sm:items-center justify-center sm:p-4">
        <Dialog.Panel
          as={motion.div}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className={`w-full ${size === 'md' ? 'sm:max-w-md' : 'sm:max-w-sm'} max-h-[92vh] overflow-y-auto bg-eggshell rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 sm:p-7`}
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="font-display font-semibold text-cast-iron text-[1.75rem] leading-[1.05] tracking-[-0.03em] text-balance">
              {title}
            </Dialog.Title>
            <button
              onClick={close}
              disabled={busy}
              aria-label="Close"
              className="-mt-1 -mr-2 w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-steel hover:text-cast-iron hover:bg-cast-iron/5 disabled:opacity-40"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
          {children}
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}

export const modalCancel =
  'flex-1 rounded-full border-2 border-cast-iron/15 px-4 py-3 font-bold text-cast-iron transition-colors hover:border-cast-iron/40 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato';

export const modalDanger =
  'flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-tomato px-4 py-3 font-bold text-white transition-colors enabled:hover:bg-cast-iron disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cast-iron';
