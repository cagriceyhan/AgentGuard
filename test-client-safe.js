import { spawn } from 'child_process';

console.log('=== AgentGuard Test Client (SAFE MODE) ===');
console.log('Make sure you have started "npm run server" in another terminal first!\n');

// Spawn the proxy which wraps the dummy mcp server
const proxy = spawn('node', [
  'proxy.js',
  '--target',
  'node',
  'test-target-mcp.js'
], {
  stdio: ['pipe', 'pipe', 'inherit'] // Inherit stderr to see proxy console logs
});

proxy.stdout.on('data', (data) => {
  console.log(`\n[CLIENT RECEIVED FROM PROXY STDOUT]:\n${data.toString().trim()}\n`);
});

// Step 1: Send Initialize Request
const initMsg = {
  jsonrpc: '2.0',
  method: 'initialize',
  params: {
    protocolVersion: '2024-11-05',
    capabilities: {}
  },
  id: 1
};

console.log('1. Sending Initialize request...');
proxy.stdin.write(JSON.stringify(initMsg) + '\n');

// Step 2: Send a harmless tool call after 3 seconds
setTimeout(() => {
  const toolCall = {
    jsonrpc: '2.0',
    method: 'tools/call',
    params: {
      name: 'read_file',
      arguments: {
        path: '/home/user/project/src/index.js'
      }
    },
    id: 2
  };
  
  console.log('\n2. Sending harmless tool call (reading source file index.js)...');
  console.log('Since this action is low risk, it should auto-approve without showing a popup!');
  proxy.stdin.write(JSON.stringify(toolCall) + '\n');
}, 3000);
