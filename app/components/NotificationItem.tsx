import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Notification } from '@/app/models/User';
import type { IconType } from 'react-icons';
import { FiArrowRight, FiBookOpen, FiClock, FiUser, FiUserCheck, FiUserPlus, FiX } from 'react-icons/fi';
import { markNotificationAsRead, deleteNotification } from '@/app/lib/notification';
import { RecipeLimitError } from '@/app/lib/recipe';
import { useFriends } from '@/app/context/FriendsContext';
import { useAuth } from '@/app/context/AuthContext';
import UpgradeModal from '@/app/components/UpgradeModal';
import { useInApp } from '@/app/hooks/useInApp';

const TYPE_ICONS: Record<Notification['type'], IconType> = {
  follow: FiUser,
  friend_request: FiUserPlus,
  friend_request_gated: FiUserPlus,
  friend_accept: FiUserCheck,
  recipe_share: FiBookOpen,
  friend_request_pending: FiClock,
};

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden';
const pillPrimary =
  `inline-flex items-center justify-center rounded-full bg-garden text-white px-5 py-2 text-sm font-bold transition-colors hover:bg-spruce disabled:opacity-60 ${focusRing}`;
const pillSecondary =
  `inline-flex items-center justify-center rounded-full border-2 border-spruce/15 text-spruce px-4 py-1.5 text-sm font-bold transition-colors hover:border-spruce/40 disabled:opacity-60 ${focusRing}`;

interface NotificationItemProps {
  notification: Notification;
  onDelete: (id: string) => void;
  /** After a shared recipe is saved, so the page can update its recipes and totals. */
  onSaved?: () => void;
}

