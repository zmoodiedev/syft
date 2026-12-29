import { isHidden } from '@/lib/hidden-checks';

const unpaid = (items: string[], status = 'warn') => ({ id: 'unpaid-pro', status, items });

describe('isHidden', () => {
  it('shows checks nobody has hidden', () => {
    expect(isHidden(unpaid(['a']), {})).toBe(false);
  });
  it('hides a warning that has found nothing new', () => {
    expect(isHidden(unpaid(['a']), { 'unpaid-pro': { items: ['a', 'b'] } })).toBe(true);
    expect(isHidden({ id: 'unverified', status: 'warn' }, { unverified: { items: [] } })).toBe(true);
  });
  it('brings it back when it finds something new', () => {
    expect(isHidden(unpaid(['a', 'c']), { 'unpaid-pro': { items: ['a'] } })).toBe(false);
  });
  it('never hides a failure', () => {
    expect(isHidden(unpaid(['a'], 'fail'), { 'unpaid-pro': { items: ['a'] } })).toBe(false);
  });
});
