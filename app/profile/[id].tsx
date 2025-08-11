import React, { useState, useEffect } from 'react';
import { View, ScrollView, Text, StyleSheet, Image, TouchableOpacity, ActivityIndicator, Alert, RefreshControl, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, Calendar, Trophy, Heart, MessageCircle, Share, MoveHorizontal as MoreHorizontal, Award, Building, User, FileText, ArrowLeft, UserPlus, MessageSquare, Grid2x2 as Grid, X, Users, Target, Zap } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Header from '@/components/Header';
import { getProfileById, getCurrentUser, Profile, getProfileStats, getUserCustomStats, getUserExperiences, areUsersConnected, getUserConnections, supabase } from '@/lib/supabase';
import { useUserPosts } from '@/hooks/useUserPosts';
import { sendConnectionRequest, getConnectionRequestStatus } from '@/lib/notifications';
import { getConversationBetweenUsers, createConversation } from '@/lib/messaging';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<'about' | 'posts' | 'stats'>('about');
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionRequestSent, setConnectionRequestSent] = useState(false);
  const [isRequester, setIsRequester] = useState(false);
  const [isLoadingConnection, setIsLoadingConnection] = useState(false);
  const [profileStats, setProfileStats] = useState<any>(null);
  const [customStats, setCustomStats] = useState<any[]>([]);
  const [experiences, setExperiences] = useState<any[]>([]);
  const [showConnectionsModal, setShowConnectionsModal] = useState(false);
  const [connections, setConnections] = useState<any[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);

  // Calculate age from birth_date
  const calculateAge = (birthDate: string): number | null => {
    if (!birthDate) return null;
    
    try {
      // Parse MM/DD/YYYY format
      const [month, day, year] = birthDate.split('/').map(num => parseInt(num, 10));
      
      if (!month || !day || !year || month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
      }
      
      const birth = new Date(year, month - 1, day); // month is 0-indexed in Date constructor
      const today = new Date();
      
      let age = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age--;
      }
      
      return age >= 0 ? age : null;
    } catch (error) {
      return null;
    }
  };

  // Use the custom hook to fetch user posts
  const {
    posts: userPosts,
    loading: postsLoading,
    error: postsError,
    refreshing: postsRefreshing,
    likePost,
    refreshPosts,
    refresh: refreshPostsData
  } = useUserPosts(userProfile?.id);

  useEffect(() => {
    if (id) {
      loadUserProfile();
      loadCurrentUser();
    }
  }, [id]);

  useEffect(() => {
    if (userProfile?.id) {
      loadProfileStats();
      loadUserExperiences();
      checkConnectionStatus();
    }
  }, [userProfile?.id]);

  const loadCurrentUser = async () => {
    try {
      const user = await getCurrentUser();
      setCurrentUserId(user?.id || null);
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const loadUserProfile = async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      setError(null);
      
      const profile = await getProfileById(id);
      if (profile) {
        setUserProfile(profile);
        
        // Load custom stats separately
        const userCustomStats = await getUserCustomStats(profile.id);
        setCustomStats(userCustomStats);
      } else {
        setError('Profile not found');
      }
    } catch (err) {
      console.error('Error loading profile:', err);
      setError('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const loadUserExperiences = async () => {
    if (!userProfile?.id) {
      console.log('loadUserExperiences: No userProfile.id available');
      return;
    }
    
    try {
      console.log('loadUserExperiences: Loading for user profile:', userProfile.id);
      const userExperiences = await getUserExperiences(userProfile.id);
      console.log('loadUserExperiences: Loaded experiences:', userExperiences);
      console.log('loadUserExperiences: Setting experiences state with:', userExperiences.length, 'items');
      setExperiences(userExperiences);
    } catch (err) {
      console.error('loadUserExperiences: Error:', err);
    }
  };

  const loadProfileStats = async () => {
    if (!userProfile?.id) return;
    
    try {
      const stats = await getProfileStats(userProfile.id);
      setProfileStats(stats);
    } catch (err) {
      console.error('Error loading profile stats:', err);
    }
  };

  const checkConnectionStatus = async () => {
    if (!userProfile?.id || !currentUserId) return;
    
    try {
      const connected = await areUsersConnected(userProfile.id);
      setIsConnected(connected);
      
      if (!connected) {
        const status = await getConnectionRequestStatus(userProfile.id);
        setConnectionRequestSent(status.request_exists && status.request_status === 'pending');
        setIsRequester(status.is_requester);
      }
    } catch (error) {
      console.error('Error checking connection status:', error);
    }
  };

  const loadConnections = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoadingConnections(true);
      const userConnections = await getUserConnections(userProfile.id, 50, 0);
      setConnections(userConnections);
    } catch (error) {
      console.error('Error loading connections:', error);
    } finally {
      setLoadingConnections(false);
    }
  };

  const handleConnectionsPress = () => {
    setShowConnectionsModal(true);
    loadConnections();
  };

  const handleConnect = async () => {
    if (!userProfile?.id) return;
    
    try {
      setIsLoadingConnection(true);
      const result = await sendConnectionRequest(userProfile.id);
      
      if (result.success) {
        setConnectionRequestSent(true);
        setIsRequester(true);
        Alert.alert('Success', 'Connection request sent!');
      } else {
        Alert.alert('Error', result.error || 'Failed to send connection request');
      }
    } catch (error) {
      console.error('Error sending connection request:', error);
      Alert.alert('Error', 'Failed to send connection request');
    } finally {
      setIsLoadingConnection(false);
    }
  };

  const handleMessage = async () => {
    if (!userProfile?.id) return;
    
    try {
      // First check if a conversation already exists
      const conversationId = await getConversationBetweenUsers(userProfile.id);
      
      if (conversationId) {
        // Navigate to existing conversation
        router.push(`/(tabs)/messages/${conversationId}`);
      } else {
        // Create a new conversation
        const newConversationId = await createConversation(userProfile.id);
        router.push(`/(tabs)/messages/${newConversationId}`);
      }
    } catch (error) {
      console.error('Error navigating to message:', error);
      Alert.alert('Error', 'Could not open conversation. Please try again.');
    }
  };

  const handleLike = async (postId: string) => {
    try {
      await likePost(postId);
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  const handleBack = () => {
    router.back();
  };

  const formatJoinDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long' 
    });
  };

  const renderPost = (post: any) => {
    const isLiked = post.user_has_liked || false;
    
    // Get post type display info
    const getPostTypeInfo = (type?: string) => {
      switch (type) {
        case 'training':
          return { label: 'Training', icon: <Trophy size={12} color="#D97706" />, color: '#FEF3C7' };
        case 'achievement':
          return { label: 'Achievement', icon: <Target size={12} color="#CA8A04" />, color: '#FEF9C3' };
        case 'opportunity':
          return { label: 'Opportunity', icon: <Zap size={12} color="#059669" />, color: '#D1FAE5' };
        case 'event':
          return { label: 'Event', icon: <Calendar size={12} color="#7C3AED" />, color: '#E9D5FF' };
        default:
          return null;
      }
    };

    const postTypeInfo = getPostTypeInfo(post.post_type);

    return (
      <View key={post.id} style={styles.postCard}>
        <View style={styles.postHeader}>
          <Image source={{ uri: userProfile?.avatar_url }} style={styles.postAvatar} />
          <View style={styles.postAuthorInfo}>
            <View style={styles.postNameRow}>
              <Text style={styles.postAuthorName}>{userProfile?.name}</Text>
              {userProfile?.verified && (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓</Text>
                </View>
              )}
            </View>
            
            {userProfile.position && (
              <Text style={styles.postAuthorTitle}>{userProfile.position}</Text>
            )}
          </View>
          <TouchableOpacity style={styles.postMoreButton}>
            <MoreHorizontal size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Post Type Badge */}
        {postTypeInfo && (
          <View style={styles.postTypeBadgeContainer}>
            <View style={[styles.postTypeBadge, { backgroundColor: postTypeInfo.color }]}>
              {postTypeInfo.icon}
              <Text style={styles.postTypeBadgeText}>{postTypeInfo.label}</Text>
            </View>
          </View>
        )}

        <Text style={styles.postContent}>{post.content}</Text>

        {/* Display media if available */}
        {post.post_media && post.post_media.length > 0 && (
          <View style={styles.postMediaContainer}>
            {post.post_media.map((media: any) => (
              <Image 
                key={media.id} 
                source={{ uri: media.media_url }} 
                style={styles.postImage} 
              />
            ))}
          </View>
        )}

        <View style={styles.postStats}>
          <Text style={styles.postStatsText}>
            {post.likes_count || 0} likes {post.comments_count > 0 ? `• ${post.comments_count} comments` : ''}
          </Text>
        </View>

        <View style={styles.postActions}>
          <TouchableOpacity 
            style={[styles.postActionButton, isLiked && styles.likedButton]} 
            onPress={() => handleLike(post.id)}
          >
            <Heart 
              size={18} 
              color={isLiked ? '#EF4444' : '#6B7280'} 
              fill={isLiked ? '#EF4444' : 'none'} 
            />
            <Text style={[styles.postActionText, isLiked && styles.likedText]}>
              Like
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.postActionButton}>
            <MessageCircle size={18} color="#6B7280" />
            <Text style={styles.postActionText}>Comment</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.postActionButton}>
            <Share size={18} color="#6B7280" />
            <Text style={styles.postActionText}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderStatsSection = () => (
    <>
      <View style={styles.tabContent}>
      {/* Custom Stats Section */}
      <View style={styles.statsSection}>
        <View style={styles.statsHeader}>
          <Text style={styles.sectionTitle}>Performance Stats</Text>
        </View>
        
        {customStats.length > 0 ? (
          <View style={styles.customStatsContainer}>
            {customStats.map((stat, index) => (
              <TouchableOpacity 
                key={stat.id || index}
                style={styles.customStatCard}
                onPress={() => {
                  if (stat.url) {
                    Alert.alert(
                      'Stat Link',
                      `What would you like to do with this link?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { 
                          text: 'Copy Link', 
                          onPress: () => {
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              navigator.clipboard.writeText(stat.url);
                              Alert.alert('Copied!', `${stat.url} copied to clipboard`);
                            } else {
                              Alert.alert('Link', stat.url, [
                                { text: 'OK', style: 'default' }
                              ]);
                            }
                          }
                        },
                        { 
                          text: 'Open Link', 
                          onPress: () => {
                            if (typeof window !== 'undefined') {
                              window.open(stat.url, '_blank');
                            }
                          }
                        }
                      ]
                    );
                  }
                }}
              >
                <View style={styles.customStatInfo}>
                  <Text style={styles.customStatName}>{stat.name}</Text>
                  <Text style={styles.customStatUrl} numberOfLines={1}>{stat.url}</Text>
                </View>
                <View style={styles.customStatIcon}>
                  <Trophy size={16} color="#3B82F6" />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.emptyStatsContainer}>
            <Trophy size={32} color="#D1D5DB" />
            <Text style={styles.emptyStatsTitle}>No stats added yet</Text>
            <Text style={styles.emptyStatsText}>
              This user hasn't added any performance statistics yet
            </Text>
          </View>
        )}
      </View>
      </View>

      {/* Agency Athletes Section - Only for Agencies */}
      {userProfile?.position === 'Agency' && (
        <View style={styles.agencyAthletesSection}>
          <Text style={styles.agencyAthletesTitle}>Our Athletes</Text>
          
          <View style={styles.emptyAthletesContainer}>
            <Users size={32} color="#D1D5DB" />
            <Text style={styles.emptyAthletesTitle}>No athletes added yet</Text>
            <Text style={styles.emptyAthletesText}>
              This agency hasn't added any athlete profiles yet
            </Text>
          </View>
        </View>
      )}
    </>
  );

  const renderAboutSection = () => (
    <View style={styles.tabContent}>
      {/* Bio Section */}
      <View style={styles.aboutSection}>
        <Text style={styles.aboutTitle}>About</Text>
        
        <Text style={styles.bioText}>
          {userProfile?.bio || 'This user hasn\'t added a bio yet.'}
        </Text>
        
        <View style={styles.detailsGrid}>
          {userProfile?.coach && (
            <View style={styles.detailItem}>
              <Trophy size={16} color="#6B7280" />
              <Text style={styles.detailText}>Coach: {userProfile.coach}</Text>
            </View>
          )}
          
          {userProfile?.website && (
            <View style={styles.detailItem}>
              <Award size={16} color="#6B7280" />
              <Text style={styles.detailText}>{userProfile.website}</Text>
            </View>
          )}
        </View>

        {/* Athlete Metrics Section - Only for Athletes */}
        {userProfile?.position === 'Athlete' && (
          <View style={styles.metricsSection}>
            <Text style={styles.metricsTitle}>Athlete Metrics</Text>
            
            <View style={styles.metricsGrid}>
              {userProfile?.height && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Height</Text>
                  <Text style={styles.metricValue}>{userProfile.height}</Text>
                </View>
              )}
              
              {userProfile?.weight && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Weight</Text>
                  <Text style={styles.metricValue}>{userProfile.weight}</Text>
                </View>
              )}
              
              {userProfile?.birth_date && calculateAge(userProfile.birth_date) !== null && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Age</Text>
                  <Text style={styles.metricValue}>{calculateAge(userProfile.birth_date)} years old</Text>
                </View>
              )}
            </View>
            
            {!userProfile?.height && !userProfile?.weight && calculateAge(userProfile?.birth_date || '') === null && (
              <View style={styles.emptyMetricsContainer}>
                <Text style={styles.emptyMetricsText}>
                  No athlete metrics available
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Experience Section - Only for Athletes, Coaches, and Academies */}
      {(userProfile?.position === 'Athlete' || userProfile?.position === 'Coach' || userProfile?.position === 'Academy') && (
        <View style={styles.experienceSection}>
          <Text style={styles.experienceTitle}>Experience</Text>
          
          {experiences.length > 0 ? (
            <View style={styles.experiencesList}>
              {experiences.map((experience) => (
                <View key={experience.id} style={styles.experienceItem}>
                  <View style={styles.experienceHeader}>
                    <Text style={styles.experienceOrganization}>{experience.organization}</Text>
                    <Text style={styles.experienceTime}>
                      {experience.time_from} - {experience.time_to}
                    </Text>
                  </View>
                  <Text style={styles.experienceRole}>{experience.role}</Text>
                  <Text style={styles.experienceSport}>{experience.sport}</Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyExperienceContainer}>
              <Text style={styles.emptyExperienceText}>
                No experience information available
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );

  const renderPostsSection = () => (
    <View style={styles.tabContent}>
      <View style={styles.postsHeader}>
        <Text style={styles.sectionTitle}>Posts</Text>
        <Text style={styles.postsCount}>{userPosts.length} posts</Text>
      </View>
      
      {postsLoading && !postsRefreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading posts...</Text>
        </View>
      ) : postsError ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load posts</Text>
          <Text style={styles.errorSubtext}>{postsError}</Text>
        </View>
      ) : userPosts.length > 0 ? (
        <ScrollView 
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={postsRefreshing}
              onRefresh={refreshPostsData}
              colors={['#3B82F6']}
              tintColor="#3B82F6"
            />
          }
        >
          {userPosts.map(renderPost)}
        </ScrollView>
      ) : (
        <View style={styles.noPostsContainer}>
          <Text style={styles.noPostsText}>No posts yet</Text>
          <Text style={styles.noPostsSubtext}>
            This user hasn't shared any posts yet.
          </Text>
        </View>
      )}
    </View>
  );

  // If this is the current user's profile, redirect to the main profile tab
  if (currentUserId && id === currentUserId) {
    router.replace('/(tabs)/profile');
    return null;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <ArrowLeft size={24} color="#374151" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !userProfile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <ArrowLeft size={24} color="#374151" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load profile</Text>
          <Text style={styles.errorSubtext}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadUserProfile}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleConnectionPress = (connectionId: string) => {
    setShowConnectionsModal(false);
    router.push(`/profile/${connectionId}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <ArrowLeft size={24} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {userProfile?.username ? `@${userProfile.username}` : userProfile?.name}
        </Text>
      </View>
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Cover and Profile Section */}
        <View style={styles.profileHeader}>
          <Image source={{ uri: userProfile.cover_image_url }} style={styles.coverImage} />
          
          <View style={styles.profileInfo}>
            <Image source={{ uri: userProfile.avatar_url }} style={styles.avatar} />
            
            <View style={styles.userDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{userProfile.name}</Text>
                {userProfile.verified && (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                )}
              </View>
              
              {/* Account Type */}
              {userProfile.position && (
                <View style={styles.accountTypeLocationRow}>
                  <Text style={styles.accountType}>{userProfile.position}</Text>
                  {/* Location */}
                  {userProfile?.location && (
                    <View style={styles.locationContainer}>
                      <MapPin size={14} color="#6B7280" />
                      <Text style={styles.locationText}>{userProfile.location}</Text>
                    </View>
                  )}
                </View>
              )}
              
              {/* Connections Count */}
              <TouchableOpacity style={styles.connectionsContainer} onPress={handleConnectionsPress}>
                <Text style={styles.connectionsText}>
                  {userProfile.followers_count || 0} connections
                </Text>
              </TouchableOpacity>
              
              {/* Sports Tags */}
              {userProfile.sports && userProfile.sports.length > 0 && (
                <View style={styles.headerSportTags}>
                  {userProfile.sports.map((sport, index) => (
                    <View key={`${sport}-${index}`} style={styles.sportTag}>
                      <Text style={styles.sportTagText}>{sport}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
            
            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              {isConnected ? (
                <TouchableOpacity style={styles.messageButton} onPress={handleMessage}>
                  <MessageSquare size={16} color="#3B82F6" />
                  <Text style={styles.messageButtonText}>Message</Text>
                </TouchableOpacity>
              ) : connectionRequestSent ? (
                <TouchableOpacity style={styles.requestedButton} disabled>
                  <Text style={styles.requestedButtonText}>
                    {isRequester ? 'Requested' : 'Respond'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={[styles.connectButton, isLoadingConnection && styles.connectButtonDisabled]} 
                  onPress={handleConnect}
                  disabled={isLoadingConnection}
                >
                  <UserPlus size={16} color="#FFFFFF" />
                  <Text style={styles.connectButtonText}>
                    {isLoadingConnection ? 'Sending...' : 'Connect'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabNavigation}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'about' && styles.activeTabButton]}
            onPress={() => setActiveTab('about')}
          >
            <View style={styles.tabContentContainer}>
              <User size={20} color={activeTab === 'about' ? '#3B82F6' : '#6B7280'} />
              <Text style={[styles.tabButtonText, activeTab === 'about' && styles.activeTabButtonText]}>
                About
              </Text>
            </View>
          </TouchableOpacity>
          
          {userProfile?.position === 'Athlete' && (
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'stats' && styles.activeTabButton]}
              onPress={() => setActiveTab('stats')}
            >
              <View style={styles.tabContentContainer}>
                <Trophy size={20} color={activeTab === 'stats' ? '#3B82F6' : '#6B7280'} />
                <Text style={[styles.tabButtonText, activeTab === 'stats' && styles.activeTabButtonText]}>
                  Stats
                </Text>
              </View>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'posts' && styles.activeTabButton]}
            onPress={() => setActiveTab('posts')}
          >
            <View style={styles.tabContentContainer}>
              <Grid size={20} color={activeTab === 'posts' ? '#3B82F6' : '#6B7280'} />
              <Text style={[styles.tabButtonText, activeTab === 'posts' && styles.activeTabButtonText]}>
                Posts
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        {activeTab === 'about' ? renderAboutSection() : 
         activeTab === 'posts' ? renderPostsSection() : 
         renderStatsSection()}
      </ScrollView>

      {/* Connections Modal */}
      <Modal
        visible={showConnectionsModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowConnectionsModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Connections</Text>
            <TouchableOpacity 
              style={styles.modalCloseButton}
              onPress={() => setShowConnectionsModal(false)}
            >
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.connectionsList} showsVerticalScrollIndicator={false}>
            {loadingConnections ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={styles.loadingText}>Loading connections...</Text>
              </View>
            ) : connections.length > 0 ? (
              connections.map((connection) => (
                <TouchableOpacity
                  key={connection.unique_key || `${connection.connection_id}-${connection.id}`}
                  style={styles.connectionItem}
                  onPress={() => handleConnectionPress(connection.id)}
                >
                  <View style={styles.connectionAvatarContainer}>
                    <Image source={{ uri: connection.avatar_url }} style={styles.connectionAvatar} />
                    {connection.verified && (
                      <View style={styles.connectionVerifiedBadge}>
                        <Award size={12} color="#FFFFFF" />
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.connectionInfo}>
                    <View style={styles.connectionNameRow}>
                      <Text style={styles.connectionName}>{connection.name}</Text>
                      {connection.verified && (
                        <View style={styles.connectionVerifiedIndicator}>
                          <Text style={styles.connectionVerifiedText}>✓</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.connectionSport}>{connection.sport}</Text>
                    {connection.position && (
                      <Text style={styles.connectionPosition}>{connection.position}</Text>
                    )}
                    {connection.location && (
                      <View style={styles.connectionLocationRow}>
                        <MapPin size={12} color="#6B7280" />
                        <Text style={styles.connectionLocationText}>{connection.location}</Text>
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.connectionActions}>
                    <TouchableOpacity 
                      style={styles.viewConnectionButton}
                      onPress={() => handleConnectionPress(connection.id)}
                    >
                      <Text style={styles.viewConnectionText}>View</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyConnectionsContainer}>
                <Users size={48} color="#D1D5DB" />
                <Text style={styles.emptyConnectionsTitle}>No connections yet</Text>
                <Text style={styles.emptyConnectionsText}>
                  This user hasn't connected with anyone yet
                </Text>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  profileHeader: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  coverImage: {
    width: '100%',
    height: 140,
  },
  profileInfo: {
    padding: 20,
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    position: 'absolute',
    top: -50,
    left: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  userDetails: {
    marginTop: 60,
    marginBottom: 20,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  name: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: '#111827',
    marginRight: 8,
  },
  verifiedBadge: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  accountType: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  accountTypeLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  locationText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  headerSportTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  sportTag: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sportTagText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  connectionsContainer: {
    marginBottom: 8,
  },
  connectionsText: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#3B82F6',
  },
  sportsSection: {
    marginBottom: 12,
  },
  sportsSectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sportsTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  noSportsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  sportsSection: {
    marginBottom: 12,
  },
  sportsSectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sportsTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  connectionsContainer: {
    marginBottom: 8,
  },
  connectionsText: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#3B82F6',
  },
  actionButtons: {
    position: 'absolute',
    top: 20,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  connectButtonDisabled: {
    opacity: 0.6,
    backgroundColor: '#93C5FD',
    shadowOpacity: 0,
    elevation: 0,
  },
  connectButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  messageButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  requestedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  requestedButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: {
    borderBottomColor: '#3B82F6',
  },
  tabContentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  activeTabButtonText: {
    color: '#3B82F6',
    fontFamily: 'Inter-SemiBold',
  },
  tabContent: {
    paddingBottom: 20,
  },
  aboutSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  aboutTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  bioText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 24,
    marginBottom: 20,
  },
  detailsGrid: {
    gap: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  metricsSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  metricsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  metricItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    minWidth: '45%',
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#1E293B',
  },
  emptyMetricsContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyMetricsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  experienceSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  experienceTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  experiencesList: {
    gap: 16,
  },
  experienceItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  experienceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  experienceOrganization: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#1E293B',
    flex: 1,
    marginRight: 12,
  },
  experienceTime: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#64748B',
  },
  experienceRole: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 4,
  },
  experienceSport: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#64748B',
  },
  emptyExperienceContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyExperienceText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  agencyAthletesSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  agencyAthletesTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  emptyAthletesContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyAthletesTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyAthletesText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  athletesGrid: {
    gap: 12,
  },
  athleteDisplayCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
  },
  athleteDisplayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  athleteDisplayAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  athleteDisplayInfo: {
    flex: 1,
  },
  athleteDisplayNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  athleteDisplayName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  athleteDisplayVerified: {
    color: '#3B82F6',
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  athleteDisplaySport: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 2,
  },
  athleteDisplayLinked: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#10B981',
  },
  athleteDisplayDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
    marginBottom: 12,
  },
  athleteProfileLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  athleteProfileLinkText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  statsSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  customStatsContainer: {
    marginBottom: 24,
  },
  customStatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  customStatInfo: {
    flex: 1,
  },
  customStatName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 4,
  },
  customStatUrl: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  customStatIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyStatsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 24,
  },
  emptyStatsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyStatsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  postsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  postsCount: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  noPostsContainer: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    alignItems: 'center',
  },
  noPostsText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
  },
  noPostsSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
  },
  postCard: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
    paddingVertical: 16,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  postAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  postAuthorInfo: {
    flex: 1,
  },
  postNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  postAuthorName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  postAuthorTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 2,
  },
  postMoreButton: {
    padding: 4,
  },
  postContent: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 22,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  postMediaContainer: {
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 200,
    marginBottom: 8,
  },
  postStats: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  postStatsText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  postActions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 12,
  },
  postActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 6,
  },
  likedButton: {
    backgroundColor: '#FEF2F2',
  },
  postActionText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginLeft: 6,
  },
  likedText: {
    color: '#EF4444',
  },
  postTypeBadgeContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  postTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  postTypeBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  modalCloseButton: {
    padding: 8,
  },
  connectionsList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  connectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  connectionAvatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  connectionAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  connectionVerifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  connectionInfo: {
    flex: 1,
  },
  connectionNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  connectionName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  connectionVerifiedIndicator: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectionVerifiedText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  connectionSport: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 2,
  },
  connectionPosition: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    marginBottom: 2,
  },
  connectionLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  connectionLocationText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  connectionActions: {
    marginLeft: 12,
  },
  viewConnectionButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  viewConnectionText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#374151',
  },
  emptyConnectionsContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyConnectionsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyConnectionsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});