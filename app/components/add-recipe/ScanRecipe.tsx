'use client';

import { useEffect, useRef, useState } from 'react';
import { SCANS_PER_DAY } from '@/app/lib/limits';
import { FiCamera, FiImage } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import RecipeForm, { Recipe } from '@/app/components/RecipeForm';
import { genId } from '@/app/lib/recipeText';
import { BackLink, PanelIntro, ProblemNotice, MethodId } from './shared';

type Phase = 'idle' | 'reading' | 'done';

/** Shrinks big phone photos before upload. Falls back to the original file. */
async function prepareImage(file: File): Promise<File> {
  try {
    const img = document.createElement('img');
    const src = URL.createObjectURL(file);
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('load'));
      img.src = src;
    });
    const MAX = 2048;
    let { width, height } = img;
    if (width > height && width > MAX) { height = (height * MAX) / width; width = MAX; }
    else if (height > MAX) { width = (width * MAX) / height; height = MAX; }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(src);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.92)
    );
    return new File([blob], 'recipe.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export default function ScanRecipe({
  onSwitchMethod,
  onDirtyChange,
}: {
  onSwitchMethod: (id: MethodId) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { user } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { if (phase !== 'done') onDirtyChange?.(phase === 'reading'); }, [phase, onDirtyChange]);

  const read = async (file: File) => {
    setError(null);
    if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
      setError('That file isn’t an image. Try a JPG, PNG or HEIC photo.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('That photo is over 20 MB. Try a smaller one.');
      return;
    }
    if (!user) return;
    setPreview(prev => { if (prev) URL.revokeObjectURL(prev); return URL.createObjectURL(file); });
    setPhase('reading');
    try {
      const body = new FormData();
      body.append('file', await prepareImage(file));
      const token = await user.getIdToken();
      const res = await fetch('/api/vision-to-recipe', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
      const data = await res.json();
      if (!res.ok || !data.recipe) throw new Error(data.error || 'We couldn’t read a recipe in that photo.');
      const r = data.recipe;
      setRecipe({
        name: r.name || '',
        servings: r.servings || '',
        prepTime: r.prepTime || '',
        cookTime: r.cookTime || '',
        ingredients: (r.ingredients || []).map((i: { amount?: string; unit?: string; item?: string }) => ({
          type: 'item' as const, id: genId(), amount: i.amount || '', unit: i.unit || '', item: i.item || '',
        })),
        instructions: (r.instructions || []).filter(Boolean),
      });
      setPhase('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong reading that photo.');
      setPhase('idle');
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) read(f);
  };

  if (phase === 'done' && recipe) {
    return (
      <div>
        <BackLink onClick={() => { setRecipe(null); setPhase('idle'); onDirtyChange?.(false); }}>Use a different picture</BackLink>
        <p className="mb-8 text-moss">Here&apos;s what we read. Give it a quick check before you save.</p>
        <RecipeForm initialData={recipe} onDirtyChange={onDirtyChange} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <PanelIntro title="Use a picture.">
        A recipe card, a cookbook page or a screenshot. We&apos;ll read it and fill everything in.
      </PanelIntro>

      {error && (
        <ProblemNotice title="We couldn’t read that one" onSwitchMethod={onSwitchMethod} suggest={['paste', 'manual']}>
          {error}
        </ProblemNotice>
      )}

      <input ref={fileRef} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={onPick} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} />

      {phase === 'reading' ? (
        <div className="relative overflow-hidden rounded-3xl border border-spruce/10 bg-white p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6" role="status" aria-live="polite">
          {preview && (
            <div className="relative w-40 h-48 shrink-0 rounded-xl overflow-hidden bg-pistachio-soft -rotate-2 shadow-[0_18px_40px_-20px_rgba(var(--shadow-rgb),0.5)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="" className="w-full h-full object-cover" />
              <span className="absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-garden/35 to-transparent top-0 motion-safe:animate-[scanline_1.8s_ease-in-out_infinite]" aria-hidden="true" />
            </div>
          )}
          <div className="text-center sm:text-left">
            <p className="font-display text-2xl font-semibold text-spruce tracking-[-0.02em]">Reading your recipe...</p>
            <p className="mt-2 text-moss">This takes a few seconds. Keep this page open.</p>
          </div>
        </div>
      ) : (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) read(f); }}
          className={`rounded-3xl border-2 border-dashed px-6 py-12 sm:py-16 flex flex-col items-center text-center transition-colors ${
            dragOver ? 'border-garden bg-pistachio/30' : 'border-spruce/20 bg-white/60'
          }`}
        >
          <span className="w-14 h-14 rounded-full bg-pistachio/70 text-garden flex items-center justify-center mb-4">
            <FiImage className="w-6 h-6" aria-hidden="true" />
          </span>
          <p className="font-display text-2xl font-semibold text-spruce tracking-[-0.02em]">Drop a picture here</p>
          <p className="mt-1 text-moss">or pick one from your device</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full bg-garden text-white px-6 py-3 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-transform hover:-translate-y-0.5"
            >
              <FiImage className="w-4 h-4" aria-hidden="true" />
              Choose a picture
            </button>
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="hidden pointer-coarse:inline-flex items-center gap-2 rounded-full border-2 border-spruce/20 text-spruce px-6 py-3 font-bold"
            >
              <FiCamera className="w-4 h-4" aria-hidden="true" />
              Take a picture
            </button>
          </div>
          <p className="mt-6 text-sm text-moss">Works best with the whole recipe in frame and good light.</p>
          <p className="mt-1.5 text-xs text-moss">Up to {SCANS_PER_DAY} pictures a day.</p>
        </div>
      )}
    </div>
  );
}
