import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';

// Get environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Check if Supabase is configured
export const isSupabaseConfigured = (): boolean => {
  return !!(supabaseUrl && supabaseAnonKey);
};

// Create Supabase client only if configured
export const supabase = isSupabaseConfigured() 
  ? createClient<Database>(
      supabaseUrl!,
      supabaseAnonKey!,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      }
    )
  : createClient<Database>(
      'https://placeholder.supabase.co',
      'placeholder-anon-key',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      }
    );

// Types
export interface Profile {
  id: string;
  name: string;
  username: string;
  sports: string[];
  position: string;
  location: string;
  bio: string;
  website: string;
  coach: string;
  avatar_url: string;
  cover_image_url: string;
  verified: boolean;
  height: string;
  weight: string;
  birth_date: string;
  followers_count: number;
  following_count: number;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  post_type: 'training' | 'achievement' | 'opportunity' | 'event';
  location: string;
  sports: string[];
  likes_count: number;
  comments_count: number;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  post_media?: PostMedia[];
  user_has_liked?: boolean;
}

export interface PostMedia {
  id: string;
  post_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  created_at: string;
}

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

// Auth functions
export const getCurrentUser = async () => {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured');
    return null;
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
      // Handle network errors gracefully
      if (error.name === 'AuthRetryableFetchError' || 
          error.message?.includes('Failed to fetch') ||
          error.message?.includes('Network request failed')) {
        console.warn('Network error getting current user, user may be offline:', error.message);
        return null;
      }
      // Don't log AuthSessionMissingError as it's expected for unauthenticated users
      if (error.name !== 'AuthSessionMissingError') {
        console.error('Error getting current user:', error);
      }
      return null;
    }
    return user;
  } catch (error) {
    // Handle network errors gracefully
    if (error instanceof Error && 
        (error.name === 'AuthRetryableFetchError' || 
         error.message.includes('Failed to fetch') || 
         error.message.includes('Network request failed'))) {
      console.warn('Network error getting current user, user may be offline:', error.message);
      return null;
    }
    // Don't log AuthSessionMissingError as it's expected for unauthenticated users
    if (error instanceof Error && error.name !== 'AuthSessionMissingError') {
      console.error('Error in getCurrentUser:', error);
    }
    return null;
  }
};

export const getCurrentProfile = async (): Promise<Profile | null> => {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured');
    return null;
  }

  try {
    const user = await getCurrentUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('Error getting current profile:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error in getCurrentProfile:', error);
    return null;
  }
};

// Get profile by ID
export const getProfileById = async (profileId: string): Promise<Profile | null> => {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured');
    return null;
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    if (error) {
      console.error('Error getting profile by ID:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error in getProfileById:', error);
    return null;
  }
};

// Profile functions
export const createProfile = async (profileData: Partial<Profile>): Promise<Profile> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    // Prepare sports data
    const sportsArray = Array.isArray(profileData.sports) ? profileData.sports : [];
    const cleanedSports = sportsArray.filter(sport => sport && sport.trim()).map(sport => sport.trim());

    const profileToCreate = {
      id: user.id,
      name: profileData.name || '',
      username: profileData.username || '',
      sports: cleanedSports,
      position: profileData.position || '',
      location: profileData.location || '',
      bio: profileData.bio || '',
      website: profileData.website || '',
      coach: profileData.coach || '',
      avatar_url: profileData.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
      cover_image_url: profileData.cover_image_url || 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN',
      verified: false,
      height: profileData.height || '',
      weight: profileData.weight || '',
      birth_date: profileData.birth_date || '',
    };

    console.log('Creating profile with sports data:', {
      sports: cleanedSports,
      sportsCount: cleanedSports.length
    });

    const { data, error } = await supabase
      .from('profiles')
      .insert(profileToCreate)
      .select()
      .single();

    if (error) {
      console.error('Error creating profile:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in createProfile:', error);
    throw error;
  }
};

