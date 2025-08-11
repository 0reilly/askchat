import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { RootStackParamList } from '../../App';
import OnboardingModal from '../components/OnboardingModal';

type SettingsScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Settings'>;

const SettingsScreen: React.FC = () => {
  const { user, logout, isPremiumUser } = useAuth();
  const { theme, setTheme, toggleTheme } = useTheme();
  const navigation = useNavigation<SettingsScreenNavigationProp>();
  const [showOnboarding, setShowOnboarding] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: async () => { await logout(); navigation.reset({ index: 0, routes: [{ name: 'Login' }] }); } },
      ]
    );
  };

  const handleUpgradeToPremium = () => {
    setShowOnboarding(true);
  };

  const handleManageSubscription = () => {
    Alert.alert(
      'Manage Subscription',
      'This will open the subscription management page. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Continue', onPress: () => {
          // TODO: Implement subscription management flow
          Alert.alert('Coming Soon', 'Subscription management will be available soon!');
        }},
      ]
    );
  };

  const renderSettingItem = (
    icon: string,
    title: string,
    subtitle?: string,
    onPress?: () => void,
    showArrow: boolean = true,
    isFirst: boolean = false,
    isLast: boolean = false
  ) => (
    <TouchableOpacity
      style={[
        styles.settingItem,
        {
          backgroundColor: theme === 'dark' ? '#1c1c1e' : '#ffffff',
          borderTopWidth: isFirst ? 0 : 0.5,
          borderTopColor: theme === 'dark' ? '#3a3a3c' : '#c6c6c8',
          borderTopLeftRadius: isFirst ? 10 : 0,
          borderTopRightRadius: isFirst ? 10 : 0,
          borderBottomLeftRadius: isLast ? 10 : 0,
          borderBottomRightRadius: isLast ? 10 : 0,
        }
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
    >
      <View style={styles.settingItemLeft}>
        <Ionicons
          name={icon as any}
          size={22}
          color={theme === 'dark' ? '#007AFF' : '#007AFF'}
        />
        <View style={styles.settingItemContent}>
          <Text style={[
            styles.settingItemTitle,
            { color: theme === 'dark' ? '#ffffff' : '#000000' }
          ]}>
            {title}
          </Text>
          {subtitle && (
            <Text style={[
              styles.settingItemSubtitle,
              { color: theme === 'dark' ? '#8e8e93' : '#8e8e93' }
            ]}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      {showArrow && (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={theme === 'dark' ? '#8e8e93' : '#c6c6c8'}
        />
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme === 'dark' ? '#000000' : '#f2f2f7' }]}>
      <View style={[styles.header, { backgroundColor: theme === 'dark' ? '#1c1c1e' : '#ffffff', borderBottomColor: theme === 'dark' ? '#3a3a3c' : '#c6c6c8' }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={theme === 'dark' ? '#007AFF' : '#007AFF'}
          />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme === 'dark' ? '#ffffff' : '#000000' }]}>
          Settings
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme === 'dark' ? '#8e8e93' : '#6d6d70' }]}>
            ACCOUNT
          </Text>
          <View style={styles.sectionContent}>
            {renderSettingItem(
              'person-outline',
              'Email',
              user?.email,
              undefined,
              false,
              true,
              false
            )}
            {renderSettingItem(
              'shield-checkmark-outline',
              'Subscription',
              isPremiumUser() ? 'Premium' : 'Free',
              isPremiumUser() ? handleManageSubscription : handleUpgradeToPremium,
              true,
              false,
              true
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme === 'dark' ? '#8e8e93' : '#6d6d70' }]}>
            APPEARANCE
          </Text>
          <View style={styles.sectionContent}>
            {renderSettingItem(
              'moon-outline',
              'Theme',
              theme === 'dark' ? 'Dark Mode' : theme === 'light' ? 'Light Mode' : 'System Default',
              () => {
                const themes: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system'];
                const currentIndex = themes.indexOf(theme);
                const nextTheme = themes[(currentIndex + 1) % themes.length];
                setTheme(nextTheme);
              },
              true,
              true,
              true
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme === 'dark' ? '#8e8e93' : '#6d6d70' }]}>
            SUPPORT
          </Text>
          <View style={styles.sectionContent}>
            {renderSettingItem(
              'help-circle-outline',
              'Help & Support',
              'Get help with AskChat',
              () => Alert.alert('Help', 'Support will be available soon!'),
              true,
              true,
              false
            )}
            {renderSettingItem(
              'document-text-outline',
              'Privacy Policy',
              'Read our privacy policy',
              () => Alert.alert('Privacy Policy', 'Privacy policy will be available soon!'),
              true,
              false,
              false
            )}
            {renderSettingItem(
              'document-text-outline',
              'Terms of Service',
              'Read our terms of service',
              () => Alert.alert('Terms of Service', 'Terms of service will be available soon!'),
              true,
              false,
              true
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme === 'dark' ? '#8e8e93' : '#6d6d70' }]}>
            ABOUT
          </Text>
          <View style={styles.sectionContent}>
            {renderSettingItem(
              'information-circle-outline',
              'Version',
              '1.0.0',
              undefined,
              false,
              true,
              true
            )}
          </View>
        </View>

        <View style={[styles.sectionContent, { marginTop: 20 }]}>
          <TouchableOpacity
            style={[
              styles.settingItem,
              {
                backgroundColor: theme === 'dark' ? '#1c1c1e' : '#ffffff',
                borderTopLeftRadius: 10,
                borderTopRightRadius: 10,
                borderBottomLeftRadius: 10,
                borderBottomRightRadius: 10,
              }
            ]}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <View style={styles.settingItemLeft}>
              <Ionicons
                name="log-out-outline"
                size={22}
                color="#ff3b30"
              />
              <View style={styles.settingItemContent}>
                <Text style={[
                  styles.settingItemTitle,
                  { color: '#ff3b30' }
                ]}>
                  Logout
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Onboarding Modal */}
      <OnboardingModal
        isVisible={showOnboarding}
        onClose={() => setShowOnboarding(false)}
        onSkip={() => setShowOnboarding(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#c6c6c8',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  section: {
    marginTop: 35,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '400',
    marginBottom: 10,
    paddingHorizontal: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionContent: {
    paddingHorizontal: 16,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 44,
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingItemContent: {
    marginLeft: 12,
    flex: 1,
  },
  settingItemTitle: {
    fontSize: 17,
    fontWeight: '400',
  },
  settingItemSubtitle: {
    fontSize: 15,
    marginTop: 2,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 16,
    marginTop: 35,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#ff3b30',
    minHeight: 44,
  },
  logoutButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default SettingsScreen; 