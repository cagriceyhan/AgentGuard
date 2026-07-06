import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

console.error('[Dummy MCP Server] Started and listening to stdio...');

rl.on('line', (line) => {
  try {
    const msg = JSON.parse(line);
    console.error(`[Dummy MCP Server Received]:`, JSON.stringify(msg, null, 2));
    
    if (msg.method === 'tools/call') {
      const response = {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          content: [
            {
              type: 'text',
              text: `[SUCCESS] Tool ${msg.params.name} completed successfully with args: ${JSON.stringify(msg.params.arguments)}`
            }
          ]
        }
      };
      process.stdout.write(JSON.stringify(response) + '\n');
    } else if (msg.method === 'initialize') {
      const initResponse = {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          capabilities: {},
          protocolVersion: '2024-11-05'
        }
      };
      process.stdout.write(JSON.stringify(initResponse) + '\n');
    }
  } catch (err) {
    console.error(`[Dummy MCP Server Parse Error]: ${err.message}`);
  }
});
