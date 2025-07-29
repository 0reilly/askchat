const mongoose = require('mongoose');

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/askchat', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Define the schema (simplified version)
const messageSchema = new mongoose.Schema({
  id: String,
  text: String,
  isUser: Boolean,
  timestamp: Date,
  reasoningContent: String,
  isReasoningStreaming: Boolean,
}, { _id: false });

const chatSchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.ObjectId,
  conversationId: String,
  title: String,
  messages: [messageSchema],
}, { collection: 'chats' });

const Chat = mongoose.model('Chat', chatSchema);

async function testReasoningContent() {
  try {
    console.log('Testing reasoning content in database...');
    
    // Find all chats
    const chats = await Chat.find({});
    console.log(`Found ${chats.length} chats`);
    
    chats.forEach((chat, chatIndex) => {
      console.log(`\nChat ${chatIndex + 1}: ${chat.conversationId}`);
      console.log(`Title: ${chat.title}`);
      console.log(`Messages: ${chat.messages.length}`);
      
      chat.messages.forEach((message, msgIndex) => {
        if (!message.isUser && message.reasoningContent) {
          console.log(`  Message ${msgIndex + 1}:`);
          console.log(`    ID: ${message.id}`);
          console.log(`    Text: ${message.text.substring(0, 50)}...`);
          console.log(`    Reasoning: ${message.reasoningContent.substring(0, 100)}...`);
          console.log(`    Reasoning length: ${message.reasoningContent.length}`);
        }
      });
    });
    
    if (chats.length === 0) {
      console.log('No chats found in database');
    }
    
  } catch (error) {
    console.error('Error testing reasoning content:', error);
  } finally {
    mongoose.connection.close();
  }
}

testReasoningContent(); 