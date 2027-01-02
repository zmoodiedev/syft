'use client';

import { scrollBehavior } from '@/app/lib/scroll';
import { useState, useEffect, useRef } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { uploadImage, copyPhotoFromWeb, deleteImage, PhotoUploadError } from '@/lib/cloudinary';
import UpgradeModal from './UpgradeModal';
import { FiPlus, FiX, FiCamera, FiCheck, FiImage } from 'react-icons/fi';
import {
  genId, parseIngredientLine, formatIngredient, parseIngredientText, parseInstructionText,
} from '@/app/lib/recipeText';

export const DEFAULT_CATEGORIES = [
  'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Baking',
];

export const RECIPE_CATEGORIES = DEFAULT_CATEGORIES;

export interface SectionBlock {
  type: 'section';
  id: string;
  label: string;
}

export type IngredientBlock =
  | { type: 'item'; id: string; amount: string; unit: string; item: string }
  | SectionBlock;

export type InstructionBlock =
  | { type: 'item'; id: string; text: string }
  | SectionBlock;

// Legacy types kept for backward-compat (old Firestore data uses groupName)
export interface Ingredient {
  amount: string;
  unit: string;
  item: string;
  id: string;
  groupName?: string;
}

export interface Instruction {
  text: string;
  id: string;
  groupName?: string;
}

export interface Recipe {
  id?: string;
  name: string;
  servings?: string;
  prepTime: string;
  cookTime: string;
  ingredients: IngredientBlock[];
  instructions: InstructionBlock[] | string[];
  categories?: string[];
  imageUrl?: string | null;
  userId?: string;
  sourceUrl?: string;
  visibility?: string;
  locked?: boolean;
}

export interface RecipeFormProps {
  initialData?: Recipe;
  onSubmit?: (data: Recipe) => Promise<void>;
  submitButtonText?: string;
  /** Shows a Cancel button in the save bar. */
  onCancel?: () => void;
  /** Called whenever the form goes from clean to edited, or back. */
  onDirtyChange?: (dirty: boolean) => void;
}

type ItemIngredient = Extract<IngredientBlock, { type: 'item' }>;
type ItemStep = Extract<InstructionBlock, { type: 'item' }>;
type ListType = 'ingredients' | 'instructions';

function migrateIngredients(
  raw: Array<IngredientBlock | Ingredient | { type?: string; [key: string]: unknown }>
): IngredientBlock[] {
  if (!raw || raw.length === 0) {
    return [{ type: 'item', id: genId(), amount: '', unit: '', item: '' }];
  }
  if (raw.some(e => (e as IngredientBlock).type === 'section' || (e as IngredientBlock).type === 'item')) {
    return raw as IngredientBlock[];
  }
  const blocks: IngredientBlock[] = [];
  let lastGroup = '';
  for (const ing of raw as Ingredient[]) {
    const group = ing.groupName?.trim() || '';
    if (group && group !== lastGroup) blocks.push({ type: 'section', id: genId(), label: group });
    lastGroup = group;
    blocks.push({ type: 'item', id: ing.id || genId(), amount: ing.amount || '', unit: ing.unit || '', item: ing.item || '' });
  }
  return blocks;
}

function migrateInstructions(
  raw: Array<InstructionBlock | Instruction | string | { type?: string; [key: string]: unknown }>
): InstructionBlock[] {
  if (!raw || raw.length === 0) {
    return [{ type: 'item', id: genId(), text: '' }];
  }
  if (typeof raw[0] === 'string') {
    return (raw as string[]).map(text => ({ type: 'item' as const, id: genId(), text }));
  }
  if (raw.some(e => (e as InstructionBlock).type === 'section' || (e as InstructionBlock).type === 'item')) {
    return raw as InstructionBlock[];
  }
  const blocks: InstructionBlock[] = [];
  let lastGroup = '';
  for (const instr of raw as Instruction[]) {
    const group = instr.groupName?.trim() || '';
    if (group && group !== lastGroup) blocks.push({ type: 'section', id: genId(), label: group });
    lastGroup = group;
    blocks.push({ type: 'item', id: instr.id || genId(), text: instr.text || '' });
  }
  return blocks;
}

const autoSize = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

const fieldClass =
  'w-full bg-white border border-field rounded-xl py-2.5 px-3.5 text-spruce placeholder:text-moss/75 ' +
  'focus:outline-none focus:ring-2 focus:ring-garden/40 focus:border-garden transition-colors';

const rowInputClass =
  'flex-1 min-w-0 bg-transparent rounded-lg px-2 text-spruce placeholder:text-moss/75 ' +
  'focus:outline-none focus:bg-white focus:ring-2 focus:ring-garden/40 transition-colors';

const showOnRowHover =
  'opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-70';

