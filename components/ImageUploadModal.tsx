import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity, 
  Modal,
  StyleSheet,
  Alert,
  Platform,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Image as ImageIcon, X, Upload, FileImage, Smartphone } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { MediaTypeOptions } from 'expo-image-picker';

interface ImageUploadModalProps {
  visible: boolean;
  onClose: () => void;
  onImageSelected: (imageUri: string, fileName?: string, mimeType?: string) => Promise<void>;
  title?: string;
  type: 'avatar' | 'cover';
}

export default function ImageUploadModal({ 
  visible, 
  onClose, 
  onImageSelected,
  title = 'Upload Image',
  type
}: ImageUploadModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');

  const requestPermissions = async () => {
    try {
      console.log('Requesting media library permissions...');
      
      // For web, permissions are handled differently
      if (Platform.OS === 'web') {
        return true;
      }

      // Request media library permissions
      const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      console.log('Media library permission status:', mediaStatus);
      
      if (mediaStatus !== 'granted') {
        Alert.alert(
          'Permission Required',
          'We need access to your photo library to upload images. Please enable this in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Try Again', 
              onPress: async () => {
                await ImagePicker.requestMediaLibraryPermissionsAsync();
              }
            }
          ]
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('Permission request error:', error);
      Alert.alert('Error', 'Failed to request permissions. Please try again.');
      return false;
    }
  };

  const requestCameraPermissions = async () => {
    try {
      console.log('Requesting camera permissions...');
      
      if (Platform.OS === 'web') {
        Alert.alert('Not Available', 'Camera is not available on web platform. Please use the photo library option instead.');
        return false;
      }

      // Request camera permissions
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      console.log('Camera permission status:', cameraStatus);
      
      if (cameraStatus !== 'granted') {
        Alert.alert(
          'Camera Permission Required',
          'We need access to your camera to take photos. Please enable this in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Try Again', 
              onPress: async () => {
                await ImagePicker.requestCameraPermissionsAsync();
              }
            }
          ]
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('Camera permission request error:', error);
      Alert.alert('Error', 'Failed to request camera permissions. Please try again.');
      return false;
    }
  };

  const handleImagePicker = async () => {
    console.log('Starting image picker...');
    
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      console.log('Permission denied for image picker');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Opening photo library...');
    
    try {
      console.log('Launching image library...');
      
      // Create options object with platform-specific handling
      const options: any = {
        mediaTypes: Platform.OS === 'web' ? 'Images' : MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: type === 'avatar' ? [1, 1] : [16, 9],
        quality: 0.8,
        allowsMultipleSelection: false,
        exif: false,
        base64: false,
      };

      // Add presentation style only on native platforms
      if (Platform.OS !== 'web') {
        options.presentationStyle = ImagePicker.UIImagePickerPresentationStyle.AUTOMATIC;
      }
      
      const result = await ImagePicker.launchImageLibraryAsync(options);

      console.log('Image picker result:', result);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('Selected asset:', asset);
        
        // Validate the asset
        if (!asset.uri) {
          throw new Error('No valid image URI received');
        }

        // Get file extension and handle HEIC/HEIF files
        let fileExtension = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
        let mimeType = asset.mimeType || 'image/jpeg';
        
        // Special handling for iOS HEIC/HEIF images
        if (fileExtension === 'heic' || fileExtension === 'heif' || 
            mimeType === 'image/heic' || mimeType === 'image/heif') {
          console.log('Detected HEIC/HEIF image, will be converted to JPG for compatibility');
          fileExtension = 'jpg';
          mimeType = 'image/jpeg';
        }
        
        const fileName = `${type}_${Date.now()}.${fileExtension}`;
        
        console.log('Image selected successfully:', { 
          uri: asset.uri, 
          fileName, 
          mimeType,
          width: asset.width,
          height: asset.height 
        });
        
        setLoadingMessage('Processing image...');
        
        // Small delay to show processing message
        setTimeout(async () => {
          try {
            await onImageSelected(asset.uri, fileName, mimeType);
            onClose();
          } catch (error) {
            console.error('Error processing selected image:', error);
            Alert.alert('Error', 'Failed to process the selected image. Please try again.');
          } finally {
            setIsLoading(false);
            setLoadingMessage('');
          }
        }, 500);
      } else {
        console.log('Image picker was canceled or no assets');
        setIsLoading(false);
        setLoadingMessage('');
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert(
        'Error', 
        'Failed to select image. Please try again or check your device permissions.',
        [
          { text: 'OK', style: 'default' }
        ]
      );
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleCamera = async () => {
    console.log('Starting camera...');
    
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'Camera is not available on web platform. Please use the photo library option instead.');
      return;
    }

    const hasCameraPermission = await requestCameraPermissions();
    if (!hasCameraPermission) {
      console.log('Camera permission denied');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Opening camera...');
    
    try {
      console.log('Launching camera...');
      
      // Create options object with platform-specific handling
      const options: any = {
        allowsEditing: true,
        aspect: type === 'avatar' ? [1, 1] : [16, 9],
        quality: 0.8,
        exif: false,
        base64: false,
      };

      // Add presentation style only on native platforms
      if (Platform.OS !== 'web') {
        options.presentationStyle = ImagePicker.UIImagePickerPresentationStyle.AUTOMATIC;
      }
      
      const result = await ImagePicker.launchCameraAsync(options);
      console.log('Camera result:', result);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('Camera capture asset:', asset);
        
        // Validate the asset
        if (!asset.uri) {
          throw new Error('No valid media URI received from camera');
        }

        // Get file extension and handle HEIC/HEIF files
        let fileExtension = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
        let mimeType = asset.mimeType || 'image/jpeg';
        
        // Special handling for iOS HEIC/HEIF images
        if (fileExtension === 'heic' || fileExtension === 'heif' || 
            mimeType === 'image/heic' || mimeType === 'image/heif') {
          console.log('Detected HEIC/HEIF image from camera, will be converted to JPG for compatibility');
          fileExtension = 'jpg';
          mimeType = 'image/jpeg';
        }
        
        const fileName = `${type}_${Date.now()}.${fileExtension}`;
        
        console.log('Camera capture successful:', { 
          uri: asset.uri, 
          fileName, 
          mimeType,
          width: asset.width,
          height: asset.height 
        });
        
        setLoadingMessage(`Processing image...`);
        
        // Small delay to show processing message
        setTimeout(async () => {
          try {
            await onImageSelected(asset.uri, fileName, mimeType);
            onClose();
          } catch (error) {
            console.error('Error processing captured image:', error);
            Alert.alert('Error', 'Failed to process the captured image. Please try again.');
          } finally {
            setIsLoading(false);
            setLoadingMessage('');
          }
        }, 500);
      } else {
        console.log('Camera was canceled or no assets');
        setIsLoading(false);
        setLoadingMessage('');
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert(
        'Error', 
        'Failed to capture image. Please try again or check your camera permissions.',
        [
          { text: 'OK', style: 'default' }
        ]
      );
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerTitleContainer}>
            <FileImage size={24} color="#3B82F6" style={styles.headerIcon} />
            <Text style={styles.headerTitle}>{title}</Text>
          </View>
          <TouchableOpacity 
            style={styles.closeButton} 
            onPress={onClose}
            disabled={isLoading}
          >
            <X size={22} color={isLoading ? "#9CA3AF" : "#6B7280"} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Text style={styles.subtitle}>Select a source for your {type === 'avatar' ? 'profile photo' : 'cover image'}</Text>

          <View style={styles.optionsContainer}>
            {Platform.OS !== 'web' && (
              <TouchableOpacity
                style={[styles.option, isLoading && styles.optionDisabled]}
                onPress={handleCamera}
                disabled={isLoading}
              >
                <View style={styles.optionIcon}>
                  <Camera size={32} color={isLoading ? "#9CA3AF" : "#3B82F6"} style={styles.optionIconInner} />
                </View>
                <Text style={[styles.optionTitle, isLoading && styles.disabledText]}>Take Photo</Text>
                <Text style={[styles.optionDescription, isLoading && styles.disabledText]}>
                  Take a new photo
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.option, isLoading && styles.optionDisabled]}
              onPress={handleImagePicker}
              disabled={isLoading}
            >
              <View style={styles.optionIcon}>
                <Smartphone size={32} color={isLoading ? "#9CA3AF" : "#10B981"} style={styles.optionIconInner} />
              </View>
              <Text style={[styles.optionTitle, isLoading && styles.disabledText]}>Device Gallery</Text>
              <Text style={[styles.optionDescription, isLoading && styles.disabledText]}>
                Choose a photo from your library
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoContainer}>
            <Upload size={20} color="#3B82F6" />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoText}>
                <Text style={styles.infoTextHighlight}>
                  {type === 'avatar' ? 'Profile photo' : 'Cover image'}
                </Text> will be visible to all users on your profile.
              </Text>
              <Text style={styles.infoSubtext}>
                Supported formats: JPG, PNG, HEIF/HEIC • Max size: {type === 'avatar' ? '10MB' : '10MB'}
              </Text>
            </View>
          </View>

          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>
                {loadingMessage || 'Processing...'}
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIcon: {
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  subtitle: {
    fontSize: 17,
    fontFamily: 'Inter-Medium',
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  optionsContainer: {
    gap: 16,
    marginBottom: 32,
  },
  option: {
    backgroundColor: '#F9FAFB',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionDisabled: {
    opacity: 0.5,
    backgroundColor: '#F3F4F6',
  },
  optionIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  optionIconInner: {
    opacity: 0.9,
  },
  optionTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 8,
  },
  optionDescription: {
    fontSize: 17,
    fontFamily: 'Inter-Medium',
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
  },
  disabledText: {
    color: '#9CA3AF',
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  infoTextContainer: {
    flex: 1,
  },
  infoText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#4B5563',
    lineHeight: 18,
    marginBottom: 8,
  },
  infoTextHighlight: {
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  infoSubtext: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginTop: 12,
  }
});