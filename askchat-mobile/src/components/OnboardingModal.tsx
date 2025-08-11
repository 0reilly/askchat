import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
  Animated,
  Dimensions,
  Easing,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { purchasesService, SubscriptionProduct } from '../services/purchases';

const { width: screenWidth } = Dimensions.get('window');

interface OnboardingModalProps {
  isVisible: boolean;
  onClose: () => void;
  onSkip: () => void;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

interface Goal {
  id: string;
  label: string;
  icon: string;
}

interface Feature {
  icon: string;
  title: string;
  description: string;
  demo: string;
}

interface Testimonial {
  name: string;
  role: string;
  company: string;
  quote: string;
  results: string;
  avatar: string;
}

interface PromptSuggestion {
  category: string;
  icon: string;
  prompts: string[];
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: '1',
    question: 'What do you spend the most time on during your workday?',
    options: [
      'Reading and analyzing documents',
      'Writing emails and reports',
      'Research and finding information',
      'Creative work and brainstorming'
    ],
    correctAnswer: -1,
    explanation: 'Great choice! AI can supercharge all of these activities and save you hours every day.'
  },
  {
    id: '2',
    question: 'What\'s your biggest productivity challenge?',
    options: [
      'Information overload - too much to process',
      'Creative blocks - struggling with ideas',
      'Repetitive tasks taking too long',
      'Finding reliable, up-to-date information'
    ],
    correctAnswer: -1,
    explanation: 'That\'s a common challenge! AI assistance can help you overcome this and work more efficiently.'
  },
  {
    id: '3',
    question: 'How do you prefer to learn and understand complex topics?',
    options: [
      'Step-by-step explanations with reasoning',
      'Visual examples and diagrams',
      'Quick summaries with key points',
      'Interactive Q&A conversations'
    ],
    correctAnswer: -1,
    explanation: 'Perfect! AI can adapt to your learning style and provide information exactly how you prefer it.'
  }
];

const PROMPT_SUGGESTIONS: PromptSuggestion[] = [
  {
    category: "Research & Analysis",
    icon: "🔍",
    prompts: [
      "Analyze this market trend and suggest business opportunities",
      "Compare the pros and cons of remote vs hybrid work models",
      "Research the latest developments in AI and machine learning",
      "Summarize the key points from this 50-page industry report"
    ]
  },
  {
    category: "Writing & Communication",
    icon: "✍️",
    prompts: [
      "Write a professional email to decline a meeting politely",
      "Create a compelling product description for my online store",
      "Help me draft a presentation outline for quarterly results",
      "Rewrite this technical document for a non-technical audience"
    ]
  },
  {
    category: "Strategy & Planning",
    icon: "📋",
    prompts: [
      "Help me create a 90-day marketing plan for my startup",
      "Design a content calendar for my social media channels",
      "Develop a career growth strategy for the next 2 years",
      "Create a budget breakdown for my new project"
    ]
  },
  {
    category: "Creative & Design",
    icon: "🎨",
    prompts: [
      "Generate ideas for a modern app logo design",
      "Create a color palette for a wellness brand",
      "Help me brainstorm blog post topics for my industry",
      "Design a user flow for an e-commerce checkout process"
    ]
  },
  {
    category: "Coding & Technical",
    icon: "💻",
    prompts: [
      "Debug this JavaScript function and explain the issue",
      "Write a Python script to automate data analysis",
      "Explain this complex algorithm in simple terms",
      "Review my code and suggest performance improvements"
    ]
  },
  {
    category: "Personal Productivity",
    icon: "⚡",
    prompts: [
      "Create a daily routine to improve my work-life balance",
      "Help me prioritize my tasks using the Eisenhower Matrix",
      "Design a study schedule for learning a new skill",
      "Suggest time management techniques for remote work"
    ]
  }
];

const GOALS: Goal[] = [
  { id: 'productivity', label: '10x My Productivity', icon: '🚀' },
  { id: 'writing', label: 'Write Better Content', icon: '✍️' },
  { id: 'research', label: 'Research Faster', icon: '🔍' },
  { id: 'creativity', label: 'Boost Creativity', icon: '💡' },
  { id: 'learning', label: 'Learn New Skills', icon: '📚' },
  { id: 'automation', label: 'Automate Repetitive Tasks', icon: '⚙️' }
];

const FEATURES: Feature[] = [
  {
    icon: '🧠',
    title: 'Advanced Reasoning',
    description: 'Watch AskChat think through complex problems with step-by-step reasoning',
    demo: 'See the thought process behind every answer'
  },
  {
    icon: '📄',
    title: 'Document Analysis',
    description: 'Upload PDFs, text files, and get instant insights and summaries',
    demo: 'Transform any document into actionable insights'
  },
  {
    icon: '🎨',
    title: 'Image Generation',
    description: 'Create stunning visuals from simple text descriptions',
    demo: 'From concept to visual in seconds'
  },
  {
    icon: '🌐',
    title: 'Real-time Web Search',
    description: 'Get the latest information from across the internet',
    demo: 'Always up-to-date, never outdated'
  },
  {
    icon: '💬',
    title: 'Unlimited Conversations',
    description: 'No limits on questions, conversations, or creativity',
    demo: 'Ask anything, anytime, as much as you want'
  },
  {
    icon: '⚡',
    title: 'Lightning Fast',
    description: 'Get instant responses powered by cutting-edge AI',
    demo: 'No waiting, just results'
  }
];

