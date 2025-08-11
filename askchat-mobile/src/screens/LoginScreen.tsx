import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../App';

type LoginScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Login'>;

const LoginScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  
  const { login, register, user, isLoading: authLoading } = useAuth();
  const { isDark } = useTheme();
  const navigation = useNavigation<LoginScreenNavigationProp>();

  useEffect(() => {
    if (user && !authLoading) {
      navigation.replace('Main');
    }
  }, [user, authLoading, navigation]);

  const handleSubmit = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      const result = isLogin 
        ? await login(email, password)
        : await register(email, password);

      if (!result.success) {
        Alert.alert('Error', result.message || 'Authentication failed');
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <View style={[styles.container, { backgroundColor: isDark ? '#1c1c1e' : '#f7f7fb' }]}>
        <Text style={[styles.loadingText, { color: isDark ? '#fff' : '#000' }]}>
          Loading...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#1c1c1e' : '#f7f7fb' }]}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <LinearGradient
            colors={isDark ? ['#1c1c1e', '#131416'] : ['#f7f7fb', '#f7f7fb']}
            style={styles.gradient}
          >
            <View style={styles.content}>
              <Text style={[styles.title, { color: isDark ? '#fff' : '#000' }]}>
                AskChat
              </Text>
              <Text style={[styles.subtitle, { color: isDark ? '#ccc' : '#666' }]}>
                {isLogin ? 'Welcome back!' : 'Create your account'}
              </Text>

              <View style={styles.form}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: isDark ? '#333' : '#f1f5f9',
                      color: isDark ? '#fff' : '#000',
                      borderColor: isDark ? '#555' : '#e2e8f0',
                    }
                  ]}
                  placeholder="Email"
                  placeholderTextColor={isDark ? '#999' : '#666'}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: isDark ? '#333' : '#f1f5f9',
                      color: isDark ? '#fff' : '#000',
                      borderColor: isDark ? '#555' : '#e2e8f0',
                    }
                  ]}
                  placeholder="Password"
                  placeholderTextColor={isDark ? '#999' : '#666'}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                />

                <TouchableOpacity
                  style={[
                    styles.button,
                    {
                      backgroundColor: isDark ? '#3b82f6' : '#2563eb',
                      opacity: isLoading ? 0.7 : 1,
                    }
                  ]}
                  onPress={handleSubmit}
                  disabled={isLoading}
                >
                  <Text style={styles.buttonText}>
                    {isLoading ? 'Loading...' : (isLogin ? 'Login' : 'Register')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.switchButton}
                  onPress={() => setIsLogin(!isLogin)}
                >
                  <Text style={[styles.switchText, { color: isDark ? '#3b82f6' : '#2563eb' }]}>
                    {isLogin ? "Don't have an account? Register" : 'Already have an account? Login'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  gradient: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
  },
  form: {
    width: '100%',
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    fontSize: 16,
  },
  button: {
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  switchButton: {
    marginTop: 24,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 14,
    fontWeight: '500',
  },
  loadingText: {
    fontSize: 18,
    textAlign: 'center',
  },
});

export default LoginScreen; 