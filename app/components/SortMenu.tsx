'use client';

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { FiCheck, FiChevronDown } from 'react-icons/fi';
import { TbArrowsSort } from 'react-icons/tb';
import { dropdownPanel, dropdownRow } from './dropdown';

interface SortMenuProps<T extends string> {
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  /** Height, to match the search box beside it. */
  className?: string;
}

const pill = 'rounded-full border border-spruce/15 bg-white text-spruce transition-colors hover:border-spruce/40';

/** Picks a sort order: our own dropdown on computers, the phone's own picker on phones. */
export default function SortMenu<T extends string>({ value, options, onChange, label, className = 'h-12' }: SortMenuProps<T>) {
  const current = options.find(o => o.id === value)?.label;

  return (
    <>
      {/* The real select lies invisibly over the button. */}
      <div className={`sm:hidden relative shrink-0 aspect-square flex items-center justify-center has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-garden/40 ${pill} ${className}`}>
        <TbArrowsSort className="w-5 h-5" aria-hidden="true" />
        <select
          aria-label={label}
          value={value}
          onChange={e => onChange(e.target.value as T)}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        >
          {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>

      <Listbox as="div" value={value} onChange={onChange} className="hidden sm:block relative shrink-0">
        <ListboxButton
          aria-label={`${label}: ${current}`}
          className={`group px-4 flex items-center gap-2 text-sm font-bold data-[open]:border-spruce/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden ${pill} ${className}`}
        >
          {current}
          <FiChevronDown className="w-4 h-4 transition-transform duration-200 group-data-[open]:rotate-180" aria-hidden="true" />
        </ListboxButton>
        <ListboxOptions transition modal={false} className={`absolute right-0 top-full mt-2 w-44 origin-top-right ${dropdownPanel}`}>
          {options.map(o => (
            <ListboxOption key={o.id} value={o.id} className={`group ${dropdownRow} justify-between text-sm`}>
              {o.label}
              <FiCheck className="hidden group-data-[selected]:block w-4 h-4 text-garden" strokeWidth={3} aria-hidden="true" />
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
    </>
  );
}