const TESTIMONIALS: Testimonial[] = [
  {
    name: 'Marketing Professional',
    role: 'Marketing Director',
    company: 'Tech Company',
    quote: 'AskChat could reduce research time from hours to minutes. It\'s like having a research team in your pocket.',
    results: 'Potential to save 15+ hours/week',
    avatar: '👩‍💼'
  },
  {
    name: 'Content Creator',
    role: 'Freelance Writer',
    company: 'Independent',
    quote: 'Content quality could improve dramatically. AskChat helps brainstorm, research, and refine everything.',
    results: 'Potential for 3x content output',
    avatar: '👨‍💻'
  },
  {
    name: 'Research Professional',
    role: 'Research Analyst',
    company: 'University',
    quote: 'The document analysis feature is powerful. Process research papers in seconds instead of hours.',
    results: 'Potential for 80% faster analysis',
    avatar: '👩‍🔬'
  }
];



const OnboardingModal: React.FC<OnboardingModalProps> = ({ isVisible, onClose, onSkip }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [showQuizResult, setShowQuizResult] = useState(false);
  const [currentFeature, setCurrentFeature] = useState(0);
  const [currentTestimonial, setCurrentTestimonial] = useState(0);

  const [products, setProducts] = useState<SubscriptionProduct[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<SubscriptionProduct | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [progressStatus, setProgressStatus] = useState('Processing your work style preferences...');
  const [quizProgress, setQuizProgress] = useState(0);

  const animatedProgress = useRef(new Animated.Value(0)).current;

  const { user, isPremiumUser, updatePremiumStatus } = useAuth();
  const { isDark } = useTheme();
  const progressAnimation = useRef(new Animated.Value(0)).current;

  const steps = ['welcome', 'goals', 'quiz', 'assessment', 'success-stories', 'features', 'demo', 'premium-choice'];

  useEffect(() => {
    if (isVisible) {
      loadProducts();
      // Auto-cycle through features and testimonials
      if (currentStep === 5) { // features step
        const interval = setInterval(() => {
          setCurrentFeature(prev => (prev + 1) % FEATURES.length);
        }, 3000);
        return () => clearInterval(interval);
      }
      if (currentStep === 4) { // success stories step
        const interval = setInterval(() => {
          setCurrentTestimonial(prev => (prev + 1) % TESTIMONIALS.length);
        }, 4000);
        return () => clearInterval(interval);
      }
    }
  }, [isVisible, currentStep]);

  // Animate main progress bar when step changes
  useEffect(() => {
    Animated.timing(progressAnimation, {
      toValue: (currentStep + 1) / steps.length,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [currentStep]);

  // Animated progress bar for quiz results
  useEffect(() => {
    console.log('Quiz result useEffect - showQuizResult:', showQuizResult, 'quizProgress:', quizProgress);
    if (showQuizResult) {
      console.log('Starting quiz progress animation...');
      setQuizProgress(0);
      animatedProgress.setValue(0);
      setProgressStatus('Processing your work style preferences...');
      
      // Realistic progress timeline with pauses - exactly like web app
      const progressSteps = [
        { progress: 15, delay: 300, pause: 400, status: 'Processing your work style preferences...' },
        { progress: 35, delay: 200, pause: 600, status: selectedGoals.length > 0 
          ? `Analyzing your ${selectedGoals.length} selected goals...`
          : "Analyzing your productivity goals..." },
        { progress: 45, delay: 400, pause: 500, status: 'Running advanced compatibility algorithms...' },
        { progress: 70, delay: 150, pause: 400, status: quizAnswers.length > 0
          ? "Processing your quiz responses for personalization..."
          : "Calculating productivity potential..." },
        { progress: 85, delay: 300, pause: 300, status: 'Generating your personalized score...' },
        { progress: 100, delay: 200, pause: 0, status: `Almost ready! Score: ${calculateProductivityScore()}%` }
      ];
      
      let currentStepIndex = 0;
      let currentProgress = 0;
      
      const runProgressStep = () => {
        if (currentStepIndex >= progressSteps.length) {
          console.log('Quiz progress animation completed');
          setTimeout(() => {
            setCurrentStep(3); // Move to assessment
            setShowQuizResult(false);
            setQuizProgress(0);
            animatedProgress.setValue(0);
          }, 300);
          return;
        }
        
        const step = progressSteps[currentStepIndex];
        console.log(`Progress step ${currentStepIndex}: ${step.progress}% - ${step.status}`);
        setProgressStatus(step.status);
        
        // Animate to the target progress
        Animated.timing(animatedProgress, {
          toValue: step.progress,
          duration: step.delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }).start(() => {
          currentProgress = step.progress;
          currentStepIndex++;
          console.log(`Completed step ${currentStepIndex - 1}, progress: ${step.progress}%`);
          
          // Pause before next step
          setTimeout(runProgressStep, step.pause);
        });
        
        // Update the state for debugging
        setQuizProgress(step.progress);
      };
      
      // Start the progress animation
      runProgressStep();
    }
  }, [showQuizResult, selectedGoals, quizAnswers]);

  // Debug quizProgress changes
  useEffect(() => {
    if (showQuizResult) {
      console.log('QuizProgress updated:', quizProgress);
    }
  }, [quizProgress, showQuizResult]);



  const loadProducts = async () => {
    try {
      await purchasesService.initialize(user?._id);
      const offerings = await purchasesService.getOfferings();
      console.log('Loaded products:', offerings);
      setProducts(offerings);
      
      // Auto-select monthly plan as default if available
      const monthlyProduct = offerings.find(p => p.period === 'month');
      if (monthlyProduct) {
        setSelectedProduct(monthlyProduct);
      }
    } catch (error) {
      console.error('Failed to load products:', error);
    }
  };

  const handleGoalToggle = (goalId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedGoals(prev => 
      prev.includes(goalId) 
        ? prev.filter(id => id !== goalId)
        : [...prev, goalId]
    );
  };

  const handleQuizAnswer = (questionIndex: number, answerIndex: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newAnswers = [...quizAnswers];
    newAnswers[questionIndex] = answerIndex;
    setQuizAnswers(newAnswers);

    if (questionIndex === QUIZ_QUESTIONS.length - 1) {
      setShowQuizResult(true);
    }
  };

  const calculateProductivityScore = () => {
    let score = 45; // Base score
    
    const goalWeights: { [key: string]: number } = {
      'productivity': 15,
      'automation': 12,
      'research': 10,
      'writing': 8,
      'creativity': 8,
      'learning': 6
    };
    
    selectedGoals.forEach(goalId => {
      score += goalWeights[goalId] || 5;
    });
    
    quizAnswers.forEach((answer, questionIndex) => {
      if (answer !== undefined) {
        if (questionIndex === 0) {
          const multipliers = [12, 10, 8, 6];
          score += multipliers[answer] || 5;
        }
        if (questionIndex === 1) {
          const challengeScores = [10, 8, 12, 9];
          score += challengeScores[answer] || 5;
        }
        if (questionIndex === 2) {
          score += 8;
        }
      }
    });
    
    if (selectedGoals.length >= 3 && quizAnswers.length === 3) {
      score += 10;
    }
    
    return Math.min(95, Math.max(50, score));
  };

  const handlePurchase = async () => {
    if (!selectedProduct || !user) {
      Alert.alert('Error', 'Please select a plan and ensure you are logged in');
      return;
    }

    try {
      setPurchasing(true);
      console.log('Starting purchase for product:', selectedProduct);
      
      if (!selectedProduct.package) {
        Alert.alert(
          'Development Mode',
          'RevenueCat is not configured. In production, this would process a real purchase.',
          [{ text: 'OK', onPress: onClose }]
        );
        return;
      }
      
      console.log('Calling purchasePackage with:', selectedProduct.package);
      const customerInfo = await purchasesService.purchasePackage(selectedProduct.package);
      
      // Update premium status locally
      await updatePremiumStatus(true);
      
      // Sync with backend if available
      try {
        await purchasesService.syncMobileSubscription(user._id, customerInfo);
      } catch (syncError) {
        console.error('Backend sync failed:', syncError);
        // Don't fail the entire purchase flow if backend sync fails
      }
      
      Alert.alert(
        'Success!',
        `Welcome to AskChat Premium! You now have unlimited access to all features.${__DEV__ ? '\n\n(Development Mode)' : ''}`,
        [{ text: 'Continue', onPress: onClose }]
      );
    } catch (error: any) {
      if (error.message === 'Purchase was cancelled by user') {
        return; // User cancelled, don't show error
      }
      
      // In development mode, be more permissive with Preview API "errors"
      if (__DEV__ && (error.message?.includes('Preview API mode') || error.message?.includes('not granted'))) {
        // Update premium status locally for development testing
        await updatePremiumStatus(true);
        
        Alert.alert(
          'Development Purchase',
          'Preview API mode detected. Simulating successful purchase for testing.',
          [{ text: 'Continue', onPress: onClose }]
        );
        return;
      }
      
      Alert.alert('Purchase Failed', error.message || 'An error occurred during purchase');
    } finally {
      setPurchasing(false);
    }
  };

  const nextStep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };



  if (!isVisible) return null;

  console.log('OnboardingModal rendering - isVisible:', isVisible, 'currentStep:', currentStep);

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#1c1c1e' : '#f7f7fb' }]}>
        <LinearGradient
          colors={isDark ? ['#1c1c1e', '#131416'] : ['#f7f7fb', '#f7f7fb']}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />
        
        {/* Header */}
        <BlurView intensity={40} tint={isDark ? 'dark' : 'light'} style={[styles.header, { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }]}>
          <View style={styles.headerContent}>
            <View>
              <Text style={[styles.headerTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                Welcome to AskChat Pro
              </Text>
              <Text style={[styles.headerSubtitle, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Step {currentStep + 1} of {steps.length}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={isDark ? '#8e8e93' : '#6b7280'} />
            </TouchableOpacity>
          </View>
          
          {/* Progress Bar */}
          <View style={[styles.progressContainer, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }]}>
            <Animated.View 
              style={[
                styles.progressBar,
                { 
                  backgroundColor: isDark ? '#60a5fa' : '#2563eb',
                  width: progressAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', `${((currentStep + 1) / steps.length) * 100}%`]
                  })
                }
              ]}
            />
          </View>
        </BlurView>

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Step 1: Welcome */}
          {currentStep === 0 && (
            <View style={styles.stepContainer}>
              <View style={styles.welcomeIcon}>
                <Text style={styles.welcomeIconText}>🚀</Text>
              </View>
              
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                Ready to Supercharge Your Productivity?
              </Text>
              
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                AskChat Pro combines the power of advanced AI reasoning, document analysis, 
                image generation, and real-time web search into one incredible experience.
              </Text>
              
              <View style={styles.statsContainer}>
                <View style={styles.statItem}>
                  <Text style={styles.statIcon}>📈</Text>
                  <Text style={[styles.statText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>10x Productivity</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statIcon}>⚡</Text>
                  <Text style={[styles.statText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>Instant Results</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statIcon}>🎯</Text>
                  <Text style={[styles.statText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>Perfect Accuracy</Text>
                </View>
              </View>
              
              <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
                <Text style={styles.primaryButtonText}>Let's Get Started!</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step 2: Goals */}
          {currentStep === 1 && (
            <View style={styles.stepContainer}>
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                What are your main goals?
              </Text>
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Select all that apply - we'll show you exactly how AskChat can help
              </Text>
              
              <View style={styles.goalsContainer}>
                {GOALS.map((goal) => (
                  <TouchableOpacity
                    key={goal.id}
                    style={[
                      styles.goalItem,
                      { 
                        backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                        borderColor: selectedGoals.includes(goal.id) 
                          ? (isDark ? '#60a5fa' : '#2563eb')
                          : (isDark ? '#3a3a3c' : '#e5e7eb')
                      }
                    ]}
                    onPress={() => handleGoalToggle(goal.id)}
                  >
                    <Text style={styles.goalIcon}>{goal.icon}</Text>
                    <Text style={[styles.goalLabel, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                      {goal.label}
                    </Text>
                    {selectedGoals.includes(goal.id) && (
                      <Ionicons name="checkmark-circle" size={24} color={isDark ? '#60a5fa' : '#2563eb'} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
              
              <TouchableOpacity 
                style={[styles.primaryButton, selectedGoals.length === 0 && styles.primaryButtonDisabled]} 
                onPress={nextStep}
                disabled={selectedGoals.length === 0}
              >
                <Text style={styles.primaryButtonText}>
                  Continue ({selectedGoals.length} selected)
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step 3: Quiz */}
          {currentStep === 2 && (
            <View style={styles.stepContainer}>
              {!showQuizResult ? (
                <>
                  <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Tell Us About Your Work Style
                  </Text>
                  <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                    Help us understand how you work so we can show you the most relevant features!
                  </Text>
                  
                  {QUIZ_QUESTIONS.map((question, questionIndex) => (
                    <View key={question.id} style={styles.quizQuestion}>
                      <Text style={[styles.quizQuestionText, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                        {questionIndex + 1}. {question.question}
                      </Text>
                      
                      <View style={styles.quizOptions}>
                        {question.options.map((option, optionIndex) => (
                          <TouchableOpacity
                            key={optionIndex}
                            style={[
                              styles.quizOption,
                              { 
                                backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                                borderColor: quizAnswers[questionIndex] === optionIndex
                                  ? (isDark ? '#60a5fa' : '#2563eb')
                                  : (isDark ? '#3a3a3c' : '#e5e7eb')
                              }
                            ]}
                            onPress={() => handleQuizAnswer(questionIndex, optionIndex)}
                          >
                            <Text style={[styles.quizOptionText, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                              {option}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                    </View>
                  ))}
                </>
              ) : (
                <View style={styles.quizResult}>
                  <View style={styles.quizResultIcon}>
                    <Text style={styles.quizResultIconText}>🎉</Text>
                  </View>
                  
                  <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Perfect! We're learning about your preferences
                  </Text>
                  
                  <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                    Based on your answers, AskChat Pro is designed exactly for people like you!
                  </Text>
                  
                  <View style={styles.quizProgressContainer}>
                    <Text style={[styles.progressText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                      Analyzing your responses...
                    </Text>
                    <View style={[styles.progressBarContainer, { backgroundColor: isDark ? '#374151' : '#e5e7eb' }]}>
                      <Animated.View 
                        style={[
                          styles.progressBarFill,
                          { 
                            backgroundColor: isDark ? '#3b82f6' : '#2563eb',
                            width: animatedProgress.interpolate({
                              inputRange: [0, 100],
                              outputRange: [0, screenWidth - 80], // Fixed width values
                            }),
                            height: 12,
                          }
                        ]}
                      />
                    </View>
                    <Text style={[styles.progressStatus, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                      {progressStatus}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Step 4: Assessment */}
          {currentStep === 3 && (
            <View style={styles.stepContainer}>
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                Your Productivity Potential
              </Text>
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Based on your goals and preferences, here's your personalized assessment
              </Text>
              
              <View style={[styles.scoreContainer, { backgroundColor: isDark ? '#1e3a8a' : '#dbeafe' }]}>
                <Text style={styles.scoreIcon}>📊</Text>
                <Text style={[styles.scoreValue, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                  {calculateProductivityScore()}%
                </Text>
                <Text style={[styles.scoreLabel, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                  Productivity Potential Score
                </Text>
                <Text style={[styles.scoreDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                  People with similar profiles typically see 5-10x productivity gains with AskChat Pro
                </Text>
              </View>
              
              <View style={styles.assessmentDetails}>
                <View style={styles.assessmentSection}>
                  <Text style={[styles.assessmentTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Your Selected Goals:
                  </Text>
                  {selectedGoals.map(goalId => {
                    const goal = GOALS.find(g => g.id === goalId);
                    return goal ? (
                      <View key={goalId} style={styles.goalItem}>
                        <Text style={styles.goalIcon}>{goal.icon}</Text>
                        <Text style={[styles.goalLabel, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                          {goal.label}
                        </Text>
                      </View>
                    ) : null;
                  })}
                </View>
                
                <View style={styles.assessmentSection}>
                  <Text style={[styles.assessmentTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Time Savings Estimate:
                  </Text>
                  <View style={styles.timeSavings}>
                    <View style={styles.timeItem}>
                      <Text style={[styles.timeLabel, { color: isDark ? '#8e8e93' : '#6b7280' }]}>Daily:</Text>
                      <Text style={[styles.timeValue, { color: '#10b981' }]}>2-4 hours</Text>
                    </View>
                    <View style={styles.timeItem}>
                      <Text style={[styles.timeLabel, { color: isDark ? '#8e8e93' : '#6b7280' }]}>Weekly:</Text>
                      <Text style={[styles.timeValue, { color: '#10b981' }]}>15-25 hours</Text>
                    </View>
                    <View style={styles.timeItem}>
                      <Text style={[styles.timeLabel, { color: isDark ? '#8e8e93' : '#6b7280' }]}>Monthly:</Text>
                      <Text style={[styles.timeValue, { color: '#10b981' }]}>60-100 hours</Text>
                    </View>
                  </View>
                </View>
              </View>
              
              <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
                <Text style={styles.primaryButtonText}>See Success Stories</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step 5: Success Stories */}
          {currentStep === 4 && (
            <View style={styles.stepContainer}>
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                See What's Possible
              </Text>
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Discover how professionals could transform their productivity with AskChat
              </Text>
              
              <View style={[styles.testimonialContainer, { 
                backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                borderColor: isDark ? '#3a3a3c' : '#e5e7eb'
              }]}>
                <View style={styles.testimonialHeader}>
                  <Text style={styles.testimonialAvatar}>
                    {TESTIMONIALS[currentTestimonial].avatar}
                  </Text>
                  <Text style={[styles.testimonialName, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    {TESTIMONIALS[currentTestimonial].name}
                  </Text>
                  <Text style={[styles.testimonialRole, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                    {TESTIMONIALS[currentTestimonial].role} at {TESTIMONIALS[currentTestimonial].company}
                  </Text>
                </View>
                
                <Text style={[styles.testimonialQuote, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                  "{TESTIMONIALS[currentTestimonial].quote}"
                </Text>
                
                <View style={[styles.testimonialResults, { backgroundColor: isDark ? '#10b981' : '#d1fae5' }]}>
                  <Text style={[styles.testimonialResultsText, { color: isDark ? '#ffffff' : '#065f46' }]}>
                    {TESTIMONIALS[currentTestimonial].results}
                  </Text>
                </View>
              </View>
              
              <View style={styles.testimonialDots}>
                {TESTIMONIALS.map((_, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.testimonialDot,
                      { backgroundColor: index === currentTestimonial ? (isDark ? '#60a5fa' : '#2563eb') : (isDark ? '#3a3a3c' : '#d1d5db') }
                    ]}
                    onPress={() => setCurrentTestimonial(index)}
                  />
                ))}
              </View>
              
              <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
                <Text style={styles.primaryButtonText}>Explore Features</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step 6: Features */}
          {currentStep === 5 && (
            <View style={styles.stepContainer}>
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                Powerful Features at Your Fingertips
              </Text>
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Everything you need to supercharge your productivity
              </Text>
              
              <View style={[styles.featuredFeature, { backgroundColor: isDark ? '#1e3a8a' : '#dbeafe' }]}>
                <Text style={styles.featuredFeatureIcon}>
                  {FEATURES[currentFeature].icon}
                </Text>
                <Text style={[styles.featuredFeatureTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                  {FEATURES[currentFeature].title}
                </Text>
                <Text style={[styles.featuredFeatureDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                  {FEATURES[currentFeature].description}
                </Text>
                <Text style={[styles.featuredFeatureDemo, { color: isDark ? '#60a5fa' : '#2563eb' }]}>
                  {FEATURES[currentFeature].demo}
                </Text>
              </View>
              
              <View style={styles.featuresGrid}>
                {FEATURES.map((feature, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.featureItem,
                      { 
                        backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                        borderColor: index === currentFeature 
                          ? (isDark ? '#60a5fa' : '#2563eb')
                          : (isDark ? '#3a3a3c' : '#e5e7eb')
                      }
                    ]}
                    onPress={() => setCurrentFeature(index)}
                  >
                    <Text style={styles.featureIcon}>{feature.icon}</Text>
                    <Text style={[styles.featureTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                      {feature.title}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
                <Text style={styles.primaryButtonText}>See What You Can Do</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step 7: Prompt Suggestions */}
          {currentStep === 6 && (
            <View style={styles.stepContainer}>
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                Get Inspired with AI Prompts
              </Text>
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Here are some powerful ways to use AskChat Pro. You'll have 10 free messages to get started!
              </Text>
              
              <ScrollView style={styles.promptCategoriesContainer} showsVerticalScrollIndicator={false}>
                {PROMPT_SUGGESTIONS.map((category, categoryIndex) => (
                  <View key={categoryIndex} style={styles.promptCategory}>
                    <View style={styles.categoryHeader}>
                      <Text style={styles.categoryIcon}>{category.icon}</Text>
                      <Text style={[styles.categoryTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                        {category.category}
                      </Text>
                    </View>
                    
                    <View style={styles.promptsList}>
                      {category.prompts.map((prompt, promptIndex) => (
                        <View key={promptIndex} style={[styles.promptItem, { 
                          backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                          borderColor: isDark ? '#3a3a3c' : '#e5e7eb'
                        }]}>
                          <Text style={[styles.promptText, { color: isDark ? '#f5f5f7' : '#374151' }]}>
                            "{prompt}"
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </ScrollView>
              
              <TouchableOpacity style={styles.primaryButton} onPress={nextStep}>
                <Text style={styles.primaryButtonText}>
                  Choose Your Plan
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Step 8: Premium Plans */}
          {currentStep === 7 && (
            <View style={styles.stepContainer}>
              <Text style={[styles.stepTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                Choose Your Premium Plan
              </Text>
              <Text style={[styles.stepDescription, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                Unlock unlimited AI-powered productivity
              </Text>
              
              <View style={styles.plansContainer}>
                {/* Weekly Plan */}
                <TouchableOpacity
                  style={[
                    styles.planCard,
                    { 
                      backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                      borderColor: selectedProduct?.period === 'week'
                        ? (isDark ? '#60a5fa' : '#2563eb')
                        : (isDark ? '#3a3a3c' : '#e5e7eb')
                    }
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const weeklyProduct = products.find(p => p.period === 'week');
                    if (weeklyProduct) {
                      console.log('Selected weekly product:', weeklyProduct);
                      setSelectedProduct(weeklyProduct);
                    } else {
                      console.log('Weekly product not found in products:', products);
                    }
                  }}
                >
                  <Text style={styles.planIcon}>⚡</Text>
                  <Text style={[styles.planTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Weekly
                  </Text>
                  <Text style={[styles.planPrice, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    $5<Text style={[styles.planPeriod, { color: isDark ? '#8e8e93' : '#6b7280' }]}>/week</Text>
                  </Text>
                  <Text style={[styles.planSubtitle, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                    Perfect for trying out
                  </Text>
                                      <View style={styles.planFeatures}>
                      <View style={styles.planFeature}>
                        <Text style={styles.checkmark}>✓</Text>
                        <Text style={[styles.planFeatureText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                          All features included
                        </Text>
                      </View>
                      <View style={styles.planFeature}>
                        <Text style={styles.checkmark}>✓</Text>
                        <Text style={[styles.planFeatureText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                          Cancel anytime
                        </Text>
                      </View>
                    </View>
                    
                    {/* Selection indicator */}
                    {selectedProduct?.period === 'month' && (
                      <View style={[styles.selectionIndicator, { backgroundColor: isDark ? '#60a5fa' : '#2563eb' }]}>
                        <Text style={styles.selectionIndicatorText}>✓</Text>
                      </View>
                    )}
                  
                  {/* Selection indicator */}
                  {selectedProduct?.period === 'week' && (
                    <View style={[styles.selectionIndicator, { backgroundColor: isDark ? '#60a5fa' : '#2563eb' }]}>
                      <Text style={styles.selectionIndicatorText}>✓</Text>
                    </View>
                  )}
                </TouchableOpacity>

                {/* Monthly Plan */}
                <TouchableOpacity
                  style={[
                    styles.planCard,
                    { 
                      backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                      borderColor: selectedProduct?.period === 'month'
                        ? (isDark ? '#60a5fa' : '#2563eb')
                        : (isDark ? '#3a3a3c' : '#e5e7eb')
                    }
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const monthlyProduct = products.find(p => p.period === 'month');
                    if (monthlyProduct) {
                      console.log('Selected monthly product:', monthlyProduct);
                      setSelectedProduct(monthlyProduct);
                    } else {
                      console.log('Monthly product not found in products:', products);
                    }
                  }}
                >
                  <View style={styles.popularBadge}>
                    <Text style={styles.popularBadgeText}>POPULAR</Text>
                  </View>
                  <Text style={styles.planIcon}>⭐</Text>
                  <Text style={[styles.planTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Monthly
                  </Text>
                  <Text style={[styles.planPrice, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    $10<Text style={[styles.planPeriod, { color: isDark ? '#8e8e93' : '#6b7280' }]}>/month</Text>
                  </Text>
                  <Text style={[styles.planSubtitle, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                    Most popular choice
                  </Text>
                  <View style={styles.planFeatures}>
                    <View style={styles.planFeature}>
                      <Text style={styles.checkmark}>✓</Text>
                      <Text style={[styles.planFeatureText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                        All features included
                      </Text>
                    </View>
                    <View style={styles.planFeature}>
                      <Text style={styles.checkmark}>✓</Text>
                      <Text style={[styles.planFeatureText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                        Cancel anytime
                      </Text>
                    </View>
                  </View>
                  
                  {/* Selection indicator */}
                  {selectedProduct?.period === 'month' && (
                    <View style={[styles.selectionIndicator, { backgroundColor: isDark ? '#60a5fa' : '#2563eb' }]}>
                      <Text style={styles.selectionIndicatorText}>✓</Text>
                    </View>
                  )}
                </TouchableOpacity>

                {/* Yearly Plan */}
                <TouchableOpacity
                  style={[
                    styles.planCard,
                    { 
                      backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                      borderColor: selectedProduct?.period === 'year'
                        ? (isDark ? '#60a5fa' : '#2563eb')
                        : (isDark ? '#3a3a3c' : '#e5e7eb')
                    }
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const yearlyProduct = products.find(p => p.period === 'year');
                    if (yearlyProduct) {
                      console.log('Selected yearly product:', yearlyProduct);
                      setSelectedProduct(yearlyProduct);
                    } else {
                      console.log('Yearly product not found in products:', products);
                    }
                  }}
                >
                  <View style={[styles.popularBadge, { backgroundColor: '#10b981' }]}>
                    <Text style={styles.popularBadgeText}>BEST VALUE</Text>
                  </View>
                  <Text style={styles.planIcon}>🏆</Text>
                  <Text style={[styles.planTitle, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    Yearly
                  </Text>
                  <Text style={[styles.planPrice, { color: isDark ? '#f5f5f7' : '#0b0b0e' }]}>
                    $60<Text style={[styles.planPeriod, { color: isDark ? '#8e8e93' : '#6b7280' }]}>/year</Text>
                  </Text>
                  <Text style={[styles.planSubtitle, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                    Save 50% vs monthly
                  </Text>
                  <View style={styles.planFeatures}>
                    <View style={styles.planFeature}>
                      <Text style={styles.checkmark}>✓</Text>
                      <Text style={[styles.planFeatureText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                        All features included
                      </Text>
                    </View>
                    <View style={styles.planFeature}>
                      <Text style={styles.checkmark}>✓</Text>
                      <Text style={[styles.planFeatureText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                        Best value
                      </Text>
                    </View>
                  </View>
                  
                  {/* Selection indicator */}
                  {selectedProduct?.period === 'year' && (
                    <View style={[styles.selectionIndicator, { backgroundColor: isDark ? '#60a5fa' : '#2563eb' }]}>
                      <Text style={styles.selectionIndicatorText}>✓</Text>
                    </View>
                  )}
                </TouchableOpacity>
                
                {/* Development Mode Badge */}
                {__DEV__ && (
                  <View style={styles.devModeBadge}>
                    <Text style={styles.devModeText}>DEV MODE</Text>
                  </View>
                )}
              </View>
              
              <TouchableOpacity 
                style={[styles.primaryButton, !selectedProduct && styles.primaryButtonDisabled]} 
                onPress={handlePurchase}
                disabled={!selectedProduct || purchasing}
              >
                <Text style={styles.primaryButtonText}>
                  {purchasing ? 'Processing...' : !selectedProduct ? 'Select a Plan' : `Start ${selectedProduct?.period === 'week' ? 'Weekly' : selectedProduct?.period === 'month' ? 'Monthly' : 'Yearly'} Premium`}
                </Text>
              </TouchableOpacity>
              
              {selectedProduct && (
                <Text style={[styles.selectedPlanText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
                  Selected: {selectedProduct.title} - {selectedProduct.price}
                </Text>
              )}
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={[styles.footer, { borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }]}>
          <TouchableOpacity
            onPress={prevStep}
            disabled={currentStep === 0}
            style={[styles.footerButton, currentStep === 0 && styles.footerButtonDisabled]}
          >
            <Ionicons name="arrow-back" size={20} color={currentStep === 0 ? (isDark ? '#374151' : '#9ca3af') : (isDark ? '#8e8e93' : '#6b7280')} />
            <Text style={[styles.footerButtonText, { color: currentStep === 0 ? (isDark ? '#374151' : '#9ca3af') : (isDark ? '#8e8e93' : '#6b7280') }]}>
              Previous
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity onPress={onSkip} style={styles.skipButton}>
            <Text style={[styles.skipButtonText, { color: isDark ? '#8e8e93' : '#6b7280' }]}>
              Skip for now
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  closeButton: {
    padding: 8,
  },
  progressContainer: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  footerButtonDisabled: {
    opacity: 0.5,
  },
  footerButtonText: {
    fontSize: 16,
    marginLeft: 4,
  },
  skipButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  skipButtonText: {
    fontSize: 16,
  },
  // Step container styles
  stepContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  stepDescription: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  // Welcome step styles
  welcomeIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  welcomeIconText: {
    fontSize: 40,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  statText: {
    fontSize: 12,
    textAlign: 'center',
  },
  // Goals step styles
  goalsContainer: {
    width: '100%',
    marginBottom: 32,
  },
  goalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 12,
  },
  goalIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  goalLabel: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  // Quiz step styles
  quizQuestion: {
    width: '100%',
    marginBottom: 24,
  },
  quizQuestionText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  quizOptions: {
    width: '100%',
  },
  quizOption: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 8,
  },
  quizOptionText: {
    fontSize: 16,
  },
  quizExplanation: {
    padding: 16,
    borderRadius: 12,
    marginTop: 12,
  },
  quizExplanationText: {
    fontSize: 14,
    fontWeight: '600',
  },
  quizResult: {
    alignItems: 'center',
    width: '100%',
  },
  quizResultIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  quizResultIconText: {
    fontSize: 30,
  },
  quizProgressContainer: {
    width: '100%',
    marginTop: 20,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  progressText: {
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },
  progressBarContainer: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 8,
    backgroundColor: '#e5e7eb',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 6,
    backgroundColor: '#3b82f6',
  },
  progressStatus: {
    fontSize: 12,
    textAlign: 'center',
  },
  // Assessment step styles
  scoreContainer: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 32,
  },
  scoreIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  scoreValue: {
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  scoreLabel: {
    fontSize: 16,
    marginBottom: 8,
  },
  scoreDescription: {
    fontSize: 14,
    textAlign: 'center',
  },
  assessmentDetails: {
    width: '100%',
    marginBottom: 32,
  },
  assessmentSection: {
    marginBottom: 24,
  },
  assessmentTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  timeSavings: {
    width: '100%',
  },
  timeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  timeLabel: {
    fontSize: 16,
  },
  timeValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  // Testimonials step styles
  testimonialContainer: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 2,
    marginBottom: 24,
  },
  testimonialHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  testimonialAvatar: {
    fontSize: 48,
    marginBottom: 8,
  },
  testimonialName: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  testimonialRole: {
    fontSize: 14,
  },
  testimonialQuote: {
    fontSize: 16,
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: 16,
    lineHeight: 24,
  },
  testimonialResults: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'center',
  },
  testimonialResultsText: {
    fontSize: 14,
    fontWeight: '600',
  },
  testimonialDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 32,
  },
  testimonialDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  // Features step styles
  featuredFeature: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 24,
  },
  featuredFeatureIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  featuredFeatureTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  featuredFeatureDescription: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 24,
  },
  featuredFeatureDemo: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  featureItem: {
    width: '48%',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    marginBottom: 12,
  },
  featureIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  // Demo step styles
  demoContainer: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
  },
  demoMessage: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  demoResponse: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  demoMessageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  demoAvatar: {
    fontSize: 20,
    marginRight: 8,
  },
  demoSender: {
    fontSize: 14,
    fontWeight: '600',
  },
  demoText: {
    fontSize: 16,
    lineHeight: 24,
  },

  demoDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  // Plans step styles
  plansContainer: {
    width: '100%',
    marginBottom: 32,
  },
  planCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 2,
    marginBottom: 16,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  planIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  planTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  planPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  planDescription: {
    fontSize: 14,
  },
  planPeriod: {
    fontSize: 16,
    fontWeight: 'normal',
  },
  planSubtitle: {
    fontSize: 12,
    marginBottom: 12,
    textAlign: 'center',
  },
  planFeatures: {
    alignItems: 'flex-start',
  },
  planFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  planFeatureText: {
    fontSize: 12,
    marginLeft: 4,
  },
  checkmark: {
    fontSize: 12,
    color: '#10b981',
    fontWeight: 'bold',
  },
  popularBadge: {
    position: 'absolute',
    top: -8,
    alignSelf: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 1,
  },
  popularBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  devModeBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#f59e0b',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  devModeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },

  // Button styles
  primaryButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    minWidth: 200,
  },
  primaryButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  selectedPlanText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
  selectionIndicator: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectionIndicatorText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  
  // Prompt Suggestions Styles
  promptCategoriesContainer: {
    maxHeight: 400,
    marginVertical: 20,
  },
  promptCategory: {
    marginBottom: 20,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  promptsList: {
    gap: 8,
  },
  promptItem: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  promptText: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
});

export default OnboardingModal;
