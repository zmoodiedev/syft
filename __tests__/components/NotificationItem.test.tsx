import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Notification } from '@/app/models/User';

const mockAccept = jest.fn();
const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('@/app/lib/notification', () => ({ markNotificationAsRead: jest.fn().mockResolvedValue(true), deleteNotification: jest.fn().mockResolvedValue(true) }));
jest.mock('@/app/lib/recipe', () => ({ RecipeLimitError: class extends Error {} }));
jest.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'me' } }) }));
jest.mock('@/app/context/FriendsContext', () => ({ useFriends: () => ({ acceptSharedRecipe: mockAccept, sharedRecipes: [] }) }));
jest.mock('@/app/components/UpgradeModal', () => ({ __esModule: true, default: () => null }));
jest.mock('@/app/hooks/useInApp', () => ({ useInApp: () => false }));
jest.mock('react-hot-toast', () => ({ toast: { success: (m: string) => mockToast.success(m), error: (m: string) => mockToast.error(m) } }));

import NotificationItem from '@/app/components/NotificationItem';

const share: Notification = {
  id: 'n1', userId: 'me', type: 'recipe_share', fromUserId: 'u2', fromUserName: 'Marie', fromUserPhoto: null,
  relatedItemId: 'share1', relatedItemName: 'Tomato Soup', isRead: false, createdAt: new Date(),
};

describe('NotificationItem, shared recipe', () => {
  const onSaved = jest.fn();
  const onDelete = jest.fn();
  beforeEach(() => {
    jest.clearAllMocks();
    render(<ul><NotificationItem notification={share} onDelete={onDelete} onSaved={onSaved} /></ul>);
  });

  it('links to the shared recipe', () => {
    expect(screen.getByRole('link', { name: /Tomato Soup/ })).toHaveAttribute('href', '/recipes/shared/share1');
  });

  it('tells the page once the recipe is saved', async () => {
    mockAccept.mockResolvedValue(undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Save to cookbook' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith('n1'));
    expect(mockAccept).toHaveBeenCalledWith('share1');
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('keeps the notification and says so when saving fails', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockAccept.mockRejectedValue(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'Save to cookbook' }));
    await waitFor(() => expect(mockToast.error).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
