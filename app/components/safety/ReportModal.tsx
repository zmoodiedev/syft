'use client';

import { useState } from 'react';
import ModalShell, { modalCancel, modalDanger } from '@/app/components/editorial/ModalShell';
import { Spinner } from '@/app/components/editorial/forms';
import { REPORT_DETAILS_MAX, REPORT_REASONS, type ReportKind, type ReportReason } from '@/app/lib/reports';
import { sendReport } from '@/app/lib/safety';

/** Report a recipe or a person. Once it's sent, offers to block them too. */
export default function ReportModal({ isOpen, onClose, kind, id, title, onBlock }: {
  isOpen: boolean;
  onClose: () => void;
  kind: ReportKind;
  id: string;
  title: string;
  /** Opens the block question. Leave out when there's nobody to block. */
  onBlock?: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [state, setState] = useState<'form' | 'sending' | 'sent'>('form');

  const close = () => {
    onClose();
    setReason(null); setDetails(''); setError(''); setState('form');
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) { setError('Pick a reason first.'); return; }
    setError('');
    setState('sending');
    try {
      await sendReport({ kind, id, reason, details });
      setState('sent');
    } catch (err) {
      setError((err as Error).message);
      setState('form');
    }
  };

  const childNote = (
    <p className="mt-4 rounded-2xl bg-pistachio-soft px-4 py-3.5 text-spruce leading-relaxed">
      If a child is in danger right now, call your local police first. In Canada you can also report it to{' '}
      <a href="https://www.cybertip.ca" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-garden decoration-2 underline-offset-4">
        Cybertip.ca<span className="sr-only"> (opens in a new tab)</span>
      </a>.
    </p>
  );

  return (
    <ModalShell isOpen={isOpen} onClose={close} title={state === 'sent' ? 'Thanks for telling us.' : title} size="md" busy={state === 'sending'}>
      {state === 'sent' ? (
        <div role="status">
          <p className="mt-2 text-moss leading-relaxed">We’ll take a look. We won’t tell them it was you.</p>
          {reason === 'child' && childNote}
          <div className="mt-6 flex gap-2.5">
            {onBlock && (
              <button type="button" onClick={() => { close(); onBlock(); }} className={modalCancel}>
                Block them too
              </button>
            )}
            <button type="button" onClick={close} className="flex-1 rounded-full bg-garden px-4 py-3 font-bold text-white transition-colors hover:bg-spruce focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden">
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={send}>
          <fieldset className="mt-4" aria-describedby={error ? 'report-error' : undefined}>
            <legend className="text-moss leading-relaxed">What’s wrong? We won’t tell them it was you.</legend>
            <div className="mt-3 space-y-0.5">
              {REPORT_REASONS.map(r => (
                <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 font-bold text-spruce hover:bg-spruce/5">
                  <input
                    type="radio"
                    name="reason"
                    value={r.id}
                    checked={reason === r.id}
                    onChange={() => { setReason(r.id); setError(''); }}
                    className="h-5 w-5 shrink-0 appearance-none rounded-full border-2 border-field bg-white transition-[border-width] checked:border-[6px] checked:border-garden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
                  />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>
          {reason === 'child' && childNote}
          <label htmlFor="report-details" className="mt-5 block font-bold text-spruce">Anything else? <span className="font-normal text-moss">Optional</span></label>
          <textarea
            id="report-details"
            rows={3}
            maxLength={REPORT_DETAILS_MAX}
            value={details}
            onChange={e => setDetails(e.target.value)}
            className="mt-2 w-full resize-none rounded-xl border border-field bg-white px-4 py-3 text-spruce leading-relaxed transition-colors focus:border-garden focus:outline-none focus:ring-2 focus:ring-garden/40"
          />
          {error && <p id="report-error" role="alert" className="mt-3 text-sm font-bold text-paprika-deep">{error}</p>}
          <div className="mt-5 flex gap-2.5">
            <button type="button" onClick={close} disabled={state === 'sending'} className={modalCancel}>Cancel</button>
            <button type="submit" disabled={state === 'sending'} className={modalDanger}>
              {state === 'sending' ? <><Spinner /> Sending...</> : 'Report'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