export const updateProfile = async (profileData: Partial<Profile>): Promise<Profile> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    // Prepare sports data
    const sportsArray = Array.isArray(profileData.sports) ? profileData.sports : [];
    const cleanedSports = sportsArray.filter(sport => sport && sport.trim()).map(sport => sport.trim());

    // Remove fields that don't exist in the database
    const { experiences, customStats, ...dbProfileData } = profileData;

    const updateData = {
      ...dbProfileData,
      sports: cleanedSports,
      updated_at: new Date().toISOString(),
    };

    console.log('Updating profile with sports data:', {
      sports: cleanedSports,
      sportsCount: cleanedSports.length
    });

    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', user.id)
      .select()
      .single();

    if (error) {
      console.error('Error updating profile:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in updateProfile:', error);
    throw error;
  }
};

// Posts functions
export const getPosts = async (limit = 50, offset = 0): Promise<Post[]> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const currentUser = await getCurrentUser();
    
    // First get posts with their actual like and comment counts
    const { data: postsData, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles (
          id,
          name,
          username,
          avatar_url,
          verified,
          sports,
          position
        ),
        post_media (
          id,
          media_url,
          media_type
        ),
        post_likes!inner(count),
        post_comments!inner(count)
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching posts:', error);
      throw new Error(error.message);
    }

    // Get actual counts from related tables and add user_has_liked information
    if (currentUser && postsData) {
      const postsWithLikes = await Promise.all(
        postsData.map(async (post) => {
          try {
            // Get actual like count
            const { count: actualLikesCount } = await supabase
              .from('post_likes')
              .select('*', { count: 'exact', head: true })
              .eq('post_id', post.id);

            // Get actual comment count
            const { count: actualCommentsCount } = await supabase
              .from('post_comments')
              .select('*', { count: 'exact', head: true })
              .eq('post_id', post.id)
              .eq('is_deleted', false);

            // Check if current user has liked this post
            const { data: likeData } = await supabase
              .from('post_likes')
              .select('id')
              .eq('post_id', post.id)
              .eq('user_id', currentUser.id)
              .limit(1);
            
            console.log(`Post ${post.id}: DB likes_count=${post.likes_count}, actual count=${actualLikesCount}, DB comments_count=${post.comments_count}, actual count=${actualCommentsCount}`);
            
            return {
              ...post,
              likes_count: actualLikesCount || 0,
              comments_count: actualCommentsCount || 0,
              user_has_liked: !!(likeData && likeData.length > 0)
            };
          } catch (error) {
            // If there's an error checking likes, just return the post without like status
            console.warn('Error checking like status for post:', post.id, error);
            return {
              ...post,
              likes_count: post.likes_count || 0,
              comments_count: post.comments_count || 0,
              user_has_liked: false
            };
          }
        })
      );
      
      console.log('Posts with corrected counts:', postsWithLikes.map(p => ({ 
        id: p.id, 
        likes_count: p.likes_count, 
        comments_count: p.comments_count 
      })));
      
      return postsWithLikes;
    }

    return postsData || [];
  } catch (error) {
    console.error('Error in getPosts:', error);
    throw error;
  }
};

