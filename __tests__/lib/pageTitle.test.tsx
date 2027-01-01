import fs from 'fs';
import path from 'path';
import { act, render } from '@testing-library/react';
import { usePageTitle, useTitleCount, withCount } from '@/app/lib/pageTitle';

const Named = ({ name }: { name?: string }) => { usePageTitle(name); return null; };
const Counted = ({ count }: { count: number }) => { useTitleCount(count); return null; };
/** MutationObserver reports back in a microtask. */
const settle = () => act(async () => { await Promise.resolve(); });

beforeEach(() => { document.head.innerHTML = '<title>Recipe | Syft</title>'; });

describe('browser titles', () => {
  it('puts one count in front, and takes it away again', () => {
    expect(withCount('My recipes | Syft', 2)).toBe('(2) My recipes | Syft');
    expect(withCount('(2) My recipes | Syft', 3)).toBe('(3) My recipes | Syft');
    expect(withCount('(3) My recipes | Syft', 0)).toBe('My recipes | Syft');
  });

  it("leaves each page's own title alone when nothing is new", async () => {
    render(<Counted count={0} />);
    await settle();
    expect(document.title).toBe('Recipe | Syft');
  });

  it('keeps the count when the page changes its title', async () => {
    render(<Counted count={2} />);
    expect(document.title).toBe('(2) Recipe | Syft');
    document.title = 'Billing | Syft';
    await settle();
    expect(document.title).toBe('(2) Billing | Syft');
  });

  it('names the page after what loaded, then puts the title back', () => {
    const view = render(<Named />);
    expect(document.title).toBe('Recipe | Syft');
    view.rerender(<Named name="Banana Bread" />);
    expect(document.title).toBe('Banana Bread | Syft');
    view.unmount();
    expect(document.title).toBe('Recipe | Syft');
  });

  it("doesn't undo the next page's title", () => {
    const view = render(<Named name="Banana Bread" />);
    document.title = 'Billing | Syft';
    view.unmount();
    expect(document.title).toBe('Billing | Syft');
  });

  // Without one, a page is announced as "Syft - Save and share recipes" like the home page.
  it('every page has its own title', () => {
    const app = path.join(process.cwd(), 'app');
    const inherits = ['(admin)/admin/test-subscription', '(main)/add-recipe/clip', '(main)/profile/[id]/recipes'];
    const dirs = (fs.readdirSync(app, { recursive: true }) as string[])
      .filter(f => path.basename(f) === 'page.tsx')
      .map(f => path.dirname(f).split(path.sep).join('/'));
    const untitled = dirs.filter(d => !['page.tsx', 'layout.tsx'].some(f => {
      const file = path.join(app, d, f);
      return fs.existsSync(file) && /metadata: Metadata = \{\s*title|pageMetadata\(\{\s*title|generateMetadata/.test(fs.readFileSync(file, 'utf8'));
    }));
    expect(untitled.sort()).toEqual(inherits);
  });
});
