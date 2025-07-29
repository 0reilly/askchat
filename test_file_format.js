// Test script to demonstrate the new file writing format
const { AgentService } = require('./dist/services/agentService');

async function testFileFormat() {
    const agentService = new AgentService();
    const session = agentService.getOrCreateSession('test-session');
    
    console.log('Testing new file writing format...\n');
    
    // Test create_file
    console.log('=== Testing create_file ===');
    const createResult = await agentService.createFile(session, {
        file_path: 'test.js',
        content: 'console.log("Hello, World!");\nconst x = 42;'
    });
    
    const createObj = JSON.parse(createResult);
    console.log('Success:', createObj.success);
    console.log('Message:', createObj.message);
    console.log('Line Count:', createObj.lineCount);
    console.log('Content:', createObj.content);
    console.log('Diff:', createObj.diff);
    console.log('\n');
    
    // Test write_multiple_files
    console.log('=== Testing write_multiple_files ===');
    const multipleResult = await agentService.writeMultipleFiles(session, {
        files: [
            {
                file_path: 'app.js',
                content: 'const app = require("express");\napp.listen(3000);'
            },
            {
                file_path: 'package.json',
                content: '{\n  "name": "test-app",\n  "version": "1.0.0"\n}'
            }
        ]
    });
    
    const multipleObj = JSON.parse(multipleResult);
    console.log('Success:', multipleObj.success);
    console.log('Message:', multipleObj.message);
    console.log('Results:', multipleObj.results);
    console.log('\n');
    
    console.log('Test completed!');
}

testFileFormat().catch(console.error); 