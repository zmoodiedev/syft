/** The look of the site's dropdown menus on computers: a floating white panel with soft rows. */
export const dropdownPanel =
  'z-[110] rounded-2xl border border-spruce/10 bg-white p-1.5 shadow-[0_2px_6px_-2px_rgba(var(--shadow-rgb),0.12),0_24px_48px_-16px_rgba(var(--shadow-rgb),0.35)] ' +
  'transition duration-150 ease-out data-[closed]:scale-95 data-[closed]:-translate-y-1 data-[closed]:opacity-0 motion-reduce:transition-none focus:outline-none';

/** Highlighted by the mouse or the arrow keys (data-focus comes from Headless UI). */
export const dropdownRow =
  'flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-left font-bold text-spruce transition-colors data-[focus]:bg-pistachio-soft focus:outline-none';
