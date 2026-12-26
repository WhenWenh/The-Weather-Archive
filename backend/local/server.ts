import { createServer } from 'node:http';
import { handler as getTopics } from '../src/handlers/getTopics';

const server = createServer(async (request, response) => {
  const path = request.url?.split('?')[0];
  response.setHeader('Content-Type', 'application/json');

  if (path !== '/topics') {
    response.writeHead(404).end(JSON.stringify({ message: 'Route not found.' }));
    return;
  }

  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ message: 'Method not allowed.' }));
    return;
  }

  const result = await getTopics();
  response.writeHead(result.statusCode).end(result.body);
});

server.listen(3000, '127.0.0.1', () => {
  console.log('Local API listening on http://127.0.0.1:3000/topics');
});
