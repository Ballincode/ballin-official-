import { useState, useEffect } from 'react';
import { Post, getPosts, createPost, togglePostLike } from '@/lib/supabase';

export const usePosts = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPosts = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Check if Supabase is properly configured
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
      
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error('Supabase is not configured. Please set up your Supabase connection.');
      }

      const fetchedPosts = await getPosts();
      setPosts(fetchedPosts);
    } catch (err) {
      console.error('Error fetching posts:', err);
      
      // Provide more user-friendly error messages
      let errorMessage = 'Failed to fetch posts';
      if (err instanceof Error) {
        if (err.message.includes('Supabase is not configured')) {
          errorMessage = 'Database connection not configured. Please connect to Supabase.';
        } else if (err.message.includes('check your internet connection')) {
          errorMessage = 'Connection issue. Please check your internet and try again.';
        } else if (err.message.includes('Failed to fetch')) {
          errorMessage = 'Database connection failed. Please connect to Supabase or check your connection.';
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

  const createNewPost = async (postData: {
    content: string;
    post_type: Post['post_type'];
    location?: string;
    sports?: string[];
    media?: { url: string; type: 'image' | 'video' }[];
  }) => {
    try {
      const newPost = await createPost(postData);
      
      // Immediately refresh posts to show the new post at the top
      await fetchPosts(true);
      
      return newPost;
    } catch (err) {
      console.error('Error creating post:', err);
      throw err;
    }
  };

  const likePost = async (postId: string) => {
    try {
      console.log('usePosts: likePost called for post:', postId);
      
      // Optimistic update - find the post and update it immediately
      const postIndex = posts.findIndex(post => post.id === postId);
      if (postIndex === -1) {
        console.error('usePosts: Post not found in posts array:', postId);
        throw new Error('Post not found');
      }

      const currentPost = posts[postIndex];
      const wasLiked = currentPost.user_has_liked;
      const newLikeCount = wasLiked 
        ? Math.max(0, (currentPost.likes_count || 0) - 1)
        : (currentPost.likes_count || 0) + 1;

      console.log('usePosts: Optimistic update - was liked:', wasLiked, 'new count:', newLikeCount);

      // Update UI immediately for better UX
      const updatedPosts = [...posts];
      updatedPosts[postIndex] = {
        ...currentPost,
        user_has_liked: !wasLiked,
        likes_count: newLikeCount
      };
      setPosts(updatedPosts);

      // Make the actual API call
      console.log('usePosts: Making API call to togglePostLike');
      const result = await togglePostLike(postId);
      
      console.log(`usePosts: Post ${result.action} successfully`);
      
      // Test notification system after successful like
      if (result.action === 'liked') {
        console.log('usePosts: Testing notification system after like...');
        try {
          const { testNotificationSystem } = await import('@/lib/supabase');
          const testResult = await testNotificationSystem();
          console.log('usePosts: Notification system test result:', testResult);
        } catch (testError) {
          console.warn('usePosts: Notification test failed:', testError);
        }
      }

      // Verify the optimistic update was correct
      // If there's a mismatch, we could refetch the specific post
      // but for now, we trust our optimistic update
      
      return result;
    } catch (err) {
      console.error('usePosts: Error toggling like:', err);
      
      // Revert optimistic update on error
      const postIndex = posts.findIndex(post => post.id === postId);
      if (postIndex !== -1) {
        const currentPost = posts[postIndex];
        console.log('usePosts: Reverting optimistic update for post:', postId);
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

  // Function to add a new post to the beginning of the feed (for real-time updates)
  const addNewPostToFeed = (newPost: Post) => {
    setPosts(prevPosts => [newPost, ...prevPosts]);
  };

  // Function to get the latest posts (useful for refreshing after posting)
  const getLatestPosts = async () => {
    try {
      const latestPosts = await getPosts(10, 0); // Get latest 10 posts
      setPosts(latestPosts);
      return latestPosts;
    } catch (err) {
      console.error('Error fetching latest posts:', err);
      throw err;
    }
  };

  // Function to update a specific post in the feed
  const updatePostInFeed = (postId: string, updates: Partial<Post>) => {
    console.log('Updating post in feed:', postId, updates);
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

  // Function to remove a post from the feed
  const removePostFromFeed = (postId: string) => {
    setPosts(prevPosts => prevPosts.filter(post => post.id !== postId));
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  return {
    posts,
    loading,
    error,
    refreshing,
    fetchPosts,
    createNewPost,
    likePost,
    addNewPostToFeed,
    getLatestPosts,
    updatePostInFeed,
    removePostFromFeed,
    refresh: () => fetchPosts(true),
  };
};