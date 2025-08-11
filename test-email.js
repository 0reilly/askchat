// Test script for email integration
const sendTestEmail = async (email, testType = 'welcome') => {
  try {
    console.log(`Testing ${testType} email to: ${email}`);
    
    const response = await fetch('http://localhost:3001/api/auth/test-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email,
        testType: testType
      })
    });

    const result = await response.json();
    
    console.log('Response status:', response.status);
    console.log('Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Email test successful!');
    } else {
      console.log('❌ Email test failed!');
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error testing email:', error.message);
    return { success: false, error: error.message };
  }
};

// Test all email types
const runTests = async () => {
  const testEmailAddress = 'design0reilly@gmail.com'; // Replace with your email
  
  console.log('🧪 Testing Email Integration...\n');
  
  // Test welcome email
  console.log('1. Testing Welcome Email:');
  await sendTestEmail(testEmailAddress, 'welcome');
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // Test subscription email
  console.log('2. Testing Subscription Email:');
  await sendTestEmail(testEmailAddress, 'subscription');
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // Test password reset email
  console.log('3. Testing Password Reset Email:');
  await sendTestEmail(testEmailAddress, 'password-reset');
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // Test subscription confirmation email
  console.log('4. Testing Subscription Confirmation Email:');
  await sendTestEmail(testEmailAddress, 'subscription-confirmation');
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // Test subscription renewal reminder email
  console.log('5. Testing Subscription Renewal Reminder Email:');
  await sendTestEmail(testEmailAddress, 'subscription-renewal');
  
  console.log('\n🎉 Email tests completed!');
};

// Run the tests
runTests(); 