import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Notification } from '@/app/models/User';
import { FiUser, FiUserPlus, FiUserCheck, FiBook, FiX, FiCheck, FiThumbsUp, FiThumbsDown, FiClock } from 'react-icons/fi';
import { markNotificationAsRead, deleteNotification } from '@/app/lib/notification';
import { useFriends } from '@/app/context/FriendsContext';
import { useAuth } from '@/app/context/AuthContext';
import UpgradeModal from '@/app/components/UpgradeModal';
import { useInApp } from '@/app/hooks/useInApp';

interface NotificationItemProps {
  notification: Notification;
  onDelete: (id: string) => void;
}

export default function NotificationItem({ notification, onDelete }: NotificationItemProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const inApp = useInApp();
  const { acceptFriendRequest, rejectFriendRequest, acceptSharedRecipe, rejectSharedRecipe } = useFriends();
  const { user } = useAuth();

  useEffect(() => {
    // Keep gated requests unread — they're a persistent nudge to upgrade
    if (notification && !notification.isRead && user && notification.type !== 'friend_request_gated') {
      markNotificationAsRead(notification.id)
        .catch(error => console.error('Error marking notification as read on view:', error));
    }
  }, [notification, user]);
  
  const handleMarkAsRead = async () => {
    setIsLoading(true);
    try {
      await markNotificationAsRead(notification.id);
      if (onDelete) {
        onDelete(notification.id);
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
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
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error accepting friend request:', error);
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
      await deleteNotification(notification.id);
      onDelete(notification.id);
    } catch (error) {
      console.error('Error accepting shared recipe:', error);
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
  
  const renderIcon = () => {
    switch (notification.type) {
      case 'follow':
        return <FiUser className="text-light-green" />;
      case 'friend_request':
      case 'friend_request_gated':
        return <FiUserPlus className="text-light-green" />;
      case 'friend_accept':
        return <FiUserCheck className="text-light-green" />;
      case 'recipe_share':
        return <FiBook className="text-light-green" />;
      case 'friend_request_pending':
        return <FiClock className="text-steel" />;
      default:
        return <FiUser className="text-light-green" />;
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
  
  const renderContent = () => {
    const userName = notification.fromUserName || 'Someone';
    
    switch (notification.type) {
      case 'follow':
        return (
          <p className="text-cast-iron leading-snug">
            <Link href={`/profile/${notification.fromUserId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {userName}
            </Link>{' '}
            started following you.
          </p>
        );
      case 'friend_request':
        return (
          <p className="text-cast-iron leading-snug">
            <Link href={`/profile/${notification.fromUserId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {userName}
            </Link>{' '}
            sent you a friend request.
          </p>
        );
      case 'friend_accept':
        return (
          <p className="text-cast-iron leading-snug">
            <Link href={`/profile/${notification.fromUserId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {userName}
            </Link>{' '}
            accepted your friend request.
          </p>
        );
      case 'recipe_share':
        return (
          <p className="text-cast-iron leading-snug">
            <Link href={`/profile/${notification.fromUserId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {userName}
            </Link>{' '}
            shared a recipe with you:{' '}
            <Link href={`/recipes/${notification.relatedItemId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {notification.relatedItemName || 'a recipe'}
            </Link>
          </p>
        );
      case 'friend_request_gated':
        return (
          <p className="text-cast-iron leading-snug">
            <Link href={`/profile/${notification.fromUserId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {userName}
            </Link>{' '}
            wants to be your friend on Syft.{inApp ? ' Friends are part of Syft Pro.' : ' Upgrade to Pro to connect and share recipes together.'}
          </p>
        );
      case 'friend_request_pending':
        return (
          <p className="text-cast-iron leading-snug">
            Your friend request to{' '}
            <Link href={`/profile/${notification.fromUserId}`} className="font-bold hover:underline decoration-tomato decoration-2 underline-offset-4">
              {userName}
            </Link>{' '}
            was sent. They&apos;ll need Pro to accept. We&apos;ll let you know when they do.
          </p>
        );
      default:
        return (
          <p className="text-cast-iron leading-snug">
            You have a new notification.
          </p>
        );
    }
  };

  // Render action buttons for friend requests and shared recipes
  const renderActions = () => {
    if (notification.type === 'friend_request') {
      return (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={handleAcceptFriendRequest}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-full bg-cast-iron text-cream px-4 py-1.5 text-sm font-bold transition-all hover:-translate-y-0.5 disabled:opacity-60"
          >
            <FiThumbsUp size={12} />
            Accept
          </button>
          <button
            onClick={handleRejectFriendRequest}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-cast-iron/15 text-cast-iron px-4 py-1 text-sm font-bold transition-colors hover:border-cast-iron/40 disabled:opacity-60"
          >
            <FiThumbsDown size={12} />
            Decline
          </button>
        </div>
      );
    }

    if (notification.type === 'friend_request_gated') {
      if (inApp) return null;
      return (
        <div className="mt-3">
          <button
            onClick={() => setShowUpgradeModal(true)}
            className="inline-flex items-center rounded-full bg-cast-iron text-cream px-4 py-1.5 text-sm font-bold transition-all hover:-translate-y-0.5"
          >
            Upgrade to Pro
          </button>
        </div>
      );
    }

    if (notification.type === 'recipe_share') {
      return (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={handleAcceptRecipe}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-full bg-cast-iron text-cream px-4 py-1.5 text-sm font-bold transition-all hover:-translate-y-0.5 disabled:opacity-60"
          >
            <FiThumbsUp size={12} />
            Add to Collection
          </button>
          <button
            onClick={handleRejectRecipe}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-cast-iron/15 text-cast-iron px-4 py-1 text-sm font-bold transition-colors hover:border-cast-iron/40 disabled:opacity-60"
          >
            <FiThumbsDown size={12} />
            Decline
          </button>
        </div>
      );
    }

    return null;
  };
  
  return (
    <>
    <UpgradeModal
      isOpen={showUpgradeModal}
      onClose={() => setShowUpgradeModal(false)}
      reason="social_features"
    />
    <div className={`relative py-4 pl-4 pr-2 border-b border-cast-iron/15 ${notification.isRead ? '' : 'bg-white'}`}>
      {!notification.isRead && <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full bg-tomato" aria-hidden="true" />}
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          {notification.fromUserPhoto ? (
            <div className="h-11 w-11 rounded-full overflow-hidden">
              <Image 
                src={notification.fromUserPhoto} 
                alt={notification.fromUserName || 'User'} 
                width={40}
                height={40}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="h-11 w-11 rounded-full flex items-center justify-center bg-cream border border-cast-iron/10">
              {renderIcon()}
            </div>
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          {renderContent()}
          
          <div className="mt-1 flex items-center text-sm text-steel">
            <time dateTime={notification.createdAt.toISOString()}>
              {formatRelativeTime(notification.createdAt)}
            </time>
          </div>
          
          {renderActions()}
        </div>
        
        <div className="flex flex-shrink-0 gap-1 ml-2">
          {!notification.isRead && (
            <button
              onClick={handleMarkAsRead}
              disabled={isLoading}
              className="w-8 h-8 flex items-center justify-center text-steel hover:text-cast-iron hover:bg-cast-iron/5 rounded-full transition-colors"
              aria-label="Mark as read"
              title="Mark as read"
            >
              <FiCheck size={16} />
            </button>
          )}
          
          <button
            onClick={handleDelete}
            disabled={isLoading}
            className="w-8 h-8 flex items-center justify-center text-steel hover:text-tomato hover:bg-tomato/10 rounded-full transition-colors"
            aria-label="Delete notification"
            title="Delete notification"
          >
            <FiX size={16} />
          </button>
        </div>
      </div>
    </div>
    </>
  );
} 