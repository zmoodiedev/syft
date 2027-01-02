'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import ConfirmModal from '@/app/components/ConfirmModal';
import { blockPerson } from '@/app/lib/safety';

/** Asks before blocking someone, then does it. */
export default function BlockModal({ person, isOpen, onClose, onBlocked }: {
  person: { id: string; name: string };
  isOpen: boolean;
  onClose: () => void;
  onBlocked: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const block = async () => {
    setBusy(true);
    try {
      await blockPerson(person.id);
      toast.success(`${person.name} is blocked`);
      onClose();
      onBlocked();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={block}
      title={`Block ${person.name}?`}
      message="You won’t be friends anymore, and you can’t find or add each other. They won’t be told. Recipes they already saved stay with them. You can unblock them in Edit profile."
      confirmLabel="Block"
      loading={busy}
    />
  );
}
