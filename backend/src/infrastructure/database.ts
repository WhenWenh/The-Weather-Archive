import { Pool } from 'pg';
import { environment } from '../config/environment';

export const database = new Pool({
  host: environment.database.host,
  port: environment.database.port,
  database: environment.database.name,
  user: environment.database.user,
  password: environment.database.password,

  max: 2,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 10000
});
