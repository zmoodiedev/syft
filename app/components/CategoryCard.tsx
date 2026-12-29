'use client';

import { useState } from 'react';
import Image from 'next/image';
import { FiTag, FiX } from 'react-icons/fi';

interface CategoryCardProps {
  name: string;
  /** How many of your recipes use it. */
  count: number;
  /** A photo from one of those recipes. */
  photo: string | null;
  onRemove: () => void;
  /** Shows the recipes in this category. Left out when there's nothing to show. */
  onOpen?: () => void;
}

/** One category in the manager on your profile. */
export default function CategoryCard({ name, count, photo, onRemove, onOpen }: CategoryCardProps) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);

  const content = (
    <>
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-pistachio/70 flex items-center justify-center text-garden">
        {photo && failedPhoto !== photo ? (
          <Image
            src={photo}
            alt=""
            fill
            sizes="56px"
            className="object-cover"
            onError={() => setFailedPhoto(photo)}
            unoptimized={!photo.includes('res.cloudinary.com')}
          />
        ) : (
          <FiTag className="h-5 w-5" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-semibold text-xl leading-tight tracking-[-0.015em] text-spruce line-clamp-2 break-words">{name}</span>
        <span className="block mt-0.5 text-sm text-moss">
          {count === 0 ? 'No recipes yet' : `${count} ${count === 1 ? 'recipe' : 'recipes'}`}
        </span>
      </span>
    </>
  );
  const contentClass = 'flex flex-1 min-w-0 items-center gap-3 rounded-2xl p-4 pr-1 text-left';

  return (
    <li className={`flex items-center rounded-2xl border border-spruce/10 bg-white pr-2 shadow-sm transition-colors ${onOpen ? 'hover:border-spruce/25' : ''}`}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={`${contentClass} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden`}
        >
          {content}
        </button>
      ) : (
        <div className={contentClass}>{content}</div>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        title="Remove category"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-moss transition-colors hover:bg-spruce/5 hover:text-spruce focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
      >
        <FiX className="h-4 w-4" />
      </button>
    </li>
  );
}
