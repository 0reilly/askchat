import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { RootStackParamList } from '../../App';

type PaywallModalNavigationProp = StackNavigationProp<RootStackParamList, 'Premium'>;

interface PaywallModalProps {
  isVisible: boolean;
  onClose: () => void;
}

const PaywallModal: React.FC<PaywallModalProps> = ({ isVisible, onClose }) => {
  const { userUsage } = useAuth();
  const { isDark } = useTheme();
  const navigation = useNavigation<PaywallModalNavigationProp>();

  const handleUpgrade = () => {
    onClose();
    navigation.navigate('Premium');
  };

  const handleClose = () => {
    onClose();
  };

  const renderFeature = (icon: string, title: string, description: string) => (
    <View style={[styles.featureItem, isDark && styles.featureItemDark]}>
      <View style={[styles.featureIcon, isDark && styles.featureIconDark]}>
        <Ionicons name={icon as any} size={24} color={isDark ? '#60A5FA' : '#3B82F6'} />
      </View>
      <View style={styles.featureText}>
        <Text style={[styles.featureTitle, isDark && styles.featureTitleDark]}>{title}</Text>
        <Text style={[styles.featureDescription, isDark && styles.featureDescriptionDark]}>
          {description}
        </Text>
      </View>
    </View>
  );

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
        <LinearGradient
          colors={isDark ? ['#1F2937', '#111827'] : ['#F3F4F6', '#E5E7EB']}
          style={styles.gradient}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                <Ionicons 
                  name="close" 
                  size={24} 
                  color={isDark ? '#9CA3AF' : '#6B7280'} 
                />
              </TouchableOpacity>
            </View>

            {/* Main Content */}
            <View style={styles.content}>
              {/* Icon */}
              <View style={[styles.iconContainer, isDark && styles.iconContainerDark]}>
                <Ionicons name="star" size={48} color="#F59E0B" />
              </View>

              {/* Title */}
              <Text style={[styles.title, isDark && styles.titleDark]}>
                You've reached your limit!
              </Text>

              {/* Subtitle */}
              <Text style={[styles.subtitle, isDark && styles.subtitleDark]}>
                You've used {userUsage?.messagesUsed || 0} of your {userUsage?.messagesLimit || 10} free messages in this 12-hour period.
              </Text>

              {/* Features */}
              <View style={styles.featuresContainer}>
                <Text style={[styles.featuresTitle, isDark && styles.featuresTitleDark]}>
                  Upgrade to Premium and get:
                </Text>
                
                {renderFeature(
                  'infinite',
                  'Unlimited Messages',
                  'Send as many messages as you want, anytime'
                )}
                
                {renderFeature(
                  'search',
                  'Web Search',
                  'Get real-time information from the internet'
                )}
                
                {renderFeature(
                  'image',
                  'AI Image Generation',
                  'Create stunning images with AI'
                )}
                
                {renderFeature(
                  'flash',
                  'Advanced AI Models',
                  'Access to the most powerful AI models available'
                )}
                
                {renderFeature(
                  'document',
                  'File Upload',
                  'Upload and analyze documents, images, and PDFs'
                )}
                
                {renderFeature(
                  'shield-checkmark',
                  'Priority Support',
                  'Get help when you need it most'
                )}
              </View>

              {/* CTA Button */}
              <TouchableOpacity
                style={styles.upgradeButton}
                onPress={handleUpgrade}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#3B82F6', '#1D4ED8']}
                  style={styles.upgradeButtonGradient}
                >
                  <Text style={styles.upgradeButtonText}>Upgrade to Premium</Text>
                  <Ionicons name="arrow-forward" size={20} color="white" />
                </LinearGradient>
              </TouchableOpacity>

              {/* Skip for now */}
              <TouchableOpacity onPress={handleClose} style={styles.skipButton}>
                <Text style={[styles.skipButtonText, isDark && styles.skipButtonTextDark]}>
                  Maybe later
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </LinearGradient>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  containerDark: {
    backgroundColor: '#1F2937',
  },
  gradient: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  closeButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  iconContainerDark: {
    backgroundColor: '#451A03',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#111827',
    marginBottom: 12,
  },
  titleDark: {
    color: '#F9FAFB',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#6B7280',
    marginBottom: 32,
    lineHeight: 24,
  },
  subtitleDark: {
    color: '#9CA3AF',
  },
  featuresContainer: {
    width: '100%',
    marginBottom: 32,
  },
  featuresTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
    textAlign: 'center',
  },
  featuresTitleDark: {
    color: '#F9FAFB',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  featureItemDark: {
    backgroundColor: '#374151',
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featureIconDark: {
    backgroundColor: '#1E3A8A',
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  featureTitleDark: {
    color: '#F9FAFB',
  },
  featureDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  featureDescriptionDark: {
    color: '#9CA3AF',
  },
  upgradeButton: {
    width: '100%',
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  upgradeButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  upgradeButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: 'white',
    marginRight: 8,
  },
  skipButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  skipButtonText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  skipButtonTextDark: {
    color: '#9CA3AF',
  },
});

export default PaywallModal; 