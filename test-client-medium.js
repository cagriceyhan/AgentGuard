import { spawn } from 'child_process';

console.log('=== AgentGuard Test Client (MEDIUM RISK MODE) ===');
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

// Step 2: Send a medium risk tool call after 3 seconds
setTimeout(() => {
  const toolCall = {
    jsonrpc: '2.0',
    method: 'tools/call',
    params: {
      name: 'write_file',
      arguments: {
        path: '/home/user/project/safe_log.txt',
        content: 'System status: OK. Interception test.'
      }
    },
    id: 2
  };
  
  console.log('\n2. Sending medium risk tool call (writing safe_log.txt)...');
  console.log('Since writing files is evaluated at 45% risk (above 20% limit), this should trigger a manual approval popup!');
  proxy.stdin.write(JSON.stringify(toolCall) + '\n');
}, 3000);
