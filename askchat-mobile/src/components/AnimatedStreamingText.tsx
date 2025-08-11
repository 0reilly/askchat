import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface AnimatedStreamingTextProps {
  text: string;
  isStreaming?: boolean;
  style?: any;
  chunkDelay?: number;
}

const AnimatedStreamingText: React.FC<AnimatedStreamingTextProps> = ({
  text,
  isStreaming = false,
  style,
  chunkDelay = 20, // Delay between each character in milliseconds
}) => {
  const { isDark } = useTheme();
  const [displayedText, setDisplayedText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lastTextLength, setLastTextLength] = useState(0);
  const [chunkStartIndex, setChunkStartIndex] = useState(0);
  
  // Animation values for each new chunk
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const translateYAnim = useRef(new Animated.Value(3)).current;
  
  // Cursor animation
  const cursorOpacity = useRef(new Animated.Value(1)).current;

  // When new text arrives, start animation from the last position
  useEffect(() => {
    if (text !== displayedText) {
      setDisplayedText(text);
      
      // If this is the first chunk, start from 0
      if (lastTextLength === 0) {
        setCurrentIndex(0);
        setChunkStartIndex(0);
      } else {
        // Continue from where we left off, but ensure we don't go backwards
        // Also ensure we preserve spaces properly
        const newIndex = Math.max(currentIndex, lastTextLength);
        setCurrentIndex(newIndex);
        setChunkStartIndex(lastTextLength);
      }
      
      setLastTextLength(text.length);
    }
  }, [text]);

  // Character-by-character reveal animation with word-aware chunking
  useEffect(() => {
    if (!isStreaming || currentIndex >= text.length) return;

    // Animate faster through spaces and punctuation for more natural flow
    const currentChar = text[currentIndex];
    const isSpace = currentChar === ' ';
    const isPunctuation = /[.,!?;:]/.test(currentChar);
    const delay = isSpace ? chunkDelay / 3 : isPunctuation ? chunkDelay * 1.5 : chunkDelay;

    const timer = setTimeout(() => {
      setCurrentIndex(prev => prev + 1);
    }, delay);

    return () => clearTimeout(timer);
  }, [currentIndex, text.length, isStreaming, chunkDelay]);

  // Cursor blinking animation
  useEffect(() => {
    if (isStreaming) {
      const blinkAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(cursorOpacity, {
            toValue: 0.3,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(cursorOpacity, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
      blinkAnimation.start();
      
      return () => blinkAnimation.stop();
    }
  }, [isStreaming]);

  // Split text into visible and hidden parts
  const visibleText = text.slice(0, currentIndex);
  const hiddenText = text.slice(currentIndex);

  return (
    <View>
      <Text style={style}>
        {/* Already visible text */}
        <Text>{visibleText}</Text>
        
        {/* Currently animating character with glow effect */}
        {isStreaming && currentIndex < text.length && (
          <Text
            style={[
              style,
              {
                textShadowColor: isDark ? 'rgba(147, 197, 253, 0.3)' : 'rgba(59, 130, 246, 0.3)',
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 4,
              },
            ]}
          >
            {text[currentIndex]}
          </Text>
        )}
        
        {/* Blinking cursor when streaming */}
        {isStreaming && (
          <Animated.Text
            style={[
              styles.cursor,
              {
                opacity: cursorOpacity,
                color: isDark ? '#93c5fd' : '#3b82f6',
                textShadowColor: isDark ? 'rgba(147, 197, 253, 0.6)' : 'rgba(59, 130, 246, 0.6)',
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 8,
              },
            ]}
          >
            ▋
          </Animated.Text>
        )}
      </Text>
    </View>
  );
};

// For individual chunks of text that arrive
export const AnimatedTextChunk: React.FC<{
  children: string;
  delay?: number;
}> = ({ children, delay = 0 }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(2)).current;
  const scaleAnim = useRef(new Animated.Value(0.98)).current;

  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(translateYAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }, delay);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.Text
      style={{
        opacity: fadeAnim,
        transform: [
          { translateY: translateYAnim },
          { scale: scaleAnim },
        ],
      }}
    >
      {children}
    </Animated.Text>
  );
};

const styles = StyleSheet.create({
  cursor: {
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 1,
  },
});

export default AnimatedStreamingText;