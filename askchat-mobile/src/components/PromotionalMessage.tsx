import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PromotionalMessage as PromotionalMessageType } from '../types';
import { useTheme } from '../context/ThemeContext';

interface PromotionalMessageProps {
  promotionalData: PromotionalMessageType;
  onUpgrade: () => void;
}

const PromotionalMessage: React.FC<PromotionalMessageProps> = ({ promotionalData, onUpgrade }) => {
  const { isDark } = useTheme();

  // Add debugging
  console.log('[PromotionalMessage] Rendering promotional message:', promotionalData);

  const handleUpgrade = () => {
    console.log('[PromotionalMessage] Upgrade button clicked');
    onUpgrade();
  };



  return (
    <View style={[styles.container, isDark && styles.containerDark]}>
      {/* Message */}
      <View style={styles.messageContainer}>
        <Text style={[styles.message, isDark && styles.messageDark]}>
          {promotionalData.message}
        </Text>
        <View style={styles.premiumIndicator}>
          <Ionicons name="diamond" size={12} color={isDark ? '#60A5FA' : '#3B82F6'} />
        </View>
      </View>

      {/* Features - Show only first 3 */}
      <View style={styles.featuresContainer}>
        {promotionalData.features.slice(0, 3).map((feature, index) => (
          <View key={index} style={styles.featureItem}>
            <Ionicons 
              name="checkmark-circle" 
              size={14} 
              color={isDark ? '#10B981' : '#059669'} 
              style={styles.featureIcon}
            />
            <Text style={[styles.featureText, isDark && styles.featureTextDark]}>
              {feature}
            </Text>
          </View>
        ))}
      </View>

      {/* CTA Button */}
      <TouchableOpacity 
        style={[styles.upgradeButton, isDark && styles.upgradeButtonDark]} 
        onPress={handleUpgrade}
      >
        <Text style={[styles.upgradeButtonText, isDark && styles.upgradeButtonTextDark]}>
          {promotionalData.ctaText}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    borderRadius: 16,
    padding: 20,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  containerDark: {
    backgroundColor: 'rgba(96, 165, 250, 0.1)',
    borderColor: 'rgba(96, 165, 250, 0.3)',
  },

  messageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  message: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    flex: 1,
  },
  premiumIndicator: {
    marginLeft: 8,
    marginTop: 2,
  },
  messageDark: {
    color: '#D1D5DB',
  },
  featuresContainer: {
    marginBottom: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  featureIcon: {
    marginRight: 8,
  },
  featureText: {
    fontSize: 14,
    color: '#4B5563',
    marginLeft: 8,
  },
  featureTextDark: {
    color: '#9CA3AF',
  },
  upgradeButton: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    marginTop: 12,
  },
  upgradeButtonDark: {
    backgroundColor: 'rgba(96, 165, 250, 0.15)',
    borderColor: 'rgba(96, 165, 250, 0.4)',
  },
  upgradeButtonText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
  upgradeButtonTextDark: {
    color: '#60A5FA',
  },
});

export default PromotionalMessage;
