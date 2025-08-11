const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

// Configuration - Update these values
const config = {
  teamId: process.env.APPLE_TEAM_ID || 'YOUR_TEAM_ID',
  clientId: process.env.APPLE_CLIENT_ID || 'com.askchat.web',
  keyId: process.env.APPLE_KEY_ID || 'YOUR_KEY_ID',
  privateKeyPath: process.env.APPLE_PRIVATE_KEY_PATH || './AuthKey_KEYID.p8'
};

function generateClientSecret() {
  try {
    // Check if private key file exists
    if (!fs.existsSync(config.privateKeyPath)) {
      console.error(`❌ Private key file not found: ${config.privateKeyPath}`);
      console.log('\n📝 Please ensure you have:');
      console.log('1. Downloaded the .p8 file from Apple Developer Console');
      console.log('2. Updated the APPLE_PRIVATE_KEY_PATH environment variable');
      console.log('3. Or placed the .p8 file in the current directory');
      return;
    }

    // Read the private key
    const privateKey = fs.readFileSync(config.privateKeyPath);

    // Generate the client secret
    const token = jwt.sign({}, privateKey, {
      algorithm: 'ES256',
      expiresIn: '180d', // 6 months
      audience: 'https://appleid.apple.com',
      issuer: config.teamId,
      subject: config.clientId,
      keyid: config.keyId
    });

    console.log('✅ Apple Client Secret generated successfully!');
    console.log('\n📋 Add this to your .env file:');
    console.log(`APPLE_CLIENT_SECRET=${token}`);
    console.log('\n⚠️  Important:');
    console.log('- Keep this secret secure and never commit it to version control');
    console.log('- This token expires in 180 days and will need to be regenerated');
    console.log('- Store it in your environment variables or secure secret management system');

  } catch (error) {
    console.error('❌ Error generating client secret:', error.message);
    
    if (error.message.includes('ES256')) {
      console.log('\n💡 Make sure you have the crypto module installed:');
      console.log('npm install crypto');
    }
    
    if (error.message.includes('teamId')) {
      console.log('\n💡 Verify your APPLE_TEAM_ID is correct');
    }
    
    if (error.message.includes('keyId')) {
      console.log('\n💡 Verify your APPLE_KEY_ID is correct');
    }
  }
}

// Validate configuration
function validateConfig() {
  const required = ['teamId', 'clientId', 'keyId'];
  const missing = required.filter(key => config[key] === 'YOUR_' + key.toUpperCase());
  
  if (missing.length > 0) {
    console.error('❌ Missing configuration:');
    missing.forEach(key => {
      console.log(`   - ${key.toUpperCase()}`);
    });
    console.log('\n📝 Please set the environment variables or update the config object');
    return false;
  }
  
  return true;
}

// Main execution
if (require.main === module) {
  console.log('🍎 Apple Client Secret Generator');
  console.log('================================\n');
  
  if (validateConfig()) {
    generateClientSecret();
  } else {
    console.log('\n💡 Example usage:');
    console.log('APPLE_TEAM_ID=ABC123DEF4 APPLE_CLIENT_ID=com.askchat.web APPLE_KEY_ID=KEY123 node generate-apple-client-secret.js');
  }
}

module.exports = { generateClientSecret, validateConfig }; 