export const getUserPosts = async (userId: string, limit = 50, offset = 0): Promise<Post[]> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const currentUser = await getCurrentUser();
    
    const { data: postsData, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles (
          id,
          name,
          username,
          avatar_url,
          verified,
          sports,
          position
        ),
        post_media (
          id,
          media_url,
          media_type
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);


    if (error) {
      console.error('Error fetching user posts:', error);
      throw new Error(error.message);
    }

    // Get actual counts from related tables and add user_has_liked information
    if (currentUser && postsData) {
      const postsWithLikes = await Promise.all(
        postsData.map(async (post) => {
          try {
            // Get actual like count
            const { count: actualLikesCount } = await supabase
              .from('post_likes')
              .select('*', { count: 'exact', head: true })
              .eq('post_id', post.id);

            // Get actual comment count
            const { count: actualCommentsCount } = await supabase
              .from('post_comments')
              .select('*', { count: 'exact', head: true })
              .eq('post_id', post.id)
              .eq('is_deleted', false);

            // Check if current user has liked this post
            const { data: likeData } = await supabase
              .from('post_likes')
              .select('id')
              .eq('post_id', post.id)
              .eq('user_id', currentUser.id)
              .limit(1);
            
            console.log(`User Post ${post.id}: DB likes_count=${post.likes_count}, actual count=${actualLikesCount}, DB comments_count=${post.comments_count}, actual count=${actualCommentsCount}`);
            
            return {
              ...post,
              likes_count: actualLikesCount || 0,
              comments_count: actualCommentsCount || 0,
              user_has_liked: !!(likeData && likeData.length > 0)
            };
          } catch (error) {
            // If there's an error checking likes, just return the post without like status
            console.warn('Error checking like status for post:', post.id, error);
            return {
              ...post,
              likes_count: post.likes_count || 0,
              comments_count: post.comments_count || 0,
              user_has_liked: false
            };
          }
        })
      );
      
      console.log('User posts with corrected counts:', postsWithLikes.map(p => ({ 
        id: p.id, 
        likes_count: p.likes_count, 
        comments_count: p.comments_count 
      })));
      
      return postsWithLikes;
    }

    return postsData || [];
  } catch (error) {
    console.error('Error in getUserPosts:', error);
    throw error;
  }
};

export const createPost = async (postData: {
  content: string;
  post_type: Post['post_type'];
  location?: string;
  sports?: string[];
  media?: { url: string; type: 'image' | 'video' }[];
}): Promise<Post> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Creating post with post_type:', postData.post_type);

    const { data, error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        content: postData.content,
        post_type: postData.post_type,
        location: postData.location || '',
        sports: postData.sports || [],
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating post:', error);
      throw new Error(error.message);
    }

    // If media is provided, insert it into post_media table
    if (postData.media && postData.media.length > 0) {
      const mediaInserts = postData.media.map(media => ({
        post_id: data.id,
        media_url: media.url,
        media_type: media.type,
        upload_platform: 'web', // Since this is running in web environment
      }));

      const { error: mediaError } = await supabase
        .from('post_media')
        .insert(mediaInserts);

      if (mediaError) {
        console.error('Error inserting post media:', mediaError);
        // Don't throw error here, post was created successfully
        console.warn('Post created but media insertion failed');
      } else {
        console.log('Post media inserted successfully');
      }
    }

    console.log('Post created successfully with type:', data.post_type);
    return data;
  } catch (error) {
    console.error('Error in createPost:', error);
    throw error;
  }
};

