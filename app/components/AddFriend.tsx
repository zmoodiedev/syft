'use client';

import { useState } from 'react';
import { useFriends } from '../context/FriendsContext';
import { useAuth } from '../context/AuthContext';
import UpgradeModal from './UpgradeModal';
import { toast } from 'react-hot-toast';
import Image from 'next/image';

interface UserSearchResult {
    id: string;
    displayName: string | null;
    photoURL: string | null;
}

export default function AddFriend() {
    const { sendFriendRequest } = useFriends();
    const { user, userProfile } = useAuth();
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasSearched, setHasSearched] = useState(false);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;

        setIsSearching(true);
        setError(null);
        setHasSearched(true);

        try {
            const token = await user!.getIdToken();
            const response = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                throw new Error('Search failed');
            }
            const data = await response.json();
            setSearchResults(data);
        } catch (err) {
            setError('Failed to search for users');
            console.error('Search error:', err);
        } finally {
            setIsSearching(false);
        }
    };

    const handleSendRequest = async (userId: string) => {
        try {
            await sendFriendRequest(userId);
            toast.success('Friend request sent successfully');
            setSearchResults(prev => prev.filter(user => user.id !== userId));
        } catch (err) {
            console.error('Error sending friend request:', err);
            if (err instanceof Error) {
                if (err.message === 'Friend request already sent') {
                    toast.error('Friend request already sent');
                } else if (err.message === 'Already friends with this user') {
                    toast.error('Already friends with this user');
                } else {
                    toast.error(err.message || 'Failed to send friend request');
                }
            } else {
                toast.error('Failed to send friend request');
            }
        }
    };

    if (!user) {
        return null;
    }

    if (userProfile?.tier === 'Free') {
        return null;
    }

    return (
        <>
        <UpgradeModal
            isOpen={showUpgradeModal}
            onClose={() => setShowUpgradeModal(false)}
            reason="social_features"
        />
        <div className="rounded-[6px] bg-cream border border-cast-iron/10 p-6 sm:p-8">
            <h2 className="font-display font-semibold text-cast-iron text-2xl tracking-[-0.02em] mb-1">Find a friend</h2>
            <p className="text-sm text-steel mb-5">Search by name or email.</p>

            <form
                onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
                className="flex flex-col sm:flex-row gap-3 mb-5"
            >
                <label htmlFor="friend-search" className="sr-only">Name or email</label>
                <input
                    id="friend-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Name or email"
                    className="flex-1 min-w-0 bg-white border border-cast-iron/15 rounded-full py-3 px-5 text-cast-iron placeholder:text-steel/50 focus:outline-none focus:ring-2 focus:ring-light-green/25 focus:border-light-green transition-colors"
                />
                <button
                    type="submit"
                    disabled={isSearching}
                    className="inline-flex items-center justify-center rounded-full bg-cast-iron text-cream px-6 py-3 font-bold transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0"
                >
                    Search
                </button>
            </form>

            {error && (
                <div role="alert" className="mb-4 rounded-xl border-l-4 border-tomato bg-tomato/10 px-4 py-3 text-sm text-cast-iron">
                    {error}
                </div>
            )}

            <ul>
                {isSearching && [...Array(3)].map((_, i) => (
                    <li key={i} className="flex items-center gap-3 py-3 border-b border-cast-iron/10 animate-pulse">
                        <div className="w-10 h-10 bg-cast-iron/10 rounded-full shrink-0" />
                        <div className="w-32 h-4 bg-cast-iron/10 rounded-full" />
                    </li>
                ))}

                {!isSearching && searchResults.map((result) => (
                    <li key={result.id} className="flex items-center gap-3 py-3 border-b border-cast-iron/10">
                        <div className="w-10 h-10 bg-tomato/15 rounded-full flex items-center justify-center overflow-hidden shrink-0">
                            {result.photoURL ? (
                                <Image
                                    src={result.photoURL}
                                    alt=""
                                    width={40}
                                    height={40}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <span className="font-display font-semibold text-tomato" aria-hidden="true">
                                    {result.displayName?.charAt(0).toUpperCase() || '?'}
                                </span>
                            )}
                        </div>
                        <p className="flex-1 min-w-0 font-bold text-cast-iron truncate">{result.displayName || 'No name'}</p>
                        <button
                            onClick={() => handleSendRequest(result.id)}
                            className="shrink-0 inline-flex items-center rounded-full border-2 border-cast-iron/15 text-cast-iron px-3.5 py-1.5 text-sm font-bold transition-colors hover:border-cast-iron/40"
                        >
                            Add friend
                        </button>
                    </li>
                ))}
            </ul>

            {!isSearching && searchResults.length === 0 && searchQuery && hasSearched && !error && (
                <p className="text-sm text-steel">Nobody matches &quot;{searchQuery}&quot;.</p>
            )}
        </div>
        </>
    );
}