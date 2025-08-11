// Enhanced test script for subscription reminder service
const API_BASE = 'http://localhost:3001/api/auth';

const testReminder = async (email, daysBefore = 7) => {
  try {
    console.log(`Testing subscription renewal reminder for ${email} (${daysBefore} days before renewal)`);
    
    const response = await fetch(`${API_BASE}/test-reminder`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email,
        daysBefore: daysBefore
      })
    });

    const result = await response.json();
    
    console.log('Response status:', response.status);
    console.log('Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Reminder test successful!');
    } else {
      console.log('❌ Reminder test failed!');
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error testing reminder:', error.message);
    return { success: false, error: error.message };
  }
};

const getReminderStatus = async () => {
  try {
    console.log('Getting renewal reminder service status...');
    
    const response = await fetch(`${API_BASE}/reminder-status`);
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

const updateReminderConfig = async (config) => {
  try {
    console.log('Updating renewal reminder configuration...');
    console.log('New config:', config);
    
    const response = await fetch(`${API_BASE}/reminder-config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(config)
    });

    const result = await response.json();
    
    console.log('Config Update Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Configuration updated successfully!');
    } else {
      console.log('❌ Failed to update configuration!');
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error updating configuration:', error.message);
    return { success: false, error: error.message };
  }
};

const triggerManualCheck = async () => {
  try {
    console.log('Triggering manual renewal reminder check...');
    
    const response = await fetch(`${API_BASE}/trigger-reminders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      }
    });

    const result = await response.json();
    
    console.log('Manual Trigger Response:', JSON.stringify(result, null, 2));
    
    if (result.success) {
      console.log('✅ Manual check triggered successfully!');
    } else {
      console.log('❌ Failed to trigger manual check!');
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error triggering manual check:', error.message);
    return { success: false, error: error.message };
  }
};

// Enhanced test suite
const runEnhancedReminderTests = async () => {
  const testEmailAddress = 'design0reilly@gmail.com';
  
  console.log('🧪 Enhanced Subscription Reminder Service Tests...\n');
  
  // 1. Check current status
  console.log('1. Checking current service status:');
  console.log('='.repeat(50));
  const currentStatus = await getReminderStatus();
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // 2. Test different reminder intervals
  console.log('2. Testing different reminder intervals:');
  console.log('='.repeat(50));
  
  // Test 7 days before renewal
  console.log('2a. Testing 7-day renewal reminder:');
  await testReminder(testEmailAddress, 7);
  
  console.log('\n' + '-'.repeat(30) + '\n');
  
  // Test 3 days before renewal
  console.log('2b. Testing 3-day renewal reminder:');
  await testReminder(testEmailAddress, 3);
  
  console.log('\n' + '-'.repeat(30) + '\n');
  
  // Test 1 day before renewal
  console.log('2c. Testing 1-day renewal reminder:');
  await testReminder(testEmailAddress, 1);
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // 3. Test configuration updates
  console.log('3. Testing configuration updates:');
  console.log('='.repeat(50));
  
  // Test updating reminder intervals
  console.log('3a. Updating reminder intervals to [14, 7, 3, 1]:');
  await updateReminderConfig({
    daysBeforeRenewal: [14, 7, 3, 1]
  });
  
  console.log('\n' + '-'.repeat(30) + '\n');
  
  // Test updating timezone and send time
  console.log('3b. Updating timezone to EST and send time to 10:00:');
  await updateReminderConfig({
    timezone: 'America/New_York',
    sendTime: '10:00'
  });
  
  console.log('\n' + '-'.repeat(30) + '\n');
  
  // Test updating retry settings
  console.log('3c. Updating retry settings (maxRetries: 5, retryDelayMinutes: 15):');
  await updateReminderConfig({
    maxRetries: 5,
    retryDelayMinutes: 15
  });
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // 4. Test manual trigger
  console.log('4. Testing manual trigger:');
  console.log('='.repeat(50));
  await triggerManualCheck();
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // 5. Check updated status
  console.log('5. Checking updated service status:');
  console.log('='.repeat(50));
  const updatedStatus = await getReminderStatus();
  
  console.log('\n' + '='.repeat(50) + '\n');
  
  // 6. Restore original configuration
  console.log('6. Restoring original configuration:');
  console.log('='.repeat(50));
  await updateReminderConfig({
    daysBeforeRenewal: [7, 3, 1],
    timezone: 'UTC',
    sendTime: '09:00',
    maxRetries: 3,
    retryDelayMinutes: 30
  });
  
  console.log('\n🎉 Enhanced reminder tests completed!');
  console.log('\n📊 Test Summary:');
  console.log('- Service status checked');
  console.log('- Multiple reminder intervals tested');
  console.log('- Configuration updates tested');
  console.log('- Manual trigger tested');
  console.log('- Original configuration restored');
};

// Run the enhanced tests
runEnhancedReminderTests(); 