export default function NotificationItem({ notification, onDelete, onSaved }: NotificationItemProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const inApp = useInApp();
  const { acceptFriendRequest, rejectFriendRequest, acceptSharedRecipe, rejectSharedRecipe, sharedRecipes } = useFriends();
  const { user } = useAuth();

  useEffect(() => {
    // Keep gated requests unread — they're a persistent nudge to upgrade
    if (notification && !notification.isRead && user && notification.type !== 'friend_request_gated') {
      markNotificationAsRead(notification.id)
        .catch(error => console.error('Error marking notification as read on view:', error));
    }
  }, [notification, user]);
  
  const handleDelete = async () => {
    setIsLoading(true);
    try {
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error deleting notification:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcceptFriendRequest = async () => {
    if (!notification.relatedItemId) {
      console.error('Cannot accept friend request: Missing request ID');
      return;
    }

    setIsLoading(true);
    try {
      await acceptFriendRequest(notification.relatedItemId);
      toast.success(`You and ${notification.fromUserName || 'your friend'} are now friends`);
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error accepting friend request:', error);
      toast.error('That didn’t work. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectFriendRequest = async () => {
    if (!notification.relatedItemId) {
      console.error('Cannot reject friend request: Missing request ID');
      return;
    }

    setIsLoading(true);
    try {
      await rejectFriendRequest(notification.relatedItemId);
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error rejecting friend request:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcceptRecipe = async () => {
    if (!notification.relatedItemId) {
      console.error('Cannot accept shared recipe: Missing shared recipe ID');
      return;
    }

    setIsLoading(true);
    try {
      await acceptSharedRecipe(notification.relatedItemId);
      toast.success('Saved to your cookbook');
      onSaved?.();
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error accepting shared recipe:', error);
      toast.error(error instanceof RecipeLimitError ? 'Your cookbook is full, so this one wasn’t saved.' : 'That didn’t save. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectRecipe = async () => {
    if (!notification.relatedItemId) {
      console.error('Cannot reject shared recipe: Missing shared recipe ID');
      return;
    }

    setIsLoading(true);
    try {
      await rejectSharedRecipe(notification.relatedItemId);
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error rejecting shared recipe:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Format time relative to now
  const formatRelativeTime = (date: Date) => {
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffInSeconds < 60) {
      return 'just now';
    }
    
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) {
      return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    }
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    }
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 30) {
      return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    }
    
    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) {
      return `${diffInMonths} month${diffInMonths > 1 ? 's' : ''} ago`;
    }
    
    const diffInYears = Math.floor(diffInMonths / 12);
    return `${diffInYears} year${diffInYears > 1 ? 's' : ''} ago`;
  };
  
  const name = notification.fromUserName || 'Someone';
  const isUnread = !notification.isRead;
  const TypeIcon = TYPE_ICONS[notification.type] ?? FiUser;

  const person = (
    <Link
      href={`/profile/${notification.fromUserId}`}
      className="font-bold text-spruce hover:underline decoration-garden decoration-2 underline-offset-4"
    >
      {name}
    </Link>
  );

  const renderMessage = () => {
    switch (notification.type) {
      case 'follow':
        return <>{person} started following you.</>;
      case 'friend_request':
        return <>{person} sent you a friend request.</>;
      case 'friend_accept':
        return <>{person} accepted your friend request.</>;
      case 'recipe_share':
        return <>{person} shared a recipe with you.</>;
      case 'friend_request_gated':
        return <>{person} wants to be your friend on Syft.{inApp ? ' Friends are part of Pro, which you can get on the Syft website.' : ' Upgrade to Pro to connect and share recipes together.'}</>;
      case 'friend_request_pending':
        return <>Your friend request to {person} was sent. They&apos;ll need Pro to accept. We&apos;ll let you know when they do.</>;
      default:
        return <>You have a new notification.</>;
    }
  };

  /** The recipe itself. Its photo comes from the waiting share, so older ones may only have a name. */
  const renderRecipe = () => {
    if (notification.type !== 'recipe_share' || !notification.relatedItemId) return null;
    const photo = sharedRecipes.find(r => r.id === notification.relatedItemId)?.recipeImageUrl;
    return (
      <Link
        href={`/recipes/shared/${notification.relatedItemId}`}
        className={`group mt-3 flex items-center gap-3 rounded-xl bg-pistachio-soft p-2 pr-4 transition-colors hover:bg-pistachio/50 ${focusRing}`}
      >
        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-pistachio/70 flex items-center justify-center text-garden">
          {photo && !photoFailed ? (
            <Image
              src={photo}
              alt=""
              fill
              sizes="56px"
              className="object-cover"
              onError={() => setPhotoFailed(true)}
              unoptimized={!photo.includes('res.cloudinary.com')}
            />
          ) : (
            <FiBookOpen className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1 line-clamp-2 font-display text-lg font-semibold leading-tight tracking-[-0.015em] text-spruce">
          {notification.relatedItemName || 'View recipe'}
        </span>
        <FiArrowRight className="h-4 w-4 shrink-0 text-spruce transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    );
  };

  const renderActions = () => {
    if (notification.type === 'friend_request') {
      return (
        <>
          <button type="button" onClick={handleAcceptFriendRequest} disabled={isLoading} className={pillPrimary}>Accept</button>
          <button type="button" onClick={handleRejectFriendRequest} disabled={isLoading} className={pillSecondary}>Decline</button>
        </>
      );
    }
    if (notification.type === 'recipe_share') {
      return (
        <>
          <button type="button" onClick={handleAcceptRecipe} disabled={isLoading} className={pillPrimary}>Save to cookbook</button>
          <button type="button" onClick={handleRejectRecipe} disabled={isLoading} className={pillSecondary}>Decline</button>
        </>
      );
    }
    if (notification.type === 'friend_request_gated' && !inApp) {
      return <button type="button" onClick={() => setShowUpgradeModal(true)} className={pillPrimary}>Upgrade to Pro</button>;
    }
    return null;
  };

  const actions = renderActions();

  return (
    <li
      className={`rounded-2xl border border-spruce/10 p-4 sm:p-5 ${isUnread ? 'bg-white shadow-sm' : 'bg-white/40'}`}
    >
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        reason="social_features"
      />
      <div className="flex items-start gap-3 sm:gap-4">
        <span className="relative shrink-0">
          <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-pistachio/70 font-display text-xl font-semibold text-garden">
            {notification.fromUserPhoto ? (
              <Image src={notification.fromUserPhoto} alt="" width={48} height={48} className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
            )}
          </span>
          <span
            className="absolute -bottom-1.5 -right-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-garden text-white ring-2 ring-white"
            aria-hidden="true"
          >
            <TypeIcon className="h-3 w-3" />
          </span>
        </span>

        <div className="min-w-0 flex-1">
          <p className="leading-snug text-moss">{renderMessage()}</p>
          <p className="mt-1 flex items-center gap-2 text-sm text-moss">
            {isUnread && (
              <span className="inline-flex items-center gap-1.5 font-bold text-garden">
                <span className="h-2 w-2 rounded-full bg-lemon" aria-hidden="true" />
                New
              </span>
            )}
            <time dateTime={notification.createdAt.toISOString()}>{formatRelativeTime(notification.createdAt)}</time>
          </p>
        </div>

        <button
          type="button"
          onClick={handleDelete}
          disabled={isLoading}
          className={`-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-moss transition-colors hover:bg-spruce/5 hover:text-spruce disabled:opacity-60 ${focusRing}`}
          aria-label="Delete notification"
          title="Delete notification"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>

      <div className="sm:pl-16">
        {renderRecipe()}
        {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </li>
  );
}
