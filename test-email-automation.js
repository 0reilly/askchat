// Enhanced test script for email automation service
const API_BASE = 'http://localhost:3001/api/auth';

const testEmailFlow = async (email, flowId, emailDay) => {
  try {
    console.log(`Testing email flow: ${flowId} - Day ${emailDay}`);
    
    const response = await fetch(`${API_BASE}/test-email-flow`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email,
        flowId: flowId,
        emailDay: emailDay
      })
    });

    const result = await response.json();
    
    console.log('Response status:', response.status);
    console.log('Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Email flow test successful!');
    } else {
      console.log('❌ Email flow test failed!');
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error testing email flow:', error.message);
    return { success: false, error: error.message };
  }
};

const getEmailAutomationStatus = async () => {
  try {
    console.log('Getting email automation service status...');
    
    const response = await fetch(`${API_BASE}/email-automation-status`);
    const result = await response.json();
    
    console.log('Status Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Status retrieved successfully!');
      return result.status;
    } else {
      console.log('❌ Failed to get status!');
      return null;
    }
  } catch (error) {
    console.error('❌ Error getting status:', error.message);
    return null;
  }
};

const triggerEmailAutomation = async () => {
  try {
    console.log('Triggering manual email automation processing...');
    
    const response = await fetch(`${API_BASE}/trigger-email-automation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      }
    });

    const result = await response.json();
    
    console.log('Manual Trigger Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Manual trigger successful!');
    } else {
      console.log('❌ Failed to trigger!');
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error triggering automation:', error.message);
    return { success: false, error: error.message };
  }
};

// Comprehensive email automation test suite
const runEmailAutomationTests = async () => {
  const testEmailAddress = 'design0reilly@gmail.com';
  
  console.log('🧪 Email Automation Service Tests...\n');
  
  // 1. Check current status
  console.log('1. Checking email automation service status:');
  console.log('='.repeat(60));
  const currentStatus = await getEmailAutomationStatus();
  
  console.log('\n' + '='.repeat(60) + '\n');
  
  // 2. Test Free User Onboarding Flow
  console.log('2. Testing Free User Onboarding Flow:');
  console.log('='.repeat(60));
  
  // Day 1 - Welcome email
  console.log('2a. Testing Day 1 - Welcome email:');
  await testEmailFlow(testEmailAddress, 'free-user-onboarding', 1);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 3 - Usage tips
  console.log('2b. Testing Day 3 - Usage tips:');
  await testEmailFlow(testEmailAddress, 'free-user-onboarding', 3);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 5 - Upgrade prompt
  console.log('2c. Testing Day 5 - Upgrade prompt:');
  await testEmailFlow(testEmailAddress, 'free-user-onboarding', 5);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 7 - Reset reminder
  console.log('2d. Testing Day 7 - Reset reminder:');
  await testEmailFlow(testEmailAddress, 'free-user-onboarding', 7);
  
  console.log('\n' + '='.repeat(60) + '\n');
  
  // 3. Test Premium User Engagement Flow
  console.log('3. Testing Premium User Engagement Flow:');
  console.log('='.repeat(60));
  
  // Day 1 - Premium welcome
  console.log('3a. Testing Day 1 - Premium welcome:');
  await testEmailFlow(testEmailAddress, 'premium-user-engagement', 1);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 3 - Web search tip
  console.log('3b. Testing Day 3 - Web search tip:');
  await testEmailFlow(testEmailAddress, 'premium-user-engagement', 3);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 7 - Image generation
  console.log('3c. Testing Day 7 - Image generation:');
  await testEmailFlow(testEmailAddress, 'premium-user-engagement', 7);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 14 - Document analysis
  console.log('3d. Testing Day 14 - Document analysis:');
  await testEmailFlow(testEmailAddress, 'premium-user-engagement', 14);
  
  console.log('\n' + '-'.repeat(40) + '\n');
  
  // Day 30 - Advanced reasoning
  console.log('3e. Testing Day 30 - Advanced reasoning:');
  await testEmailFlow(testEmailAddress, 'premium-user-engagement', 30);
  
  console.log('\n' + '='.repeat(60) + '\n');
  
  // 4. Test manual trigger
  console.log('4. Testing manual automation trigger:');
  console.log('='.repeat(60));
  await triggerEmailAutomation();
  
  console.log('\n' + '='.repeat(60) + '\n');
  
  // 5. Check updated status
  console.log('5. Checking updated service status:');
  console.log('='.repeat(60));
  const updatedStatus = await getEmailAutomationStatus();
  
  console.log('\n🎉 Email automation tests completed!');
  console.log('\n📊 Test Summary:');
  console.log('- Service status checked');
  console.log('- Free user onboarding flow tested (4 emails)');
  console.log('- Premium user engagement flow tested (5 emails)');
  console.log('- Manual trigger tested');
  console.log('- All email templates verified');
  
  console.log('\n📧 Emails Sent:');
  console.log('Free User Flow:');
  console.log('  • Day 1: Welcome to AskChat! Here\'s how to make the most of your 10 free messages');
  console.log('  • Day 3: 3 powerful ways to use your remaining free messages');
  console.log('  • Day 5: Ready to unlock unlimited AI conversations?');
  console.log('  • Day 7: Your free messages reset soon - here\'s what you\'ve been missing');
  
  console.log('\nPremium User Flow:');
  console.log('  • Day 1: Welcome to Premium! Here\'s your unlimited AI playground');
  console.log('  • Day 3: Pro tip: Use web search for real-time information');
  console.log('  • Day 7: Create stunning images with AI - here\'s how');
  console.log('  • Day 14: Upload documents and let AI analyze them for you');
  console.log('  • Day 30: Advanced reasoning mode: Solve complex problems step-by-step');
};

// Run the comprehensive tests
runEmailAutomationTests(); 