export const togglePostLike = async (postId: string): Promise<{ action: 'liked' | 'unliked' }> => {
  if (!isSupabaseConfigured()) {
    console.error('Supabase not configured for togglePostLike');
    throw new Error('Database not configured. Please connect to Supabase.');
  }

  try {
    console.log('togglePostLike: Starting like toggle for post:', postId);
    
    const user = await getCurrentUser();
    if (!user) {
      console.error('togglePostLike: No authenticated user');
      throw new Error('No authenticated user');
    }

    console.log('togglePostLike: User authenticated:', user.id);

    // Check if user has already liked this post with better error handling
    const { data: existingLikes, error: checkError } = await supabase
      .from('post_likes')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .limit(1);

    if (checkError) {
      console.error('Error checking existing like:', checkError);
      
      // Handle network errors gracefully
      if (checkError.message?.includes('Failed to fetch') || 
          checkError.message?.includes('Network request failed') ||
          checkError.code === 'PGRST301' || 
          checkError.code === 'PGRST116') {
        throw new Error('Network error. Please check your connection and try again.');
      }
      
      throw new Error(`Failed to check like status: ${checkError.message}`);
    }

    console.log('togglePostLike: Existing likes check result:', existingLikes);

    const existingLike = existingLikes && existingLikes.length > 0 ? existingLikes[0] : null;

    if (existingLike) {
      // User has liked the post, so unlike it
      console.log('togglePostLike: Removing like for post:', postId);
      const { error: deleteError } = await supabase
        .from('post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id);

      if (deleteError) {
        console.error('Error removing like:', deleteError);
        
        // Handle network errors gracefully
        if (deleteError.message?.includes('Failed to fetch') || 
            deleteError.message?.includes('Network request failed')) {
          throw new Error('Network error. Please check your connection and try again.');
        }
        
        throw new Error(`Failed to unlike post: ${deleteError.message}`);
      }

      console.log('togglePostLike: Successfully unliked post');
      return { action: 'unliked' };
    } else {
      // User hasn't liked the post, so like it
      console.log('togglePostLike: Adding like for post:', postId);
      const { error: insertError } = await supabase
        .from('post_likes')
        .insert({
          post_id: postId,
          user_id: user.id,
        })
        .select('id');

      if (insertError) {
        console.error('Error adding like:', insertError);
        
        // Handle network errors gracefully
        if (insertError.message?.includes('Failed to fetch') || 
            insertError.message?.includes('Network request failed')) {
          throw new Error('Network error. Please check your connection and try again.');
        }
        
        throw new Error(`Failed to like post: ${insertError.message}`);
      }

      console.log('togglePostLike: Successfully liked post');
      console.log('togglePostLike: Database trigger should have created notification');
      return { action: 'liked' };
    }
  } catch (error) {
    console.error('Error in togglePostLike:', error);
    
    // Test notification system if there's an error
    if (error instanceof Error && error.message.includes('Failed to fetch')) {
      console.log('Testing notification system due to fetch error...');
      try {
        // Test if we can create a notification manually
        const { data: debugInfo, error: debugError } = await supabase
          .rpc('get_notification_debug_info');
        
        if (debugError) {
          console.error('Debug info error:', debugError);
        } else {
          console.log('Notification debug info:', debugInfo);
        }
      } catch (debugError) {
        console.error('Failed to get debug info:', debugError);
      }
    }
    
    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes('Failed to fetch') || 
          error.message.includes('Network request failed')) {
        throw new Error('Network error. Please check your connection and try again.');
      }
      if (error.message.includes('JWT')) {
        throw new Error('Authentication error. Please sign in again.');
      }
    }
    
    throw error;
  }
};

// Test notification creation function
export const testNotificationSystem = async (): Promise<boolean> => {
  try {
    const user = await getCurrentUser();
    if (!user) {
      console.error('No authenticated user for notification test');
      return false;
    }

    console.log('Testing notification system for user:', user.id);
    
    // Test by checking if we can read notifications (simpler test)
    const { data, error } = await supabase
      .from('notifications')
      .select('count')
      .eq('user_id', user.id)
      .limit(1);

    if (error) {
      console.error('Notification debug error:', error);
      return false;
    }

    console.log('Notification system test successful');
    return true;
  } catch (error) {
    console.error('Error testing notification system:', error);
    return false;
  }
};

// Comments functions
export const getPostComments = async (postId: string): Promise<PostComment[]> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const { data, error } = await supabase
      .from('post_comments')
      .select(`
        *,
        profiles (
          id,
          name,
          avatar_url,
          verified
        )
      `)
      .eq('post_id', postId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching comments:', error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('Error in getPostComments:', error);
    throw error;
  }
};

export const addComment = async (postId: string, content: string): Promise<PostComment> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    const { data, error } = await supabase
      .from('post_comments')
      .insert({
        post_id: postId,
        user_id: user.id,
        content: content.trim(),
      })
      .select(`
        *,
        profiles (
          id,
          name,
          avatar_url,
          verified
        )
      `)
      .single();

    if (error) {
      console.error('Error adding comment:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in addComment:', error);
    throw error;
  }
};

export const updateComment = async (commentId: string, content: string): Promise<PostComment> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const { data, error } = await supabase
      .from('post_comments')
      .update({
        content: content.trim(),
        edited_at: new Date().toISOString(),
      })
      .eq('id', commentId)
      .select(`
        *,
        profiles (
          id,
          name,
          avatar_url,
          verified
        )
      `)
      .single();

    if (error) {
      console.error('Error updating comment:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in updateComment:', error);
    throw error;
  }
};

