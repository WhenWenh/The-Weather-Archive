# The Weather Archive

A web application for browsing historical weather data collected by city webcams: compressed images, generated videos, and plots of weather metadata such as temperature, humidity, and air pressure.

## Repository layout

| Path | Description |
|---|---|
| [`backend/`](backend/) | TypeScript Lambda handlers, local HTTP server and PostgreSQL fixtures |
| [`frontend/`](frontend/) | Angular web application; see [`frontend/README.md`](frontend/README.md) for local development |
| [`doc/arc42.md`](doc/arc42.md) | arc42 architecture documentation |
| [`doc/WeatherArchive.puml`](doc/WeatherArchive.puml) | PlantUML source of the architecture diagrams |
| [`doc/amplify-setup.md`](doc/amplify-setup.md) | AWS Amplify deployment guide |
| [`terraform/`](terraform/) | AWS infrastructure as code (draft) |

## Development

Use Node.js 24 and Docker Compose. From the repository root, prepare the backend once.

```bash
cd backend
npm ci
cp -n .env.example .env
```

Set `DB_PASSWORD` in `backend/.env` before the first database start. Keep the existing password if you already have a database volume.

Start the database and API in the backend terminal.

```bash
npm run db:up
npm run dev
```

New volumes load the schema and six sample cities automatically. For an existing local volume with the schema already installed, run this once from `backend/` to add missing fixtures. Existing object keys are skipped.

```bash
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < sql/002_seed.sql
```

Start the frontend in a second terminal from the repository root.

```bash
cd frontend
npm ci
npm start
```

Open `http://localhost:4200/`. The Angular development server proxies `GET /topics` to `http://127.0.0.1:3000/topics`. Reload the page after adding new topics. A deployed frontend needs its own route to API Gateway.

Stop both servers with Ctrl+C and run `npm run db:down` in `backend/` to stop PostgreSQL while keeping its volume.
