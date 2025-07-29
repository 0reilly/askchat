const axios = require('axios');

async function testToolCalls() {
    try {
        console.log('Testing tool call processing...');
        
        // Login to get a token (user already exists)
        const loginResponse = await axios.post('http://localhost/api/auth/login', {
            email: 'test@example.com',
            password: 'testpassword123'
        });
        
        const token = loginResponse.data.token;
        console.log('User logged in, token received');
        
        // Generate a conversation ID
        const conversationId = 'test-conversation-' + Date.now();
        console.log('Using conversation ID:', conversationId);
        
        // Send a message that should trigger tool calls
        const messageResponse = await axios.post(`http://localhost/api/chat/stream`, {
            messages: [
                {
                    role: 'user',
                    content: 'testing'
                }
            ],
            conversationId: conversationId,
            selectedTool: 'agent'
        }, {
            headers: { Authorization: `Bearer ${token}` },
            responseType: 'stream'
        });
        
        console.log('Message sent, response status:', messageResponse.status);
        
        // Read the stream response
        let responseData = '';
        messageResponse.data.on('data', (chunk) => {
            responseData += chunk.toString();
        });
        
        messageResponse.data.on('end', () => {
            console.log('Stream completed');
            console.log('Response data length:', responseData.length);
            
            // Check if there are any error messages in the response
            if (responseData.includes('Error in LLM continuation') || 
                responseData.includes('insufficient tool messages')) {
                console.log('❌ ERROR: Tool call processing issue detected');
                console.log('Response contains error messages');
            } else {
                console.log('✅ SUCCESS: No tool call processing errors detected');
            }
            
            // Look for successful tool call processing
            if (responseData.includes('Function Call:') && 
                responseData.includes('Success:')) {
                console.log('✅ SUCCESS: Tool calls were processed successfully');
            } else {
                console.log('⚠️  WARNING: No tool call processing detected');
            }
        });
        
    } catch (error) {
        console.error('Test failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

testToolCalls(); 