export const deleteComment = async (commentId: string): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const { error } = await supabase
      .from('post_comments')
      .delete()
      .eq('id', commentId);

    if (error) {
      console.error('Error deleting comment:', error);
      throw new Error(error.message);
    }
  } catch (error) {
    console.error('Error in deleteComment:', error);
    throw error;
  }
};

// Search functions
export const searchProfilesByUsername = async (query: string, limit = 10): Promise<Profile[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', `%${query}%`)
      .limit(limit);

    if (error) {
      console.error('Error searching profiles:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in searchProfilesByUsername:', error);
    return [];
  }
};

export const getSuggestedProfiles = async (limit = 20): Promise<Profile[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error fetching suggested profiles:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in getSuggestedProfiles:', error);
    return [];
  }
};

// Real-time subscriptions
export const subscribeToPostComments = (
  postId: string,
  onCommentAdded: (comment: PostComment) => void,
  onCommentUpdated: (comment: PostComment) => void,
  onCommentDeleted: (commentId: string) => void
) => {
  const subscription = supabase
    .channel(`post_comments:${postId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'post_comments',
        filter: `post_id=eq.${postId}`,
      },
      async (payload) => {
        const { data } = await supabase
          .from('post_comments')
          .select(`
            *,
            profiles (
              id,
              name,
              avatar_url,
              verified
            )
          `)
          .eq('id', payload.new.id)
          .single();

        if (data) {
          onCommentAdded(data);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'post_comments',
        filter: `post_id=eq.${postId}`,
      },
      async (payload) => {
        const { data } = await supabase
          .from('post_comments')
          .select(`
            *,
            profiles (
              id,
              name,
              avatar_url,
              verified
            )
          `)
          .eq('id', payload.new.id)
          .single();

        if (data) {
          onCommentUpdated(data);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'post_comments',
        filter: `post_id=eq.${postId}`,
      },
      (payload) => {
        onCommentDeleted(payload.old.id);
      }
    )
    .subscribe();

  return subscription;
};

// Utility functions
export const saveUserCustomStats = async (stats: any[]): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Saving custom stats for user:', user.id, stats);

    // Delete existing custom stats for this user
    const { error: deleteError } = await supabase
      .from('custom_stats')
      .delete()
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Error deleting existing custom stats:', deleteError);
      throw new Error('Failed to update custom stats');
    }

    // Insert new custom stats if any
    if (stats.length > 0) {
      const statsToInsert = stats
        .filter(stat => stat.name && stat.url)
        .map(stat => ({
          user_id: user.id,
          name: stat.name.trim(),
          url: stat.url.trim(),
        }));

      console.log('Inserting custom stats:', statsToInsert);

      if (statsToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('custom_stats')
          .insert(statsToInsert);

        if (insertError) {
          console.error('Error inserting custom stats:', insertError);
          throw new Error('Failed to save custom stats');
        }
      }
    }

    console.log('Custom stats saved successfully');
  } catch (error) {
    console.error('Error in saveUserCustomStats:', error);
    throw error;
  }
};

export const saveUserExperiences = async (experiences: any[]): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Saving experiences for user:', user.id, experiences);

    // Delete existing experiences for this user
    const { error: deleteError } = await supabase
      .from('experiences')
      .delete()
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Error deleting existing experiences:', deleteError);
      throw new Error('Failed to update experiences');
    }

    // Insert new experiences if any
    if (experiences.length > 0) {
      const experiencesToInsert = experiences
        .filter(exp => exp.organization && exp.role && exp.sport && exp.timeFrom && exp.timeTo)
        .map(exp => ({
          user_id: user.id,
          organization: exp.organization.trim(),
          role: exp.role.trim(),
          sport: exp.sport.trim(),
          time_from: exp.timeFrom.trim(),
          time_to: exp.timeTo.trim(),
        }));

      console.log('Inserting experiences:', experiencesToInsert);

      if (experiencesToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('experiences')
          .insert(experiencesToInsert);

        if (insertError) {
          console.error('Error inserting experiences:', insertError);
          throw new Error('Failed to save experiences');
        }
      }
    }

    console.log('Experiences saved successfully');
  } catch (error) {
    console.error('Error in saveUserExperiences:', error);
    throw error;
  }
};

// Delete a specific experience
export const deleteUserExperience = async (experienceId: string): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Deleting experience:', experienceId, 'for user:', user.id);

    const { error } = await supabase
      .from('experiences')
      .delete()
      .eq('id', experienceId)
      .eq('user_id', user.id); // Ensure user can only delete their own experiences

    if (error) {
      console.error('Error deleting experience:', error);
      throw new Error('Failed to delete experience');
    }

    console.log('Experience deleted successfully');
  } catch (error) {
    console.error('Error in deleteUserExperience:', error);
    throw error;
  }
};

// Update a specific experience
export const updateUserExperience = async (experienceId: string, experienceData: {
  organization: string;
  role: string;
  sport: string;
  time_from: string;
  time_to: string;
}): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Updating experience:', experienceId, 'for user:', user.id, experienceData);

    const { error } = await supabase
      .from('experiences')
      .update({
        organization: experienceData.organization.trim(),
        role: experienceData.role.trim(),
        sport: experienceData.sport.trim(),
        time_from: experienceData.time_from.trim(),
        time_to: experienceData.time_to.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', experienceId)
      .eq('user_id', user.id); // Ensure user can only update their own experiences

    if (error) {
      console.error('Error updating experience:', error);
      throw new Error('Failed to update experience');
    }

    console.log('Experience updated successfully');
  } catch (error) {
    console.error('Error in updateUserExperience:', error);
    throw error;
  }
};

// Add a new experience
export const addUserExperience = async (experienceData: {
  organization: string;
  role: string;
  sport: string;
  time_from: string;
  time_to: string;
}): Promise<string> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Adding new experience for user:', user.id, experienceData);

    const { data, error } = await supabase
      .from('experiences')
      .insert({
        user_id: user.id,
        organization: experienceData.organization.trim(),
        role: experienceData.role.trim(),
        sport: experienceData.sport.trim(),
        time_from: experienceData.time_from.trim(),
        time_to: experienceData.time_to.trim(),
      })
      .select('id')
      .single();

    if (error) {
      console.error('Error adding experience:', error);
      throw new Error('Failed to add experience');
    }

    console.log('Experience added successfully:', data.id);
    return data.id;
  } catch (error) {
    console.error('Error in addUserExperience:', error);
    throw error;
  }
};
export const saveAgencyAthletes = async (athletes: any[]): Promise<void> => {
  // Implementation for agency athletes
  console.log('Saving agency athletes:', athletes);
};

// Additional helper functions for profile management
export const getProfileStats = async (userId: string): Promise<any> => {
  // Implementation for profile stats
  console.log('Getting profile stats for user:', userId);
  return null;
};

export const getUserCustomStats = async (userId: string): Promise<any[]> => {
  if (!isSupabaseConfigured()) {
    console.log('Supabase not configured for getUserCustomStats');
    return [];
  }

  try {
    console.log('getUserCustomStats: Loading custom stats for userId:', userId);
    const { data, error } = await supabase
      .from('custom_stats')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('getUserCustomStats: Database error:', error);
      return [];
    }

    console.log('getUserCustomStats: Raw data from database:', data);
    console.log('getUserCustomStats: Number of records found:', data?.length || 0);
    
    if (data && data.length > 0) {
      console.log('getUserCustomStats: First stat record:', data[0]);
    }
    
    return data || [];
  } catch (error) {
    console.error('getUserCustomStats: Catch block error:', error);
    return [];
  }
};

// Username validation functions
export const checkUsernameAvailability = async (username: string): Promise<{
  available: boolean;
  error?: string;
  username?: string;
}> => {
  if (!isSupabaseConfigured()) {
    return { available: false, error: 'Database not configured' };
  }

  try {
    const { data, error } = await supabase.rpc('check_username_availability', {
      username_to_check: username
    });

    if (error) {
      console.error('Error checking username availability:', error);
      return { available: false, error: 'Failed to check username availability' };
    }

    return data || { available: false, error: 'Unknown error' };
  } catch (error) {
    console.error('Error in checkUsernameAvailability:', error);
    return { available: false, error: 'Failed to check username availability' };
  }
};

export const validateUsernameFormat = async (username: string): Promise<{
  valid: boolean;
  error?: string;
  username?: string;
}> => {
  if (!isSupabaseConfigured()) {
    return { valid: false, error: 'Database not configured' };
  }

  try {
    const { data, error } = await supabase.rpc('validate_username_format', {
      username_to_validate: username
    });

    if (error) {
      console.error('Error validating username format:', error);
      return { valid: false, error: 'Failed to validate username format' };
    }

    return data || { valid: false, error: 'Unknown error' };
  } catch (error) {
    console.error('Error in validateUsernameFormat:', error);
    return { valid: false, error: 'Failed to validate username format' };
  }
};

export const getUserExperiences = async (userId: string): Promise<any[]> => {
  if (!isSupabaseConfigured()) {
    console.log('Supabase not configured for getUserExperiences');
    return [];
  }

  try {
    console.log('getUserExperiences: Loading experiences for userId:', userId);
    const { data, error } = await supabase
      .from('experiences')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('getUserExperiences: Database error:', error);
      return [];
    }

    console.log('getUserExperiences: Raw data from database:', data);
    console.log('getUserExperiences: Number of records found:', data?.length || 0);
    
    if (data && data.length > 0) {
      console.log('getUserExperiences: First experience record:', data[0]);
    }
    
    return data || [];
  } catch (error) {
    console.error('getUserExperiences: Catch block error:', error);
    return [];
  }
};

export const areUsersConnected = async (otherUserId: string): Promise<boolean> => {
  if (!isSupabaseConfigured()) {
    return false;
  }

  try {
    const user = await getCurrentUser();
    if (!user) return false;

    const { data, error } = await supabase
      .from('connections')
      .select('id')
      .or(`and(follower_id.eq.${user.id},following_id.eq.${otherUserId}),and(follower_id.eq.${otherUserId},following_id.eq.${user.id})`)
      .limit(1);

    if (error) {
      console.error('Error checking connection:', error);
      return false;
    }

    return (data && data.length > 0) || false;
  } catch (error) {
    console.error('Error in areUsersConnected:', error);
    return false;
  }
};

export const getUserConnections = async (userId: string, limit = 50, offset = 0): Promise<any[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('connections')
      .select(`
        *,
        follower:follower_id(id, name, avatar_url, verified, sports, position, location),
        following:following_id(id, name, avatar_url, verified, sports, position, location)
      `)
      .or(`follower_id.eq.${userId},following_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error getting connections:', error);
      return [];
    }

    // Transform the data to return the other user's profile
    const connections = (data || []).map((connection, index) => {
      const otherUser = connection.follower_id === userId ? connection.following : connection.follower;
      return {
        ...otherUser,
        sport: otherUser.sports && otherUser.sports.length > 0 ? otherUser.sports[0] : 'N/A',
        connection_id: connection.id, // Add unique connection ID
        unique_key: `${connection.id}-${otherUser.id}-${index}` // Ensure unique key
      };
    });

    // Remove duplicates based on user ID
    const uniqueConnections = connections.filter((connection, index, self) => 
      index === self.findIndex(c => c.id === connection.id)
    );
    return uniqueConnections;
  } catch (error) {
    console.error('Error in getUserConnections:', error);
    return [];
  }
};

export const searchProfiles = async (query: string, limit = 10): Promise<Profile[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .or(`name.ilike.%${query}%,username.ilike.%${query}%,location.ilike.%${query}%`)
      .limit(limit);

    if (error) {
      console.error('Error searching profiles:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in searchProfiles:', error);
    return [];
  }
};