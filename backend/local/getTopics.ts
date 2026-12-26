import { handler } from '../src/handlers/getTopics';
import { database } from '../src/infrastructure/database';

async function main() {
  const response = await handler();

  console.log('Status:', response.statusCode);
  console.log('Body:', JSON.parse(response.body));

  if (response.statusCode !== 200) {
    process.exitCode = 1;
  }
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => database.end());
