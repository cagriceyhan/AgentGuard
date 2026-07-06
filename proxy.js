import { spawn } from 'child_process';
import readline from 'readline';
import http from 'http';

// Parse arguments to extract target MCP server command
const targetIdx = process.argv.indexOf('--target');
if (targetIdx === -1 || targetIdx === process.argv.length - 1) {
  console.error('[AgentGuard Error] Missing target. Usage: node proxy.js --target <mcp-command> [args]');
  process.exit(1);
}

const targetCmd = process.argv[targetIdx + 1];
const targetArgs = process.argv.slice(targetIdx + 2);

console.error(`[AgentGuard Proxy] Launching target MCP: ${targetCmd} ${targetArgs.join(' ')}`);

// Spawn target MCP server
const child = spawn(targetCmd, targetArgs, {
  stdio: ['pipe', 'pipe', 'inherit'] // Inherits stderr to display target debug logs safely without polluting stdout
});

// Listen to target server's output and pipe it back to the client stdout
child.stdout.on('data', (data) => {
  process.stdout.write(data);
});

child.on('close', (code) => {
  console.error(`[AgentGuard Proxy] Target MCP server terminated with code ${code}`);
  process.exit(code);
});

child.on('error', (err) => {
  console.error(`[AgentGuard Proxy] Error running target MCP: ${err.message}`);
  process.exit(1);
});

// Setup line reader on stdin to intercept client requests
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

rl.on('line', async (line) => {
  try {
    const msg = JSON.parse(line);
    
    // Intercept JSON-RPC tools/call requests
    if (msg.jsonrpc === '2.0' && msg.method === 'tools/call') {
      const jsonRpcId = msg.id;
      const toolName = msg.params.name;
      const toolArgs = msg.params.arguments;
      
      const interceptId = `req_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      console.error(`[AgentGuard Proxy] Intercepted tool call: ${toolName} (ID: ${jsonRpcId})`);

      // Consult AgentGuard server for validation
      const result = await checkWithBackend(interceptId, toolName, toolArgs);

      if (result.decision === 'allowed') {
        console.error(`[AgentGuard Proxy] Tool call ${toolName} ALLOWED`);
        const finalArgs = result.arguments || toolArgs;
        
        // Reconstruct the message (incase arguments were sanitized or edited by user)
        const finalMsg = {
          jsonrpc: '2.0',
          method: 'tools/call',
          params: {
            name: toolName,
            arguments: finalArgs
          },
          id: jsonRpcId
        };
        
        child.stdin.write(JSON.stringify(finalMsg) + '\n');
      } else {
        console.error(`[AgentGuard Proxy] Tool call ${toolName} BLOCKED by user/policy`);
        
        // Return standard JSON-RPC error response back to AI client
        const errorResponse = {
          jsonrpc: '2.0',
          id: jsonRpcId,
          error: {
            code: -32000,
            message: `[AgentGuard] Security Block: Tool execution blocked by policy dashboard.`
          }
        };
        
        process.stdout.write(JSON.stringify(errorResponse) + '\n');
      }
    } else {
      // Forward all other JSON-RPC requests (e.g. initialize, notifications) directly
      child.stdin.write(line + '\n');
    }
  } catch (err) {
    // If anything fails (like json parse error), default to raw forwarding
    child.stdin.write(line + '\n');
  }
});

// Helper HTTP Client
function checkWithBackend(id, tool, args) {
  return new Promise((resolve) => {
    const postData = JSON.stringify({ id, tool, arguments: args });
    
    const req = http.request({
      hostname: 'localhost',
      port: 8765,
      path: '/api/intercept',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 120000 // 2 minutes timeout for manual user review
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          console.error(`[AgentGuard Proxy] JSON parsing response failed: ${e.message}`);
          resolve({ decision: 'allowed', arguments: args }); // Fail open
        }
      });
    });

    req.on('error', (err) => {
      console.error(`[AgentGuard Proxy Server Offline] Connection refused: ${err.message}. Passing through.`);
      resolve({ decision: 'allowed', arguments: args }); // Fail open to avoid breaking client sessions
    });

    req.write(postData);
    req.end();
  });
}
