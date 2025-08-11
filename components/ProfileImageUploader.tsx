import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ActivityIndicator, Alert } from 'react-native';
import { Camera, Image as ImageIcon, Upload } from 'lucide-react-native';
import ImageUploadModal from './ImageUploadModal';
import { uploadProfileImage } from '@/lib/storage';
import { getCurrentUser, updateProfile } from '@/lib/supabase';

interface ProfileImageUploaderProps {
  type: 'avatar' | 'cover';
  currentImage: string;
  onImageUpdated: (newImageUrl: string) => void;
}

export default function ProfileImageUploader({ 
  type, 
  currentImage, 
  onImageUpdated 
}: ProfileImageUploaderProps) {
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  
  const handleImageSelected = async (imageUri: string, fileName?: string, mimeType?: string) => {
    try {
      setIsUploading(true);
      setUploadProgress(0);
      console.log(`Uploading ${type} image:`, imageUri);
      
      // Get current user
      const user = await getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Upload to Supabase Storage with progress tracking
      const uploadResult = await uploadProfileImage(
        {
          uri: imageUri,
          fileName: fileName || `${type}_${Date.now()}.jpg`,
          mimeType: mimeType,
        },
        user.id,
        type,
        {
          onProgress: (progress) => {
            setUploadProgress(progress);
          }
        }
      );

      console.log('Upload successful:', uploadResult);

      // Update the profile in the database
      const profileUpdate = type === 'avatar' 
        ? { avatar_url: uploadResult.url }
        : { cover_image_url: uploadResult.url };

      await updateProfile(profileUpdate);

      // Update the parent component with the new URL
      onImageUpdated(uploadResult.url);
      
      Alert.alert(
        'Success', 
        `Your ${type === 'avatar' ? 'profile picture' : 'cover image'} has been updated successfully!`
      );
    } catch (error) {
      console.error('Upload error:', error);
      
      let errorMessage = `Failed to upload ${type === 'avatar' ? 'profile picture' : 'cover image'}. Please try again.`;
      
      if (error instanceof Error) {
        if (error.message.includes('not authenticated')) {
          errorMessage = 'Please sign in to upload images.';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your connection and ensure Supabase is connected.';
        } else if (error.message.includes('Supabase')) {
          errorMessage = 'Database connection error. Please connect to Supabase first.';
        }
      }
      
      Alert.alert(
        'Upload Failed', 
        errorMessage
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleOpenUploadModal = () => {
    setShowUploadModal(true);
  };

  const renderUploadButton = () => {
    if (isUploading) {
      return (
        <View style={getUploadingContainerStyle(type)}>
          <ActivityIndicator size="small" color="#FFFFFF" />
          <Text style={getUploadingTextStyle(type)}>
            {uploadProgress < 80 ? 'Uploading...' : 'Processing...'}
          </Text>
          {type === 'cover' && (
            <Text style={styles.progressText}>{Math.round(uploadProgress)}%</Text>
          )}
        </View>
      );
    }

    return (
      <TouchableOpacity 
        style={getUploadButtonStyle(type)} 
        onPress={handleOpenUploadModal}
      >
        <Camera size={16} color="#FFFFFF" />
        <Text style={getUploadButtonTextStyle(type)}>
          {type === 'avatar' ? 'Change Photo' : 'Change Cover'}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <View style={type === 'avatar' ? styles.avatarContainer : styles.coverContainer}>
        <TouchableOpacity 
          style={type === 'avatar' ? styles.avatarImageContainer : styles.coverImageContainer}
          onPress={handleOpenUploadModal}
          activeOpacity={0.9}
        >
          <Image 
            source={{ uri: currentImage }}
            style={type === 'avatar' ? styles.avatarImage : styles.coverImage}
          />
          <View style={type === 'avatar' ? styles.avatarOverlay : styles.coverOverlay}>
            <Camera size={type === 'avatar' ? 16 : 20} color="#FFFFFF" />
            {type === 'cover' && <Text style={styles.overlayText}>Change Cover</Text>}
          </View>
        </TouchableOpacity>
        {renderUploadButton()}
      </View>

      <ImageUploadModal
        visible={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        onImageSelected={handleImageSelected}
        title={type === 'avatar' ? 'Update Profile Photo' : 'Update Cover Image'}
        type={type}
      />
    </>
  );
}

// Dynamic style functions
const getUploadButtonStyle = (type: 'avatar' | 'cover') => ({
  display: 'none',
});

const getUploadButtonTextStyle = (type: 'avatar' | 'cover') => ({
  color: '#FFFFFF',
  fontSize: type === 'avatar' ? 0 : 12,
  fontFamily: 'Inter-Medium',
});

const getUploadingContainerStyle = (type: 'avatar' | 'cover') => ({
  position: 'absolute' as const, 
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(59, 130, 246, 0.3)',
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  borderRadius: type === 'avatar' ? 45 : 12,
});

const getUploadingTextStyle = (type: 'avatar' | 'cover') => ({
  color: '#FFFFFF',
  fontSize: type === 'avatar' ? 0 : 12,
  fontFamily: 'Inter-Medium',
});

const styles = StyleSheet.create({
  avatarContainer: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  avatarImageContainer: {
    width: '100%',
    height: '100%',
    borderRadius: 50,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  coverContainer: {
    position: 'relative',
    width: '100%',
    height: 120,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  coverImageContainer: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  coverImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  avatarOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#3B82F6',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  coverOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  overlayText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  progressText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#FFFFFF',
    marginTop: 4,
  },
});