import { useState, useEffect } from 'react';
import { Post, getUserPosts, togglePostLike } from '@/lib/supabase';

export const useUserPosts = (userId?: string) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchUserPosts = async (isRefresh = false) => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const fetchedPosts = await getUserPosts(userId);
      setPosts(fetchedPosts);
    } catch (err) {
      console.error('Error fetching user posts:', err);
      
      // Provide more user-friendly error messages
      let errorMessage = 'Failed to fetch posts';
      if (err instanceof Error) {
        if (err.message.includes('check your internet connection')) {
          errorMessage = 'Connection issue. Please check your internet and try again.';
        } else if (err.message.includes('Failed to fetch')) {
          errorMessage = 'Network error. Please try refreshing the page.';
        } else {
          errorMessage = err.message;
        }
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const likePost = async (postId: string) => {
    try {
      console.log('useUserPosts: likePost called for post:', postId);
      
      // Optimistic update - find the post and update it immediately
      const postIndex = posts.findIndex(post => post.id === postId);
      if (postIndex === -1) {
        console.error('useUserPosts: Post not found in posts array:', postId);
        throw new Error('Post not found');
      }

      const currentPost = posts[postIndex];
      const wasLiked = currentPost.user_has_liked;
      const newLikeCount = wasLiked 
        ? Math.max(0, (currentPost.likes_count || 0) - 1)
        : (currentPost.likes_count || 0) + 1;

      console.log('useUserPosts: Optimistic update - was liked:', wasLiked, 'new count:', newLikeCount);

      // Update UI immediately for better UX
      const updatedPosts = [...posts];
      updatedPosts[postIndex] = {
        ...currentPost,
        user_has_liked: !wasLiked,
        likes_count: newLikeCount
      };
      setPosts(updatedPosts);

      // Make the actual API call
      console.log('useUserPosts: Making API call to togglePostLike');
      const result = await togglePostLike(postId);
      
      console.log(`useUserPosts: Post ${result.action} successfully`);
      
      return result;
    } catch (err) {
      console.error('useUserPosts: Error toggling like:', err);
      
      // Revert optimistic update on error
      const postIndex = posts.findIndex(post => post.id === postId);
      if (postIndex !== -1) {
        const currentPost = posts[postIndex];
        console.log('useUserPosts: Reverting optimistic update for post:', postId);
        const revertedPosts = [...posts];
        revertedPosts[postIndex] = {
          ...currentPost,
          user_has_liked: !currentPost.user_has_liked,
          likes_count: currentPost.user_has_liked 
            ? (currentPost.likes_count || 0) + 1
            : Math.max(0, (currentPost.likes_count || 0) - 1)
        };
        setPosts(revertedPosts);
      }
      
      throw err;
    }
  };

  // Function to refresh posts (useful after creating a new post)
  const refreshPosts = () => {
    fetchUserPosts(true);
  };

  // Function to update a specific post in the feed
  const updatePostInFeed = (postId: string, updates: Partial<Post>) => {
    console.log('Updating user post in feed:', postId, updates);
    setPosts(prevPosts => 
      prevPosts.map(post => 
        post.id === postId ? { 
          ...post, 
          ...updates,
          // Ensure counts are always numbers and non-negative
          likes_count: updates.likes_count !== undefined ? 
            Math.max(0, Number(updates.likes_count)) : post.likes_count,
          comments_count: updates.comments_count !== undefined ? 
            Math.max(0, Number(updates.comments_count)) : post.comments_count
        } : post
      )
    );
  };

  useEffect(() => {
    fetchUserPosts();
  }, [userId]);

  return {
    posts,
    loading,
    error,
    refreshing,
    likePost,
    refreshPosts,
    updatePostInFeed,
    refresh: () => fetchUserPosts(true),
  };
};