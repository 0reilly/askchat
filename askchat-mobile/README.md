# AskChat Mobile App

A React Native Expo mobile application for AskChat, providing a native mobile experience for AI-powered conversations.

## Features

- 🤖 **AI Chat**: Powered by advanced language models
- 🎨 **Multiple Tools**: Normal chat, thinking mode, image generation, and web search
- 📱 **Native Mobile Experience**: Optimized for iOS and Android
- 🌙 **Dark/Light Theme**: Automatic theme switching with system preference
- 🔐 **User Authentication**: Secure login and registration
- 💎 **Premium Features**: Apple App Store subscriptions with RevenueCat
- 📎 **File Attachments**: Support for images and documents
- 📋 **Copy to Clipboard**: Easy message copying
- 🔄 **Real-time Updates**: Live message streaming
- 📱 **Responsive Design**: Optimized for all screen sizes
- 🛒 **In-App Purchases**: Native App Store subscription handling

## Tech Stack

- **Framework**: React Native with Expo
- **Navigation**: React Navigation v6
- **State Management**: React Context API
- **UI Components**: React Native Paper, Expo Vector Icons
- **Storage**: AsyncStorage for local data
- **Markdown**: React Native Markdown Display
- **File Handling**: Expo Image Picker, Document Picker
- **Utilities**: Expo Clipboard, Sharing, Linear Gradient
- **Subscriptions**: RevenueCat for Apple App Store subscriptions

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Expo CLI
- iOS Simulator (for iOS development)
- Android Studio (for Android development)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd askchat-mobile
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure the API endpoint**
   Edit `src/services/api.ts` and update the `API_BASE_URL` to point to your backend server:
   ```typescript
   const API_BASE_URL = 'http://your-server-url:3001';
   ```

4. **Set up RevenueCat (for subscriptions)**
   - Sign up for a RevenueCat account
   - Follow the setup guide in `REVENUECAT_SETUP.md`
   - Update API keys in `src/services/purchases.ts`
   - Configure products in App Store Connect

4. **Start the development server**
   ```bash
   npm start
   ```

## Running the App

### iOS
```bash
npm run ios
```

### Android
```bash
npm run android
```

### Web (for testing)
```bash
npm run web
```

## Project Structure

```
askchat-mobile/
├── src/
│   ├── components/          # Reusable UI components
│   ├── context/            # React Context providers
│   │   ├── AuthContext.tsx
│   │   ├── ChatContext.tsx
│   │   └── ThemeContext.tsx
│   ├── screens/            # Screen components
│   │   ├── LoginScreen.tsx
│   │   ├── ConversationsScreen.tsx
│   │   ├── ChatScreen.tsx
│   │   └── SettingsScreen.tsx
│   ├── services/           # API and external services
│   │   └── api.ts
│   ├── types/              # TypeScript type definitions
│   │   └── index.ts
│   ├── utils/              # Utility functions
│   └── hooks/              # Custom React hooks
├── App.tsx                 # Main app component
├── app.json               # Expo configuration
└── package.json           # Dependencies and scripts
```

## Key Components

### Authentication
- **LoginScreen**: User authentication with email/password
- **AuthContext**: Manages user state and authentication
- **Token Storage**: Secure token management with AsyncStorage

### Chat Interface
- **ChatScreen**: Main chat interface with message display
- **ConversationsScreen**: List of all conversations
- **ChatContext**: Manages conversations and messages
- **Tool Selection**: Choose between different AI tools

### Settings & Preferences
- **SettingsScreen**: User preferences and account management
- **ThemeContext**: Dark/light theme management
- **Premium Features**: Subscription management

## API Integration

The mobile app communicates with the same backend API as the web version:

- **Authentication**: Login, register, logout
- **Conversations**: Create, list, delete conversations
- **Chat**: Send messages with different tools
- **Billing**: Premium subscription management (web + mobile)
- **File Upload**: Image and document uploads
- **Mobile Subscriptions**: Apple App Store purchase verification

## Environment Configuration

### Development
- API URL: `http://localhost:3001` (or your local server)
- Enable development tools and debugging

### Production
- API URL: Your production server URL
- Disable development tools
- Configure app signing and distribution

## Building for Production

### iOS
```bash
expo build:ios
```

### Android
```bash
expo build:android
```

## Troubleshooting

### Common Issues

1. **Metro bundler issues**
   ```bash
   npx expo start --clear
   ```

2. **iOS simulator not launching**
   ```bash
   npx expo run:ios
   ```

3. **Android build issues**
   ```bash
   npx expo run:android
   ```

4. **API connection issues**
   - Verify the API_BASE_URL in `src/services/api.ts`
   - Ensure your backend server is running
   - Check network connectivity

### Debugging

- Use React Native Debugger for advanced debugging
- Enable remote debugging in the Expo app
- Check console logs in the Expo development tools

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly on both iOS and Android
5. Submit a pull request

## License

This project is licensed under the same license as the main AskChat project.

## Support

For support and questions:
- Check the troubleshooting section
- Review the API documentation
- Contact the development team

## Roadmap

- [ ] Push notifications
- [ ] Offline message queuing
- [ ] Voice input support
- [ ] Enhanced file sharing
- [ ] Widget support
- [ ] Apple Watch companion app 