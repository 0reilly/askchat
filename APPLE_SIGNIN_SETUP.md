# Apple Sign-In Setup Guide

This guide will help you set up Apple Sign-In for your AskChat application, enabling iOS users to seamlessly use the web app.

## Prerequisites

1. Apple Developer Account ($99/year)
2. Access to Apple Developer Console
3. Your app's bundle identifier

## Step 1: Configure Apple Developer Console

### 1.1 Create App ID
1. Go to [Apple Developer Console](https://developer.apple.com/account/)
2. Navigate to "Certificates, Identifiers & Profiles"
3. Click "Identifiers" → "+" → "App IDs"
4. Select "App" and click "Continue"
5. Fill in the form:
   - **Description**: AskChat
   - **Bundle ID**: `com.askchat.app` (or your preferred bundle ID)
   - **Capabilities**: Check "Sign In with Apple"
6. Click "Continue" and "Register"

### 1.2 Configure Sign In with Apple
1. Select your App ID from the list
2. Click "Edit"
3. Under "Sign In with Apple", click "Configure"
4. Add your domain:
   - **Primary App ID**: Your bundle ID (e.g., `com.askchat.app`)
   - **Domains and Subdomains**: Add your web domain (e.g., `askchat.app`)
- **Return URLs**: Add your callback URL (e.g., `https://askchat.app/auth/apple/callback`)
5. Click "Save" and "Continue"

### 1.3 Create Services ID (for Web)
1. Go back to "Identifiers" → "+" → "Services IDs"
2. Fill in the form:
   - **Description**: AskChat Web
   - **Identifier**: `com.askchat.web` (or your preferred web identifier)
3. Click "Continue" and "Register"
4. Select the Services ID and click "Edit"
5. Check "Sign In with Apple" and click "Configure"
6. Add your domain and return URLs:
   - **Primary App ID**: Your bundle ID
   - **Domains and Subdomains**: Your web domain
   - **Return URLs**: Your callback URL
7. Click "Save" and "Continue"

## Step 2: Generate Client Secret

### 2.1 Create Private Key
1. Go to "Keys" → "+"
2. Fill in the form:
   - **Key Name**: AskChat Apple Sign-In
   - **Key ID**: Will be generated automatically
3. Check "Sign In with Apple" and click "Configure"
4. Select your Primary App ID and click "Save"
5. Click "Continue" and "Register"
6. **Download the .p8 file** (you can only download it once!)
7. Note the **Key ID** (you'll need this)

### 2.2 Generate Client Secret
You can use this Node.js script to generate your client secret:

```javascript
const jwt = require('jsonwebtoken');
const fs = require('fs');

const privateKey = fs.readFileSync('path/to/your/AuthKey_KEYID.p8');
const teamId = 'YOUR_TEAM_ID'; // Found in Apple Developer Console
const clientId = 'com.askchat.web'; // Your Services ID
const keyId = 'YOUR_KEY_ID'; // From the key you created

const token = jwt.sign({}, privateKey, {
  algorithm: 'ES256',
  expiresIn: '180d',
  audience: 'https://appleid.apple.com',
  issuer: teamId,
  subject: clientId,
  keyid: keyId
});

console.log('Client Secret:', token);
```

## Step 3: Environment Variables

Add these environment variables to your `.env` file:

```env
# Apple Sign-In Configuration
APPLE_CLIENT_ID=com.askchat.web
APPLE_CLIENT_SECRET=your_generated_client_secret_here
APPLE_TEAM_ID=your_team_id_here
APPLE_KEY_ID=your_key_id_here

# Frontend URL (for callback)
FRONTEND_URL=https://askchat.app
```

## Step 4: Update iOS App Configuration

### 4.1 Add Apple Sign-In Capability
1. Open your iOS project in Xcode
2. Select your target → "Signing & Capabilities"
3. Click "+" → "Sign In with Apple"
4. Ensure your bundle ID matches the one in Apple Developer Console

### 4.2 Update iOS Code
Add Apple Sign-In to your React Native app:

```typescript
import { appleAuth } from '@invertase/react-native-apple-authentication';

const signInWithApple = async () => {
  try {
    const appleAuthRequestResponse = await appleAuth.performRequest({
      requestedOperation: appleAuth.Operation.LOGIN,
      requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
    });

    const { identityToken, email, fullName } = appleAuthRequestResponse;

    if (identityToken) {
      // Send to your backend
      const response = await fetch('/api/auth/apple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: identityToken }),
      });
      
      const data = await response.json();
      if (data.success) {
        // Handle successful sign-in
      }
    }
  } catch (error) {
    console.error('Apple Sign-In error:', error);
  }
};
```

## Step 5: Test the Integration

### 5.1 Test Web Sign-In
1. Start your development server
2. Open the auth modal
3. Click the Apple Sign-In button
4. Complete the Apple authentication flow
5. Verify the user is created/logged in successfully

### 5.2 Test iOS Sign-In
1. Build and run your iOS app
2. Test the Apple Sign-In flow
3. Verify the same user can access the web app

## Troubleshooting

### Common Issues

1. **"Invalid client" error**
   - Verify your `APPLE_CLIENT_ID` matches your Services ID
   - Ensure your domain is properly configured in Apple Developer Console

2. **"Invalid redirect URI" error**
   - Check that your callback URL is exactly as configured in Apple Developer Console
   - Ensure the domain matches your Services ID configuration

3. **"Invalid client secret" error**
   - Regenerate your client secret
   - Verify your team ID, key ID, and client ID are correct

4. **iOS app not showing Apple Sign-In**
   - Ensure the capability is added in Xcode
   - Verify your bundle ID matches the App ID in Apple Developer Console

### Debug Tips

1. Check browser console for JavaScript errors
2. Monitor server logs for authentication errors
3. Verify all environment variables are set correctly
4. Test with both development and production configurations

## Security Considerations

1. **Client Secret**: Keep your client secret secure and never expose it in client-side code
2. **Token Validation**: Always validate Apple ID tokens on the server side
3. **HTTPS**: Use HTTPS in production for all Apple Sign-In requests
4. **Token Expiration**: Handle token expiration gracefully
5. **User Privacy**: Respect Apple's privacy guidelines and user consent

## Production Deployment

1. Update your domain configuration in Apple Developer Console
2. Generate a new client secret for production
3. Update environment variables with production values
4. Test the complete flow in production environment
5. Monitor logs for any authentication issues

## Support

If you encounter issues:
1. Check Apple's [Sign In with Apple documentation](https://developer.apple.com/sign-in-with-apple/)
2. Review the [Apple Developer Forums](https://developer.apple.com/forums/)
3. Check your server logs for detailed error messages
4. Verify all configuration steps have been completed correctly 