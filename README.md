# The Weather Archive

A web application for browsing historical weather data collected by city webcams: compressed images, generated videos, and plots of weather metadata such as temperature, humidity, and air pressure.

## Repository layout

| Path | Description |
|---|---|
| [`frontend/`](frontend/) | Angular web application; see [`frontend/README.md`](frontend/README.md) for local development |
| [`doc/arc42.md`](doc/arc42.md) | arc42 architecture documentation |
| [`doc/WeatherArchive.puml`](doc/WeatherArchive.puml) | PlantUML source of the architecture diagrams |
| [`doc/amplify-setup.md`](doc/amplify-setup.md) | AWS Amplify deployment guide |
| [`terraform/`](terraform/) | AWS infrastructure as code (draft) |

## Development

Use Node.js 24 and run the following from the repository root:

```bash
cd frontend
npm ci
npm start
```

Then open `http://localhost:4200/` in the browser.
