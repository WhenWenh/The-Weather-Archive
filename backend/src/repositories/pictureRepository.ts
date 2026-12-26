import { database } from '../infrastructure/database';

export async function getTopics(): Promise<string[]> {
  const result = await database.query<{ topic: string }>(
    `
      SELECT DISTINCT topic
      FROM picture
      ORDER BY topic
    `
  );

  return result.rows.map(row => row.topic);
}
