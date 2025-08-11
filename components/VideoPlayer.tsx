import React, { useState, useRef, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions, Text, Platform, Modal, Alert } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Maximize, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface VideoPlayerProps {
  uri: string;
  style?: any;
  showControls?: boolean;
  autoPlay?: boolean;
  loop?: boolean;
}

export default function VideoPlayer({ 
  uri, 
  style, 
  showControls = false, 
  autoPlay = true, 
  loop = true 
}: VideoPlayerProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Create video player
  const player = useVideoPlayer(uri, (player) => {
    player.loop = loop;
    player.muted = false; // Allow sound
    
    // Set up event listeners
    player.addListener('statusChange', (status) => {
      console.log('Video status changed:', status);
      setIsLoading(status.isLoaded === false);
      
      if (status.error) {
        console.error('Video error:', status.error);
        setHasError(true);
      }
    });

    if (autoPlay) {
      player.play();
    }
  });

  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleVideoPress = () => {
    if (showControls) {
      // Toggle play/pause when controls are enabled
      try {
        if (player.playing) {
          player.pause();
        } else {
          player.play();
        }
      } catch (error) {
        console.error('Error toggling play/pause:', error);
      }
    }
  };

  const renderVideoPlayer = (isFullscreenMode = false) => (
    <TouchableOpacity 
      onPress={handleVideoPress}
      activeOpacity={1}
      style={isFullscreenMode ? styles.fullscreenVideoContainer : styles.videoContainer}
    >
      <VideoView
        player={player}
        style={styles.video}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />
      
      {/* Only show fullscreen button if controls are enabled */}
      {showControls && !isFullscreenMode && (
        <TouchableOpacity 
          style={styles.fullscreenButton}
          onPress={handleFullscreenToggle}
        >
          <Maximize size={20} color="#FFFFFF" />
        </TouchableOpacity>
      )}
      
      {/* Fullscreen exit button */}
      {isFullscreenMode && (
        <TouchableOpacity 
          style={styles.exitFullscreenButton}
          onPress={() => setIsFullscreen(false)}
        >
          <X size={24} color="#FFFFFF" />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  return (
    <>
      {/* Regular video player */}
      <View style={[styles.container, style]}>
        {renderVideoPlayer(false)}
      </View>

      {/* Fullscreen modal */}
      <Modal
        visible={isFullscreen}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsFullscreen(false)}
      >
        <SafeAreaView style={styles.fullscreenModal}>
          {renderVideoPlayer(true)}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000000',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  videoContainer: {
    width: '100%',
    height: 240,
    position: 'relative',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  fullscreenButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  exitFullscreenButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenModal: {
    flex: 1,
    backgroundColor: '#000000',
  },
  fullscreenVideoContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});