export default function RecipeForm({ initialData, onSubmit, submitButtonText, onCancel, onDirtyChange }: RecipeFormProps) {
  const { user } = useAuth();
  const router = useRouter();
  const isEditMode = !!initialData?.id;

  const [selectedCategories, setSelectedCategories] = useState<string[]>(initialData?.categories || []);
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl || '');
  const [imageBroken, setImageBroken] = useState(false);
  const [showImageLink, setShowImageLink] = useState(false);
  const [imageLinkDraft, setImageLinkDraft] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [photoDragOver, setPhotoDragOver] = useState(false);
  const [visibility, setVisibility] = useState(initialData?.visibility?.toLowerCase() === 'private' ? 'private' : 'friends');

  const [ingredientBlocks, setIngredientBlocks] = useState<IngredientBlock[]>(() =>
    migrateIngredients(initialData?.ingredients || [])
  );
  const [instructionBlocks, setInstructionBlocks] = useState<InstructionBlock[]>(() =>
    migrateInstructions((initialData?.instructions || []) as Parameters<typeof migrateInstructions>[0])
  );
  // What the person typed for each ingredient line. Parsed into amount/unit/item as they type.
  const [ingredientText, setIngredientText] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    migrateIngredients(initialData?.ingredients || []).forEach(b => {
      if (b.type === 'item') map[b.id] = formatIngredient(b);
    });
    return map;
  });

  const [userCategories, setUserCategories] = useState<string[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [listsEdited, setListsEdited] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const savedRef = useRef(false);
  const dragInfo = useRef<{ listType: ListType; sourceIdx: number; rowEls: HTMLElement[]; targetIdx: number } | null>(null);
  const [dragging, setDragging] = useState<{ listType: ListType; sourceIdx: number; targetIdx: number } | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting, isDirty } } = useForm<Recipe>({
    defaultValues: {
      name: initialData?.name || '',
      servings: initialData?.servings || '',
      prepTime: initialData?.prepTime || '',
      cookTime: initialData?.cookTime || '',
      sourceUrl: initialData?.sourceUrl || '',
    },
  });

  const dirty = isDirty || listsEdited;
  const edited = () => setListsEdited(true);

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (savedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  useEffect(() => {
    const fetchUserCategories = async () => {
      if (!user) return;
      const extras = (initialData?.categories || []);
      try {
        setIsLoadingCategories(true);
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const all = [...DEFAULT_CATEGORIES];
        const custom: string[] = userDoc.exists() ? userDoc.data().customCategories || [] : [];
        [...custom, ...extras].forEach(c => { if (!all.includes(c)) all.push(c); });
        setUserCategories(all);
      } catch {
        toast.error('Failed to load your categories');
        setUserCategories([...DEFAULT_CATEGORIES, ...extras.filter(c => !DEFAULT_CATEGORIES.includes(c))]);
      } finally {
        setIsLoadingCategories(false);
      }
    };
    fetchUserCategories();
  }, [user, initialData?.categories]);

  // Move focus to a freshly added row once it exists in the DOM.
  useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-focus-id="${id}"]`);
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
  }, [ingredientBlocks, instructionBlocks]);

  useEffect(() => {
    document.querySelectorAll<HTMLTextAreaElement>('textarea[data-autosize]').forEach(autoSize);
  }, [instructionBlocks]);

  // The name is a one-line textarea so long names wrap. Keep its height right as the text
  // arrives (imports fill it in after mount) and as the screen width changes.
  const nameRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => { autoSize(nameRef.current); });
  useEffect(() => {
    const onResize = () => autoSize(nameRef.current);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  /* ---------- list editing ---------- */

  const setBlocks = (listType: ListType, fn: (prev: (IngredientBlock | InstructionBlock)[]) => (IngredientBlock | InstructionBlock)[]) => {
    edited();
    if (listType === 'ingredients') setIngredientBlocks(prev => fn(prev) as IngredientBlock[]);
    else setInstructionBlocks(prev => fn(prev) as InstructionBlock[]);
  };

  const newItem = (listType: ListType): IngredientBlock | InstructionBlock =>
    listType === 'ingredients'
      ? { type: 'item', id: genId(), amount: '', unit: '', item: '' }
      : { type: 'item', id: genId(), text: '' };

  const insertBlocks = (listType: ListType, at: number, blocks: (IngredientBlock | InstructionBlock)[], replaceCount = 0) => {
    if (!blocks.length) return;
    if (listType === 'ingredients') {
      setIngredientText(prev => {
        const next = { ...prev };
        blocks.forEach(b => { if (b.type === 'item') next[b.id] = formatIngredient(b as ItemIngredient); });
        return next;
      });
    }
    pendingFocus.current = blocks[blocks.length - 1].id;
    setBlocks(listType, prev => {
      const arr = [...prev];
      arr.splice(at, replaceCount, ...blocks);
      return arr;
    });
  };

  const addAt = (listType: ListType, kind: 'item' | 'section', at?: number) => {
    const list = listType === 'ingredients' ? ingredientBlocks : instructionBlocks;
    const block = kind === 'section' ? { type: 'section' as const, id: genId(), label: '' } : newItem(listType);
    insertBlocks(listType, at ?? list.length, [block]);
  };

  const removeAt = (listType: ListType, idx: number, focusNeighbour = false) => {
    const list = listType === 'ingredients' ? ingredientBlocks : instructionBlocks;
    const block = list[idx];
    const itemCount = list.filter(b => b.type === 'item').length;
    if (block.type === 'item' && itemCount <= 1) return;
    if (focusNeighbour) {
      const neighbour = list[idx - 1] ?? list[idx + 1];
      if (neighbour) pendingFocus.current = neighbour.id;
    }
    setBlocks(listType, prev => prev.filter((_, i) => i !== idx));
  };

  /** Says where a row went, for screen readers. */
  const [moved, setMoved] = useState('');

  const moveBlock = (listType: ListType, fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx + 1 === toIdx) return;
    const list = listType === 'ingredients' ? ingredientBlocks : instructionBlocks;
    setMoved(`Moved to ${(fromIdx < toIdx ? toIdx - 1 : toIdx) + 1} of ${list.length}.`);
    setBlocks(listType, prev => {
      const arr = [...prev];
      const [removed] = arr.splice(fromIdx, 1);
      arr.splice(fromIdx < toIdx ? toIdx - 1 : toIdx, 0, removed);
      return arr;
    });
  };

  const setIngredientLine = (id: string, text: string) => {
    setIngredientText(prev => ({ ...prev, [id]: text }));
    const p = parseIngredientLine(text);
    const parsed = p.item ? p : { amount: '', unit: '', item: text.trim() };
    setBlocks('ingredients', prev => prev.map(b => (b.id === id && b.type === 'item' ? { ...b, ...parsed } : b)));
  };

  const setStepText = (id: string, text: string) =>
    setBlocks('instructions', prev => prev.map(b => (b.id === id && b.type === 'item' ? { ...b, text } : b)));

  const setSectionLabel = (listType: ListType, id: string, label: string) =>
    setBlocks(listType, prev => prev.map(b => (b.id === id && b.type === 'section' ? { ...b, label } : b)));

  const handleRowKeys = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    listType: ListType,
    idx: number,
    value: string,
  ) => {
    if (e.nativeEvent.isComposing) return;
    const list = listType === 'ingredients' ? ingredientBlocks : instructionBlocks;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!value.trim() && list[idx].type === 'item') return;
      const next = list[idx + 1];
      const nextValue = next?.type === 'item'
        ? (listType === 'ingredients' ? ingredientText[next.id] ?? '' : (next as ItemStep).text)
        : null;
      if (next && nextValue !== null && !nextValue.trim()) {
        document.querySelector<HTMLElement>(`[data-focus-id="${next.id}"]`)?.focus();
        return;
      }
      insertBlocks(listType, idx + 1, [newItem(listType)]);
    } else if (e.key === 'Backspace' && value === '') {
      const itemCount = list.filter(b => b.type === 'item').length;
      if (list[idx].type === 'section' || itemCount > 1) {
        e.preventDefault();
        removeAt(listType, idx, true);
      }
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.currentTarget.tagName === 'INPUT') {
      const target = list[idx + (e.key === 'ArrowDown' ? 1 : -1)];
      if (target) {
        e.preventDefault();
        document.querySelector<HTMLElement>(`[data-focus-id="${target.id}"]`)?.focus();
      }
    }
  };

  const handleRowPaste = (
    e: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    listType: ListType,
    idx: number,
    value: string,
  ) => {
    const text = e.clipboardData.getData('text');
    if (!text.includes('\n')) return;
    const blocks = listType === 'ingredients' ? parseIngredientText(text) : parseInstructionText(text);
    if (!blocks.length) return;
    e.preventDefault();
    const replace = value.trim() === '' ? 1 : 0;
    insertBlocks(listType, replace ? idx : idx + 1, blocks, replace);
    toast.success(`Added ${blocks.filter(b => b.type === 'item').length} ${listType === 'ingredients' ? 'ingredients' : 'steps'}`, { id: 'paste-split' });
  };

  /* ---------- drag to reorder ---------- */

  const onDragStart = (e: React.PointerEvent<HTMLButtonElement>, listType: ListType, idx: number) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const container = e.currentTarget.closest('[data-block-list]') as HTMLElement | null;
    if (!container) return;
    const rowEls = Array.from(container.querySelectorAll('[data-block-row]')) as HTMLElement[];
    dragInfo.current = { listType, sourceIdx: idx, rowEls, targetIdx: idx };
    setDragging({ listType, sourceIdx: idx, targetIdx: idx });
  };

  const onDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const info = dragInfo.current;
    if (!info) return;
    let targetIdx = info.rowEls.length;
    for (let i = 0; i < info.rowEls.length; i++) {
      const rect = info.rowEls[i].getBoundingClientRect();
      if (e.clientY < rect.top + rect.height / 2) { targetIdx = i; break; }
    }
    if (targetIdx !== info.targetIdx) {
      info.targetIdx = targetIdx;
      setDragging(prev => (prev ? { ...prev, targetIdx } : null));
    }
  };

  const onDragEnd = () => {
    const info = dragInfo.current;
    if (!info) return;
    dragInfo.current = null;
    setDragging(null);
    moveBlock(info.listType, info.sourceIdx, info.targetIdx);
  };

  const onHandleKey = (e: React.KeyboardEvent<HTMLButtonElement>, listType: ListType, idx: number) => {
    const list = listType === 'ingredients' ? ingredientBlocks : instructionBlocks;
    const to = e.key === 'ArrowUp' && idx > 0 ? idx - 1 : e.key === 'ArrowDown' && idx < list.length - 1 ? idx + 2 : null;
    if (to === null) return;
    e.preventDefault();
    moveBlock(listType, idx, to);
    // Moving the row can drop focus. Put it back on the handle, so the arrows keep working.
    const button = e.currentTarget;
    requestAnimationFrame(() => button.focus());
  };

  /* ---------- photo ---------- */

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) { toast.error('That file isn’t an image.'); return; }
    if (file.size > 15 * 1024 * 1024) { toast.error('That photo is over 15 MB. Try a smaller one.'); return; }
    try {
      setIsUploading(true);
      const token = user ? await user.getIdToken() : '';
      if (imageUrl && imageUrl.includes('cloudinary.com') && imageUrl !== initialData?.imageUrl) {
        try { await deleteImage(imageUrl, token); } catch {}
      }
      const url = await uploadImage(file, token);
      setImageUrl(url);
      setImageBroken(false);
      edited();
    } catch (err) {
      toast.error(err instanceof PhotoUploadError ? err.message : 'Couldn’t upload that photo. Try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) uploadFile(file);
  };

  const applyPhotoLink = async () => {
    const url = imageLinkDraft.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) { toast.error('That doesn’t look like a link.'); return; }
    if (!user || isUploading) return;
    try {
      setIsUploading(true);
      setImageUrl(await copyPhotoFromWeb(url, await user.getIdToken()));
      setImageBroken(false);
      setShowImageLink(false);
      setImageLinkDraft('');
      edited();
    } catch (err) {
      toast.error(err instanceof PhotoUploadError ? err.message : 'Couldn’t add that photo. Try again.');
    } finally {
      setIsUploading(false);
    }
  };

  /* ---------- categories ---------- */

  const toggleCategory = (category: string) => {
    edited();
    setSelectedCategories(prev => (prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]));
  };

  const handleAddNewCategory = async () => {
    const name = newCategory.trim();
    if (!user) { toast.error('Please sign in to add custom categories'); return; }
    if (!name) return;
    if (userCategories.some(c => c.toLowerCase() === name.toLowerCase())) {
      const existing = userCategories.find(c => c.toLowerCase() === name.toLowerCase())!;
      if (!selectedCategories.includes(existing)) toggleCategory(existing);
      setNewCategory('');
      setShowNewCategory(false);
      return;
    }
    try {
      const userRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userRef);
      if (userDoc.exists()) {
        const custom: string[] = userDoc.data().customCategories || [];
        await updateDoc(userRef, { customCategories: [...custom, name] });
      }
      setUserCategories(prev => [...prev, name]);
      setSelectedCategories(prev => [...prev, name]);
      setNewCategory('');
      setShowNewCategory(false);
      edited();
    } catch {
      toast.error('Failed to add category');
    }
  };

  /* ---------- saving ---------- */

  const ingredientItems = ingredientBlocks.filter((b): b is ItemIngredient => b.type === 'item');
  const stepItems = instructionBlocks.filter((b): b is ItemStep => b.type === 'item');
  const ingredientsMissing = !ingredientItems.some(b => formatIngredient(b));
  const stepsMissing = !stepItems.some(b => b.text.trim());
  const showIngredientsError = submitAttempted && ingredientsMissing;
  const showStepsError = submitAttempted && stepsMissing;

  const focusFirstProblem = (nameMissing: boolean) => {
    const target = nameMissing ? 'name' : ingredientsMissing ? 'ingredients-section' : stepsMissing ? 'method-section' : null;
    if (!target) return;
    const el = document.getElementById(target);
    el?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
    const field = target === 'name' ? el : el?.querySelector<HTMLElement>('li input:not([data-section]), li textarea');
    field?.focus({ preventScroll: true });
  };

  const handleFormSubmit: SubmitHandler<Recipe> = async (data) => {
    setSubmitAttempted(true);
    if (!user) { toast.error('You must be logged in to save recipes'); return; }
    if (ingredientsMissing || stepsMissing) { focusFirstProblem(false); return; }

    const recipeData: Recipe = {
      ...data,
      ingredients: ingredientBlocks.filter(b => (b.type === 'section' ? b.label.trim() : formatIngredient(b))),
      instructions: instructionBlocks.filter(b => (b.type === 'section' ? b.label.trim() : b.text.trim())),
      categories: selectedCategories,
      imageUrl: imageUrl || null,
      userId: user.uid,
      visibility,
    };

    try {
      if (onSubmit) {
        savedRef.current = true;
        await onSubmit(recipeData);
        return;
      }
      if (initialData?.id) {
        await updateDoc(doc(db, 'recipes', initialData.id), { ...recipeData, updatedAt: serverTimestamp() });
        savedRef.current = true;
        toast.success('Recipe updated');
        router.push(`/recipes/${initialData.id}`);
        return;
      }
      const token = await user.getIdToken();
      const res = await fetch('/api/recipes/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(recipeData),
      });
      if (res.status === 403) { setShowUpgradeModal(true); return; }
      if (!res.ok) throw new Error('Failed to save recipe');
      const { id: newId, photoNote } = await res.json();
      savedRef.current = true;
      toast.success(photoNote ? 'Saved, but without the photo' : 'Saved to your cookbook');
      if (photoNote) toast.error(photoNote);
      router.push(`/recipes/${newId}`);
    } catch {
      savedRef.current = false;
      toast.error('Couldn’t save the recipe. Try again.');
    }
  };

  /* ---------- rendering ---------- */

  const dropLine = (key: string) => (
    <li key={key} aria-hidden="true" className="relative h-0 list-none">
      <span className="absolute inset-x-0 -top-px h-[3px] rounded-full bg-garden" />
    </li>
  );

  const renderList = (listType: ListType) => {
    const blocks: (IngredientBlock | InstructionBlock)[] = listType === 'ingredients' ? ingredientBlocks : instructionBlocks;
    const itemCount = blocks.filter(b => b.type === 'item').length;
    const isTarget = (i: number) =>
      dragging?.listType === listType && dragging.targetIdx === i && i !== dragging.sourceIdx && i !== dragging.sourceIdx + 1;
    let step = 0;
    let ingredient = 0;
    const rows: React.ReactNode[] = [];

    blocks.forEach((block, idx) => {
      if (isTarget(idx)) rows.push(dropLine(`drop-${idx}`));
      const isSource = dragging?.listType === listType && dragging.sourceIdx === idx;
      if (block.type === 'item') { if (listType === 'ingredients') ingredient += 1; else step += 1; }
      const rowName = block.type === 'section' ? `section${block.label.trim() ? ` ${block.label.trim()}` : ''}` : listType === 'ingredients' ? `ingredient ${ingredient}` : `step ${step}`;
      const handle = (
        <button
          type="button"
          aria-label={`Move ${rowName}. Drag, or use the up and down arrow keys.`}
          className={`shrink-0 w-7 h-9 flex items-center justify-center text-moss/60 hover:text-spruce cursor-grab active:cursor-grabbing touch-none rounded-md transition-opacity ${showOnRowHover}`}
          onPointerDown={e => onDragStart(e, listType, idx)}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          onKeyDown={e => onHandleKey(e, listType, idx)}
        >
          <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
            <circle cx="2.5" cy="2.5" r="1.5" /><circle cx="7.5" cy="2.5" r="1.5" />
            <circle cx="2.5" cy="8" r="1.5" /><circle cx="7.5" cy="8" r="1.5" />
            <circle cx="2.5" cy="13.5" r="1.5" /><circle cx="7.5" cy="13.5" r="1.5" />
          </svg>
        </button>
      );
      const remove = (label: string) => (
        <button
          type="button"
          aria-label={label}
          onClick={() => removeAt(listType, idx)}
          className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-moss hover:text-garden hover:bg-pistachio/50 transition-all ${showOnRowHover}`}
        >
          <FiX className="w-4 h-4" />
        </button>
      );

      if (block.type === 'section') {
        rows.push(
          <li key={block.id} data-block-row className={`group/row flex items-center gap-1 pt-6 pb-1 border-b-2 border-field ${isSource ? 'opacity-40' : ''}`}>
            {handle}
            <input
              data-focus-id={block.id}
              data-section
              aria-label="Section name"
              value={block.label}
              onChange={e => setSectionLabel(listType, block.id, e.target.value)}
              onKeyDown={e => handleRowKeys(e, listType, idx, block.label)}
              placeholder={listType === 'ingredients' ? 'Section name, like For the sauce' : 'Section name, like Assemble'}
              className={`${rowInputClass} py-2 font-display text-xl font-semibold tracking-[-0.01em]`}
            />
            {remove(`Remove ${rowName}`)}
          </li>
        );
        return;
      }

      if (listType === 'ingredients') {
        const value = ingredientText[block.id] ?? formatIngredient(block as ItemIngredient);
        rows.push(
          <li key={block.id} data-block-row className={`group/row flex items-center gap-1 border-b border-field ${isSource ? 'opacity-40' : ''}`}>
            {handle}
            <input
              data-focus-id={block.id}
              aria-label={`Ingredient ${ingredient}`}
              aria-invalid={showIngredientsError || undefined}
              aria-describedby={showIngredientsError ? 'ingredients-error' : undefined}
              value={value}
              onChange={e => setIngredientLine(block.id, e.target.value)}
              onKeyDown={e => handleRowKeys(e, 'ingredients', idx, value)}
              onPaste={e => handleRowPaste(e, 'ingredients', idx, value)}
              placeholder={idx === 0 && itemCount === 1 ? '2 cups flour' : 'Add an ingredient'}
              className={`${rowInputClass} py-3`}
            />
            {itemCount > 1 && remove(`Remove ${rowName}`)}
          </li>
        );
        return;
      }

      const text = (block as ItemStep).text;
      rows.push(
        <li key={block.id} data-block-row className={`group/row flex items-start gap-1 border-b border-field ${isSource ? 'opacity-40' : ''}`}>
          <span className="mt-1.5">{handle}</span>
          <span className="shrink-0 w-7 pt-2.5 text-right font-display text-xl font-semibold text-garden tabular-nums select-none" aria-hidden="true">
            {step}
          </span>
          <textarea
            data-focus-id={block.id}
            data-autosize
            aria-label={`Step ${step}`}
            aria-invalid={showStepsError || undefined}
            aria-describedby={showStepsError ? 'steps-error' : undefined}
            rows={1}
            value={text}
            onChange={e => { setStepText(block.id, e.target.value); autoSize(e.target); }}
            onKeyDown={e => handleRowKeys(e, 'instructions', idx, text)}
            onPaste={e => handleRowPaste(e, 'instructions', idx, text)}
            placeholder={itemCount === 1 ? 'Preheat the oven to 350°F.' : 'Describe this step'}
            className={`${rowInputClass} py-3 leading-relaxed resize-none overflow-hidden`}
          />
          {itemCount > 1 && <span className="mt-2">{remove(`Remove ${rowName}`)}</span>}
        </li>
      );
    });

    if (isTarget(blocks.length)) rows.push(dropLine('drop-last'));

    return <ul data-block-list className="border-t-2 border-spruce">{rows}</ul>;
  };

  const listFooter = (listType: ListType) => (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <button type="button" onClick={() => addAt(listType, 'item')} className="inline-flex items-center gap-1.5 font-bold text-spruce hover:text-spruce transition-colors">
        <FiPlus className="w-4 h-4" aria-hidden="true" />
        {listType === 'ingredients' ? 'Add ingredient' : 'Add step'}
      </button>
      <button type="button" onClick={() => addAt(listType, 'section')} className="inline-flex items-center gap-1.5 font-bold text-moss hover:text-spruce transition-colors">
        <FiPlus className="w-4 h-4" aria-hidden="true" />
        Add a section
      </button>
    </div>
  );

  const sectionTitle = 'font-display font-semibold text-spruce text-[1.75rem] leading-none tracking-[-0.02em]';
  const asideTitle = 'font-display font-semibold text-spruce text-xl tracking-[-0.01em] mb-3';
  const label = isSubmitting ? 'Saving...' : submitButtonText || (isEditMode ? 'Save changes' : 'Save recipe');
  const nameError = !!errors.name;
  const nameField = register('name', { required: true, validate: v => !!v.trim() });

  return (
    <>
      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} reason="recipe_limit" />

      <form
        onSubmit={handleSubmit(handleFormSubmit, () => { setSubmitAttempted(true); focusFirstProblem(true); })}
        className="w-full"
        noValidate
      >
        <p className="sr-only" aria-live="polite">{moved}</p>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-14 gap-y-12">

          {/* Main column */}
          <div className="lg:col-span-8 min-w-0 space-y-12">

            <div>
              <label htmlFor="name" className="sr-only">Recipe name</label>
              <textarea
                id="name"
                rows={1}
                autoComplete="off"
                placeholder="Name this recipe"
                aria-invalid={nameError}
                aria-describedby={nameError ? 'name-error' : undefined}
                className={`block w-full bg-transparent border-0 border-b-2 pb-3 font-display font-semibold text-spruce text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.05] tracking-[-0.03em] placeholder:text-spruce/60 focus:outline-none transition-colors resize-none overflow-hidden ${
                  nameError ? 'border-paprika' : 'border-field focus:border-garden'
                }`}
                {...nameField}
                ref={el => { nameField.ref(el); nameRef.current = el; }}
                onChange={e => {
                  // It's still one line of text: no line breaks, even pasted ones.
                  if (/[\r\n]/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*[\r\n]+\s*/g, ' ');
                  nameField.onChange(e);
                  autoSize(e.target);
                }}
                onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
              />
              {nameError && <p id="name-error" role="alert" className="mt-2 text-sm font-bold text-paprika-deep">Give it a name.</p>}

              <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-5 max-w-xl">
                <div>
                  <label htmlFor="prepTime" className="block text-sm font-bold text-spruce mb-1.5">Prep</label>
                  <input id="prepTime" type="text" placeholder="15 min" className={fieldClass} {...register('prepTime')} />
                </div>
                <div>
                  <label htmlFor="cookTime" className="block text-sm font-bold text-spruce mb-1.5">Cook</label>
                  <input id="cookTime" type="text" placeholder="30 min" className={fieldClass} {...register('cookTime')} />
                </div>
                <div>
                  <label htmlFor="servings" className="block text-sm font-bold text-spruce mb-1.5">Serves</label>
                  <input id="servings" type="text" inputMode="text" placeholder="4" className={fieldClass} {...register('servings')} />
                </div>
              </div>
            </div>

            <section id="ingredients-section" aria-labelledby="ingredients-h" className="scroll-mt-28">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 mb-4">
                <h2 id="ingredients-h" className={sectionTitle}>Ingredients</h2>
                <p className="text-sm text-moss">Type them how you&apos;d write them. Paste a list to add them all.</p>
              </div>
              {renderList('ingredients')}
              {showIngredientsError && <p id="ingredients-error" role="alert" className="mt-3 text-sm font-bold text-paprika-deep">Add at least one ingredient.</p>}
              {listFooter('ingredients')}
            </section>

            <section id="method-section" aria-labelledby="method-h" className="scroll-mt-28">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 mb-4">
                <h2 id="method-h" className={sectionTitle}>Method</h2>
                <p className="text-sm text-moss">Enter starts the next step. Shift + Enter for a new line.</p>
              </div>
              {renderList('instructions')}
              {showStepsError && <p id="steps-error" role="alert" className="mt-3 text-sm font-bold text-paprika-deep">Add at least one step.</p>}
              {listFooter('instructions')}
            </section>
          </div>

          {/* Side column */}
          <aside className="lg:col-span-4 min-w-0 space-y-10 lg:sticky lg:top-8 lg:self-start">

            <section aria-labelledby="photo-h">
              <h2 id="photo-h" className={asideTitle}>Photo</h2>
              <input accept="image/*" className="hidden" type="file" ref={fileInputRef} onChange={handleFileChange} />
              <input accept="image/*" capture="environment" className="hidden" type="file" ref={cameraInputRef} onChange={handleFileChange} />
              <div
                onDragOver={e => { e.preventDefault(); setPhotoDragOver(true); }}
                onDragLeave={() => setPhotoDragOver(false)}
                onDrop={e => { e.preventDefault(); setPhotoDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) uploadFile(f); }}
                className="relative"
              >
                {imageUrl && !imageBroken ? (
                  <div className={`relative aspect-[4/3] rounded-2xl overflow-hidden bg-pistachio-soft border transition-colors ${photoDragOver ? 'border-garden' : 'border-spruce/10'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageUrl} alt="Recipe photo" className="w-full h-full object-cover" onError={() => setImageBroken(true)} />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className={`w-full aspect-[4/3] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 px-6 text-center transition-colors ${
                      photoDragOver ? 'border-garden bg-pistachio/30' : 'border-spruce/20 bg-white/60 hover:border-spruce/40 hover:bg-white'
                    }`}
                  >
                    <span className="w-12 h-12 rounded-full bg-pistachio/70 text-garden flex items-center justify-center mb-1">
                      <FiImage className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-bold text-spruce">{imageBroken ? 'That image didn’t load' : 'Add a photo'}</span>
                    <span className="text-sm text-moss">
                      {imageBroken ? 'Try another one.' : (
                        <>
                          <span className="pointer-coarse:hidden">Drop one here, or click to choose.</span>
                          <span className="hidden pointer-coarse:inline">Tap to choose one you have.</span>
                        </>
                      )}
                    </span>
                  </button>
                )}
                {isUploading && (
                  <div className="absolute inset-0 rounded-2xl bg-mint/80 flex items-center justify-center gap-2 text-sm font-bold text-spruce">
                    <span className="inline-block w-4 h-4 border-2 border-spruce border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                    Uploading...
                  </div>
                )}
              </div>
              {/* Phones and tablets only. Their photo pickers often leave the camera out. */}
              {!(imageUrl && !imageBroken) && (
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={isUploading}
                  className="hidden pointer-coarse:flex mt-3 w-full items-center justify-center gap-2 rounded-full border-2 border-spruce/20 text-spruce px-6 py-3 font-bold disabled:opacity-60"
                >
                  <FiCamera className="w-4 h-4" aria-hidden="true" />
                  Take a photo
                </button>
              )}
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {imageUrl && !imageBroken && (
                  <>
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="font-bold text-spruce hover:text-spruce transition-colors">Replace</button>
                    <button type="button" onClick={() => cameraInputRef.current?.click()} disabled={isUploading} className="hidden pointer-coarse:inline font-bold text-spruce disabled:opacity-60">Take a new one</button>
                    <button type="button" onClick={() => { setImageUrl(''); setImageBroken(false); edited(); }} className="font-bold text-moss hover:text-garden transition-colors">Remove</button>
                  </>
                )}
                {!showImageLink && (
                  <button type="button" onClick={() => setShowImageLink(true)} className="font-bold text-moss hover:text-spruce transition-colors">Use an image link</button>
                )}
              </div>
              {showImageLink && (
                <div className="mt-3 flex gap-2">
                  <label htmlFor="imageLink" className="sr-only">Image link</label>
                  <input
                    id="imageLink"
                    type="url"
                    autoFocus
                    value={imageLinkDraft}
                    onChange={e => setImageLinkDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyPhotoLink(); } if (e.key === 'Escape') setShowImageLink(false); }}
                    placeholder="https://..."
                    className={`${fieldClass} flex-1 min-w-0`}
                  />
                  <button type="button" onClick={applyPhotoLink} disabled={isUploading} className="shrink-0 rounded-xl border-2 border-spruce/15 px-4 font-bold text-spruce hover:border-spruce/40 transition-colors disabled:opacity-60">Use</button>
                </div>
              )}
            </section>

            <section aria-labelledby="categories-h">
              <h2 id="categories-h" className={asideTitle}>Categories</h2>
              {isLoadingCategories ? (
                <div className="flex flex-wrap gap-2" aria-hidden="true">
                  {[64, 52, 60, 56, 70].map((w, i) => <span key={i} className="h-9 rounded-full bg-spruce/10 animate-pulse" style={{ width: w }} />)}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {userCategories.map(category => {
                    const on = selectedCategories.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => toggleCategory(category)}
                        aria-pressed={on}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold border transition-colors ${
                          on ? 'bg-garden text-white border-spruce' : 'bg-white text-spruce border-spruce/15 hover:border-spruce/40'
                        }`}
                      >
                        {on && <FiCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                        {category}
                      </button>
                    );
                  })}
                  {showNewCategory ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-garden pl-3.5 pr-1 py-0.5 focus-within:ring-2 focus-within:ring-garden/40">
                      <label htmlFor="newCategory" className="sr-only">New category</label>
                      <input
                        id="newCategory"
                        autoFocus
                        value={newCategory}
                        onChange={e => setNewCategory(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') { e.preventDefault(); handleAddNewCategory(); }
                          if (e.key === 'Escape') { setShowNewCategory(false); setNewCategory(''); }
                        }}
                        onBlur={() => { if (!newCategory.trim()) setShowNewCategory(false); }}
                        placeholder="New category"
                        className="w-32 bg-transparent text-sm font-bold text-spruce placeholder:text-moss/75 focus:outline-none"
                      />
                      <button type="button" onClick={handleAddNewCategory} aria-label="Add category" className="w-7 h-7 rounded-full flex items-center justify-center bg-garden text-white">
                        <FiPlus className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowNewCategory(true)}
                      className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-bold text-moss border border-dashed border-spruce/25 hover:text-spruce hover:border-spruce/50 transition-colors"
                    >
                      <FiPlus className="w-3.5 h-3.5" aria-hidden="true" /> New
                    </button>
                  )}
                </div>
              )}
            </section>

            <fieldset>
              <legend className={asideTitle}>Who can see it</legend>
              <div className="border-t border-spruce/15">
                {([
                  { id: 'friends', title: 'Friends', note: 'Your friends can see it on your profile.' },
                  { id: 'private', title: 'Just me', note: 'Only you can see it.' },
                ]).map(opt => (
                  <label key={opt.id} className="flex items-start gap-3 py-3 border-b border-spruce/15 cursor-pointer">
                    <input
                      type="radio"
                      name="visibility"
                      value={opt.id}
                      checked={visibility === opt.id}
                      onChange={() => { setVisibility(opt.id); edited(); }}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-garden ${
                        visibility === opt.id ? 'border-spruce' : 'border-field'
                      }`}
                    >
                      {visibility === opt.id && <span className="w-2.5 h-2.5 rounded-full bg-garden" />}
                    </span>
                    <span>
                      <span className="block font-bold text-spruce leading-tight">{opt.title}</span>
                      <span className="block text-sm text-moss">{opt.note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="sourceUrl" className={`block ${asideTitle}`}>Where it&apos;s from</label>
              <input
                id="sourceUrl"
                type="text"
                inputMode="url"
                placeholder="Link to the original, if there is one"
                className={fieldClass}
                {...register('sourceUrl')}
              />
            </div>
          </aside>
        </div>

        {/* Save bar. The status sits above the buttons so it never gets squeezed beside them. */}
        <div className="sticky bottom-[calc(var(--app-bottom,0px)+1rem)] z-30 mt-16 flex flex-col items-end gap-2 pointer-events-none">
          <AnimatePresence>
            {(submitAttempted && (nameError || ingredientsMissing || stepsMissing)) || dirty ? (
              <motion.p
                key={submitAttempted && (nameError || ingredientsMissing || stepsMissing) ? 'missing' : 'dirty'}
                role="status"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.2 }}
                className="inline-flex items-center gap-2 rounded-full bg-white/95 backdrop-blur border border-spruce/10 px-3.5 py-1.5 text-sm whitespace-nowrap shadow-[0_10px_24px_-14px_rgba(var(--shadow-rgb),0.4)]"
              >
                {submitAttempted && (nameError || ingredientsMissing || stepsMissing) ? (
                  <><span className="w-2 h-2 rounded-full bg-paprika" aria-hidden="true" /><span className="font-bold text-paprika-deep">A few things are missing.</span></>
                ) : (
                  <><span className="w-2 h-2 rounded-full bg-garden" aria-hidden="true" /><span className="text-moss">Not saved yet</span></>
                )}
              </motion.p>
            ) : null}
          </AnimatePresence>
          <div className="pointer-events-auto w-full sm:w-auto flex items-center justify-end gap-x-4 rounded-full bg-white/95 backdrop-blur border border-spruce/10 shadow-[0_18px_40px_-18px_rgba(var(--shadow-rgb),0.45)] p-2">
            {onCancel && (
              <button type="button" onClick={onCancel} className="pl-5 pr-2 font-bold text-moss hover:text-spruce transition-colors">
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-6 py-3 font-bold whitespace-nowrap transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
            >
              {isSubmitting && <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />}
              {label}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
