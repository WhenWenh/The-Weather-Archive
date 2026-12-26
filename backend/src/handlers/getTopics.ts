import type {
  APIGatewayProxyResult
} from 'aws-lambda';

import {
  getTopics
} from '../repositories/pictureRepository';

export async function handler(): Promise<APIGatewayProxyResult> {
  try {
    const topics = await getTopics();

    return {
      statusCode: 200,

      headers: {
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({ topics })
    };

  } catch (error) {
    console.error('Failed to retrieve topics', error);

    return {
      statusCode: 500,

      headers: {
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({
        message: 'Could not retrieve topics.'
      })
    };
  }
}
