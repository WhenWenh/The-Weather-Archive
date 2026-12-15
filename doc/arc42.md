# The Weather Archive — arc42 Architecture Documentation

> **Document status.** This file is the single source of truth for the project: it bundles the
> complete specification (overview, goal, constraints, user groups, user stories) with the arc42
> architecture documentation.
>
> **Scope of this draft.** It contains chapters 1-5 and 9 plus a short glossary (chapter 12).
> Chapters 6 (Runtime View), 7 (Deployment View), 8 (Crosscutting Concepts), 10 (Quality
> Requirements) and 11 (Risks and Technical Debt) are intentionally left out at this stage.
>
> **Diagrams.** All diagrams are PlantUML. GitHub and Moodle do not render PlantUML code blocks,
> so for submission the diagrams are exported as PNG/SVG (or the whole document as PDF).

# 1. Introduction and Goals

## 1.1 Requirements Overview

### Business goal
We will create a web application (the weather archive). It will be used to display historical weather data.

The company installed webcams in major cities worldwide, including Vienna, Berlin, Paris, London, Amsterdam and Peking. Instead of streaming the data live, these webcams will take pictures once every 5 minutes. This weather data will be used as a weather data archive with visuals.

The goal is to have an API that can retrieve:
- **Pictures** (from the webcams, e.g. a picture of a location within a city)
- **A topic** (the cities, e.g. Vienna, Berlin, Paris, London, Amsterdam, Peking, …)
- **Metadata** about those topics (the weather data, e.g. temperature, humidity, air pressure, timestamp …)

The pictures from the webcam are in high resolution and should be compressed to a smaller size. The web app should be able to display a video (that combines all the pictures) and a plot with average values of the weather data (it should generate average values per hour).

### User groups
- **Webcams**: can send data to the API (via an API Key).
- **Users**: can retrieve the weather data (video + plots for a specific city)

### Functional requirements (User Stories)

The user stories are quoted word-for-word from the specification, grouped by actor.

#### User (Stories 1-10)

| # | User story |
|---|---|
| 1 | As a user, I want to navigate to “The Weather Archive” application in the browser and see a logo and a search bar with a button. (similar to the Google Homepage). |
| 2 | As a user, I would like to type into the search bar and to retrieve autocomplete results (topics e.g. cities) in a list. |
| 3 | As a user, I am only able to choose topics (e.g. cities) from the autocomplete. |
| 4 | As a user, I want to retrieve an error message when I am searching for a topic that is not in the autocomplete list. |
| 5 | As a user, I would like to be taken to a new site when I select a valid topic from the autocomplete and click on the search button. |
| 6 | As a user, I would like to see a heading (topic, e.g. Vienna), a video (a compilation of the time period), a plot of the metadata (temperature, humidity, air pressure - of that time period), a date-picker, and a slider to select the hour of the day on the new page. |
| 7 | As a user, I am only able to select dates that are available. |
| 8 | As a user, I can only select hours that are available for the selected date. |
| 9 | As a user, I want to see the logo of “The Weather Archive” on the new page so that I can navigate back to the homepage when I click on it. |
| 10 | As a user, I would like to receive good (human-readable) error messages when something goes wrong. |

#### Webcam (Stories 11-13)

| # | User story |
|---|---|
| 11 | As a webcam, I would like to be able to communicate via a RESTful Interface to POST data (an image, the topic, and metadata) to the API. |
| 12 | As a webcam, I want to use an API key when communicating with the API to ensure only authenticated users can POST data. |
| 13 | As a webcam, I would like to receive good error codes when something goes wrong. |

#### API (Stories 14-21)

| # | User story |
|---|---|
| 14 | As API, I would like to be able to store an image in an object storage. |
| 15 | As API, I want to be able to store data (image location, topic, timestamps, metadata) in a database |
| 16 | As API, I would like to be able to retrieve the data from the database |
| 17 | As API, I would like to be able to retrieve data from the S3 Bucket |
| 18 | As API, I want to be able to store data in the Redis Cache |
| 19 | As API, I would like to be able to retrieve data from the Cache |
| 20 | As API, I will not access the DB if the requested topic and time period is already in the Redis cache |
| 21 | As API, I will return the cached results if the requested topic and time period is already in the Redis cache |

#### PictureService (Stories 22-25)

| # | User story |
|---|---|
| 22 | As PictureService, I want to get notified when a new entry was made to the database (e.g. image location) |
| 23 | As PictureService, I would like to be able to retrieve data from the S3 Bucket |
| 24 | As PictureService, I would like to be able to store data in the S3 Bucket |
| 25 | As PictureService, I want to be able to resize an image (compress) |

#### VideoService (Stories 26-30)

| # | User story |
|---|---|
| 26 | As VideoService, I would like to be scheduled for a specific time period |
| 27 | As VideoService, I would like to be able to read the database |
| 28 | As VideoService, I would like to be able to create a video based on the images of that topic (that were sent from the webcam). |
| 29 | As VideoService, I will only create a video per time period (so a picture that was already used in a past video will not be used for the new schedule). |
| 30 | As VideoService, I want to be able to store a video in a S3 Bucket |

## 1.2 Quality Goals

| Priority | Quality goal | Motivation / related requirements |
|---|---|---|
| 1 | Usability | Browser-accessible UI with a simple Google-like home page, autocomplete topic selection, and navigation back to home via logo (Stories 1-6, 9). |
| 2 | Correctness / data consistency in UI | Users can only choose valid topics and only select dates/hours that are available (Stories 2-4, 7-8). |
| 3 | Security (ingestion) | Only authenticated webcams can POST data using an API key (Stories 11-12). |
| 4 | Performance / efficiency | Cached results are used for already-cached topic/time periods; DB is not accessed on cache hit (Stories 18-21). |
| 5 | Understandable error handling | Human-readable errors for users and good error codes for webcam/API clients (Stories 10, 13). |

## 1.3 Stakeholders

| Role | Name / contact | Expectations |
|---|---|---|
| Client | Austrian company that installed the webcams | A web application that displays historical weather data (video + hourly-averaged plots) from its webcams. |
| User | — | Browse historical weather data by city/topic; see video and weather plots; get clear error messages. |
| Webcam (device/operator) | Webcams of the client company | Reliably POST image + topic + metadata via REST API using an API key; receive clear error codes. |
| Project team / DevOps | Maximilian Prawda, Andrij Romashchuk, Wenhao Wen, Michael Stangl | Implement the specified functionality using the required technologies; keep the solution simple and complete; run and maintain AWS/Redis components, scheduled video generation, and storage. |

<!-- pagebreak -->

<a id="section-constraints"></a>

# 2. Constraints

## 2.1 Technical Constraints

| ID | Constraint | Background / motivation |
|---|---|---|
| C‑01 | Object storage must be AWS S3; metadata storage must be AWS RDS Postgres; AWS Lambdas must be used where possible. | Technical specification. |
| C‑02 | Caching must use Redis Cloud (Redis). | Technical specification. |
| C‑03 | The archive must be accessible through a web browser (HTML/JS/CSS). | Technical specification; no client installation possible. Implemented as an Angular/TypeScript SPA, which builds to HTML/CSS/JS. |
| C‑04 | No programming language is prescribed. | Technical specification; the team's choice is documented in [Section 4](#section-solution-strategy). |

## 2.2 Organizational Constraints

| ID | Constraint | Background / motivation |
|---|---|---|
| C‑05 | `WeatherArchive.puml` is the source of truth for diagrams; documentation follows arc42. | Team convention; keeps diagrams and text in sync. |

## 2.3 Assumptions and Volumetrics

Only the picture interval is stated by the specification. All other numbers are derived from it or are working assumptions; they size ingestion, storage and video generation.

| Quantity | Value | Source / note |
|---|---|---|
| Picture interval | 5 minutes | Specification — no live streaming, single pictures instead. |
| Pictures per webcam per day | 288 | Derived: 24 h × 60 / 5. |
| Pictures per webcam per hour | 12 | Derived: 60 / 5 — frame count of a one-hour video, sample count for one hourly average. |
| Fleet size | 6 configured topics (Vienna, Berlin, Paris, London, Amsterdam, Peking); additional major cities worldwide TBD | Assumption — drives S3 layout, scheduler fan-out and render cost (AD-05). |
| Image resolution / file size | High resolution; pixels and bytes TBD | Specification — motivates compression (AD-04) and direct upload to S3 (AD-07). |
| Metadata per picture | Temperature, humidity, air pressure, timestamp, plus topic and image location | Specification (Stories 14-15). |
| Retention | Unbounded historical archive; no deletion policy defined | Assumption — storage grows monotonically. |

<!-- pagebreak -->

# 3. Context and Scope

**Out of scope:** live streaming or live viewing of webcam footage — the webcams deliberately send single pictures every 5 minutes instead of a stream, so the system is a historical archive without live feeds or real-time views. Also out of scope: topics other than the cities with installed webcams, and clients other than the browser web application.

## 3.1 Business Context

The Weather Archive collects webcam images and weather metadata from city webcams and provides a browser-based interface for users to explore historical weather visuals and aggregated values. In the business context the system is a black box; its internal structure is shown in [Section 5](#section-building-block-view).

```plantuml
@startuml
left to right direction
actor "User" as User
actor "Webcam" as Webcam <<Technology>>

rectangle "The Weather Archive" as WA

User --> WA : Search topic, select date/hour
WA --> User : Topic page with video, plot, errors
Webcam --> WA : Image + topic + metadata (API key)
WA --> Webcam : Success / error code
@enduml
```

| Neighbor | Input to system | Output from system |
|---|---|---|
| User | Search topic (city), select date/hour | Web page with topic, video, metadata plot (hourly averages), available dates/hours, human-readable errors |
| Webcam | Image, topic, metadata (timestamp, temperature, humidity, air pressure, …), API key | Acceptance/processing result, good error codes on failure |

## 3.2 Technical Context

**Technical context — externally visible containers and their technical interfaces:**

```plantuml
@startuml
skinparam defaultFontSize 12
skinparam componentStyle rectangle
top to bottom direction

actor "User" as User
actor "Webcam\n<<HTTP client>>" as Webcam

rectangle "The Weather Archive" as WA {
  component "FrontendWebApplication\n<<Angular, TypeScript>>" as Frontend
  component "APIService\n<<API Gateway + Lambdas>>" as API
}

rectangle "AWS managed services" as AWS {
  database "ObjectStorage\n<<S3>>" as S3
  database "Database\n<<Postgres>>" as DB
}

rectangle "Redis Cloud" as RedisCloud {
  database "Cache\n<<Redis>>" as Redis
}

User --> Frontend : HTTPS
Frontend -right-> API : HTTPS GET
Webcam --> API : HTTPS POST\n+ API key
User ..> S3 : HTTPS GET video\n(presigned URL)
Webcam ..> S3 : HTTPS PUT image\n(presigned URL)
API --> S3 : S3 API\n(HTTPS)
API --> DB : SQL\n(TLS)
API --> Redis : Redis protocol\n(TLS)
@enduml
```

| Interface | Channel / technology | Input/Output mapping |
|---|---|---|
| User → Frontend | Browser, HTTPS, Angular/TypeScript SPA (HTML/CSS/JS output) | Requests pages; receives search, topic page, video, plot, date-picker, hour slider. |
| User → ObjectStorage | HTTPS GET on a presigned URL (AD-07) | Loads the video of the selected period. |
| Frontend → APIService | HTTPS (GET) | Requests topics/autocomplete, availability, video/plot data; receives JSON data. |
| Webcam → APIService | REST over HTTPS, API key | Topic + metadata in; presigned upload URL or error code out (AD-07). |
| Webcam → ObjectStorage | HTTPS PUT on a presigned URL (AD-07) | Original image in; success/error code out. |
| APIService → ObjectStorage | S3 API over HTTPS | Creates presigned upload/download URLs; reads objects. |
| APIService → Database | SQL over TLS | Put/read image location, topic, timestamp, metadata. |
| APIService ↔ Cache | Redis protocol over TLS | Get cached result; put cache entry on miss. |

Internal decomposition — PictureService, VideoService, Scheduler, and their event/trigger flows — is described in [Section 5](#section-building-block-view) and is not repeated here.

> **Current draft status:** the frontend draft is a static Angular component. It does not yet call the APIService, so the `Frontend → APIService` interfaces above describe the target design, not the current implementation. See the [FrontendWebApplication status note](#frontendwebapplication-status) in Section 5.

<!-- pagebreak -->

<a id="section-solution-strategy"></a>

# 4. Solution Strategy

## 4.1 Guiding principle: serverless

All application logic runs in AWS Lambdas (C-01), triggered by API Gateway, S3 events and an EventBridge schedule. Only the database (RDS Postgres) and the cache (Redis Cloud) are always-on services, as required by C-01 and C-02.

## 4.2 Technology decisions

| Topic | Decision |
|---|---|
| Frontend | Angular + TypeScript SPA (C-03), hosted on AWS Amplify Hosting (see [`amplify-setup.md`](amplify-setup.md)). |
| Backend language | TypeScript on the Node.js Lambda runtime. |
| Image compression | `sharp` in the PictureService Lambda. |
| Video rendering | FFmpeg as Lambda layer in the VideoService Lambda. |
| Plot | Chart.js in the frontend. |

## 4.3 Decomposition

The system is cut along the three data flows of the specification:

1. **Ingestion** — webcam → API Gateway (API key) → `ingest` Lambda → Postgres entry + presigned S3 upload (AD-01, AD-07).
2. **Processing** — S3 upload → PictureService (compression, AD-04); hourly EventBridge rule → VideoService (video per topic and hour, AD-05).
3. **Reading** — browser → API Gateway → read Lambdas → Redis (cache-aside) → Postgres; video delivered via presigned S3 URL (AD-03, AD-07).

## 4.4 Quality goals and the measures that address them

| Quality goal | Measures |
|---|---|
| Usability | Google-like home page, autocomplete topic search, one detail page per topic with date-picker, hour slider, video and plot (AD-06). |
| Correctness in UI | Only valid topics and available dates/hours can be selected (AD-06). |
| Security (ingestion) | API key on the ingestion endpoint (AD-01); presigned upload URLs (AD-07); database only reachable inside the VPC (AD-08). |
| Performance / efficiency | Cache-aside in Redis, no DB access on cache hit (AD-03); compressed images and pre-rendered videos (AD-04, AD-05); media delivered directly from S3 (AD-07). |
| Understandable error handling | Human-readable messages in the UI, good error codes for API clients (AD-06). |

<!-- pagebreak -->

<a id="section-building-block-view"></a>

# 5. Building Block View

## 5.1 Whitebox Overall System

### Overview diagram

```plantuml
@startuml
skinparam defaultFontSize 12
skinparam componentStyle rectangle
top to bottom direction

actor "User" as User
actor "Webcam\n(fleet)" as Webcam

rectangle "Amazon Web Services" as AWS {
  component "FrontendWebApplication\n<<Angular, Amplify Hosting>>" as Frontend
  component "APIService\n<<API Gateway + Lambdas>>" as API
  database "Database\n<<RDS Postgres>>" as DB
  database "ObjectStorage\n<<S3>>" as S3
  component "PictureService\n<<Lambda>>" as Picture
  component "VideoService\n<<Lambda>>" as Video
  component "Scheduler\n<<EventBridge rule>>" as Scheduler
}

rectangle "Redis Cloud" as RedisCloud {
  database "Cache\n<<Redis>>" as Redis
}

User --> Frontend : HTTPS GET
User ..> S3 : video\n(presigned)
Frontend --> API : GET topics /\navailability / data
Webcam --> API : POST metadata\n(API key)
Webcam ..> S3 : PUT image\n(presigned)
API --> DB : store / read\nmetadata
API --> S3 : presign URLs
API -left-> Redis
S3 --> Picture : ObjectCreated\n(originals/)
Picture --> S3 : store compressed
Picture --> DB : update entry
Scheduler -right-> Video : hourly cron
Video --> DB : read / mark entries
Video --> S3 : read images /\nstore MP4
@enduml
```

*Source: `WeatherArchive.puml`.*

<a id="deviations-from-the-specification-diagram"></a>

### Deviations from the specification diagram

The diagram above starts from the diagram in the specification but deviates in three points:

1. **PictureService and VideoService access S3 and the DB directly** instead of going through the APIService. Stories 23, 24 and 27 explicitly give both services read/write access to S3 and the database.
2. **The schedule is a separate Scheduler building block** (an EventBridge rule) that triggers the VideoService, instead of a time-based event sent to the APIService. Story 26 asks for the VideoService itself to be scheduled.
3. **Images and videos bypass the APIService** (webcam PUT and browser GET on presigned S3 URLs) because of the Lambda payload limit (AD-07). PictureService is therefore notified by the S3 upload of the new entry's image instead of by the DB insert itself (AD-04).

The frontend is drawn as one component instead of `<<HTML, JS, CSS>>` (it is an Angular build of exactly those files), and the webcams are drawn as one fleet actor.

### Contained building blocks

| Building block | Responsibility |
|---|---|
| FrontendWebApplication | Angular browser UI for home/search, autocomplete, topic detail page (video, plot, date-picker, hour slider), navigation and human-readable errors. Hosted on Amplify. |
| APIService | API Gateway with Lambdas for webcam ingestion (API key) and frontend reads; uses Redis cache; issues presigned S3 URLs. |
| ObjectStorage (S3) | Stores original images, compressed images and generated videos (prefixes `originals/`, `compressed/`, `videos/`). |
| Database (Postgres) | Stores image location, topic, timestamps, and weather metadata; source for available dates/hours and video generation inputs. |
| Cache (Redis) | Caches topic/time-period query results for fast retrieval. |
| PictureService | Compresses/resizes newly uploaded images and stores the compressed output in S3. |
| VideoService | Scheduled generation of per-topic/per-hour videos from the compressed images; stores videos in S3. |
| Scheduler | EventBridge rule that triggers the VideoService every hour. |

### Important interfaces

| Interface | Description |
|---|---|
| Webcam ingestion API | `POST /images` with topic and metadata; requires API key; returns a presigned upload URL or a good error code. |
| Frontend read API | `GET /topics`, `GET /availability`, `GET /data` (details in [5.2](#section-level-2)). |
| Storage interfaces | S3 object read/write (incl. presigned URLs); Postgres read/write; Redis get/put. |
| Processing triggers | S3 `ObjectCreated` on `originals/` → PictureService; EventBridge schedule → VideoService. |

### FrontendWebApplication (black box)

**Purpose/Responsibility:** Provide the browser-based Weather Archive UI as an Angular/TypeScript single-page application, hosted on AWS Amplify.

**Interface(s):** Target: HTTP GET to APIService; video via presigned S3 URL; renders pages in browser.

**Fulfilled requirements (design target):** Stories 1-10. Displays logo/search/home, autocomplete topics, validates selectable topics, navigates to topic page, shows heading/video/plot/date-picker/hour slider, restricts to available dates/hours, navigates home via logo, shows human-readable errors.

<a id="frontendwebapplication-status"></a>

**Current implementation status (draft):** The draft is a static Angular component and does not yet reach the target above. Implemented: Story 1 (logo, search bar, button) and partly Story 4 (a "City not found" message). Not yet implemented: Stories 2-3 (autocomplete / select-only), 5 (navigation to a detail page), 6-8 (detail page, video, plot, date-picker, hour slider), 9 (logo as home link) and 10 (full human-readable error handling). It uses a hardcoded six-city list (Vienna, Berlin, Paris, London, Amsterdam, Peking) with exact-match validation, makes no APIService calls (no HTTP client configured), and has no routing.

### APIService (black box)

**Purpose/Responsibility:** Central backend API for ingestion and read access.

**Interface(s):** REST POST (webcam), HTTP GET (frontend), S3/DB/Redis access.

**Fulfilled requirements:** Stories 11-21. Accepts webcam POST data, enforces API key, returns good error codes, lets the webcam store the image in S3 (presigned URL) and stores metadata in Postgres, retrieves from DB/S3, uses Redis cache, skips DB and returns cached result on cache hit.

### ObjectStorage (S3) (black box)

**Purpose/Responsibility:** Persistent object storage for images and videos.

**Interface(s):** S3 object APIs (put/get), presigned URLs, `ObjectCreated` event notifications.

**Fulfilled requirements:** Stories 14, 17, 23, 24, 30 (and supports 25, 28 by storing processed media).

### Database (Postgres) (black box)

**Purpose/Responsibility:** Persistent relational storage for metadata and media references.

**Interface(s):** SQL read/write.

**Fulfilled requirements:** Stories 15, 16, 27 (and supports 7, 8, 22, 28, 29 by providing entries and available periods).

### Cache (Redis) (black box)

**Purpose/Responsibility:** Cache topic/time-period query results.

**Interface(s):** Redis GET/PUT.

**Fulfilled requirements:** Stories 18-21 (together with the APIService).

### PictureService (black box)

**Purpose/Responsibility:** Compress/resize ingested images.

**Interface(s):** Triggered by S3 `ObjectCreated` on `originals/` (the image of a new DB entry has arrived); reads/writes S3; updates the DB entry.

**Fulfilled requirements:** Stories 22-25.

### VideoService (black box)

**Purpose/Responsibility:** Generate one video per topic and hour.

**Interface(s):** Scheduled trigger; reads DB; reads compressed images and writes videos in S3.

**Fulfilled requirements:** Stories 26-30.

### Scheduler (black box)

**Purpose/Responsibility:** Invoke the VideoService every hour, a few minutes after the full hour.

**Interface(s):** EventBridge rule with Lambda target.

**Fulfilled requirements:** Story 26.

<a id="section-level-2"></a>

## 5.2 Level 2

### 5.2.1 APIService (whitebox)

```plantuml
@startuml
skinparam defaultFontSize 12
skinparam componentStyle rectangle
top to bottom direction

actor "Webcam" as Webcam
component "FrontendWebApplication" as Frontend

rectangle "APIService" {
  component "API Gateway\n<<REST, API key + usage plan>>" as APIGW
  component "ingest\n<<Lambda>>" as Ingest
  component "getTopics\n<<Lambda>>" as Topics
  component "getAvailability\n<<Lambda>>" as Avail
  component "getTopicData\n<<Lambda>>" as Data
}

database "Postgres" as DB
database "Redis Cloud" as Redis
database "S3 media bucket" as S3

Webcam --> APIGW : POST /images
Frontend --> APIGW : GET /topics,\n/availability, /data
APIGW --> Ingest
APIGW --> Topics
APIGW --> Avail
APIGW --> Data
Ingest --> DB : INSERT picture
Ingest --> S3 : presign PUT
Topics --> Redis
Avail --> Redis
Data --> Redis
Topics --> DB
Avail --> DB
Data --> DB
Data --> S3 : presign GET
@enduml
```

| Route | API key | Lambda | Purpose |
|---|---|---|---|
| `POST /images` | required | `ingest` | Store topic + metadata, return a presigned upload URL for the image (AD-07). |
| `GET /topics` | — | `getTopics` | Topics for the autocomplete. |
| `GET /availability` | — | `getAvailability` | Available dates and hours of a topic. |
| `GET /data` | — | `getTopicData` | Video URL (presigned) and hourly averages for a topic and period. |

**Meaning of the plot.** The date-picker and the hour slider select one hour. The video shows that hour. The plot shows the 24 hourly averages (temperature, humidity, air pressure) of the selected day with the selected hour highlighted.

### 5.2.2 ObjectStorage (S3 layout)

| Prefix | Written by | Content |
|---|---|---|
| `originals/` | Webcam (presigned PUT) | Original high-resolution images. |
| `compressed/` | PictureService | Compressed images. |
| `videos/` | VideoService | Generated videos. |

The frontend is not stored in this bucket; it is hosted on AWS Amplify.

### 5.2.3 Database (table sketch)

| Table | Columns |
|---|---|
| `picture` | `topic`, `ts`, `original_key`, `compressed_key`, `used_in_video`, `temp`, `humidity`, `pressure` |
| `video` | `topic`, `period`, `video_key` |

<!-- pagebreak -->

# 9. Architecture Decisions

Important, expensive or risky architecture decisions, recorded as lightweight decision records (arc42 9.1). Mandated technologies are captured as constraints in [Section 2](#section-constraints) and are not repeated here.

| ID | Title | Status | Related requirements |
|---|---|---|---|
| AD-01 | REST ingestion API secured by API key | Accepted | Stories 11-13 |
| AD-02 | Images in S3, metadata in Postgres | Accepted | Stories 14-17 |
| AD-03 | Cache-aside for topic/time-period reads | Accepted | Stories 18-21 |
| AD-04 | Image compression triggered by the S3 upload | Accepted | Stories 22-25 |
| AD-05 | Hourly MP4 video generation | Accepted | Stories 26-30 |
| AD-06 | Validated selection and tiered error messages | Accepted | Stories 2-4, 7-8, 10, 13 |
| AD-07 | Media transfer via presigned S3 URLs | Accepted | Stories 6, 11, 14, 17 |
| AD-08 | Lambdas in a VPC with NAT gateway | Accepted | Stories 15-21, 27 |

## 9.1 Decision Records

### AD-01 — REST ingestion API secured by API key

*Status:* Accepted · *Related requirements:* Stories 11-13

**Context**
Webcams post data unattended, around the clock, from city networks over the public internet. Unauthenticated or misconfigured devices must be rejected with clear error codes. *Assumptions (not stated in the specification):* the webcam firmware can only send simple HTTP requests, and the fleet is operator-owned and known in advance (the company installed the webcams), so keys can be issued per device.

**Decision**
Expose a RESTful HTTPS endpoint on API Gateway that accepts topic + metadata and authenticates callers with an API key (API Gateway API key with usage plan); return good error codes on failure. The image itself is uploaded via a presigned URL returned by this endpoint (AD-07).

**Alternatives considered**
OAuth2 client credentials (webcams cannot run a token flow; heavier ops) · mutual TLS with per-device certificates (strongest, but certificate distribution/rotation for many devices is expensive) · IP allowlist (breaks on dynamic city uplinks).

**Consequences**
*Easier:* trivial adoption by webcam operators, stateless key validation at API Gateway, no session handling.
*Harder:* key rotation and revocation are manual and undocumented so far; a leaked key is only detectable statistically; key material must be held in secrets management rather than configuration files.

### AD-02 — Images in S3, metadata in Postgres

*Status:* Accepted · *Related requirements:* Stories 14-17

**Context**
Images are large binaries read as whole objects, while metadata is small, structured, and queried by topic and time range (availability, hourly averages, video assembly).

**Decision**
Store image objects in S3 and keep only the image location, topic, timestamps and weather metadata in Postgres.

**Alternatives considered**
Images as Postgres `bytea` columns (no independent scaling, DB bloat, expensive whole-object reads) · metadata as S3 sidecar objects or object tags (no efficient range/aggregate queries) · a single document store for both (contradicts constraint C-01).

**Consequences**
*Easier:* cheap object storage for media, direct retrieval for frontend and processing services, independent scaling of media and metadata, efficient SQL for availability and averages.
*Harder:* two stores can diverge — a failed DB write leaves an orphaned S3 object (and vice versa); there is no cross-store transaction, so deletes and reprocessing must be coordinated.

### AD-03 — Cache-aside for topic/time-period reads

*Status:* Accepted · *Related requirements:* Stories 18-21

**Context**
Repeated reads of the same topic and period are frequent and return identical results; the DB query is the expensive part, and Story 20 explicitly forbids a DB access on a cache hit.

**Decision**
Check Redis first; on a hit return the cached result and skip the DB; on a miss load from DB/S3, return the result, and write it to Redis.

**Alternatives considered**
Write-through cache on ingestion (adds a write path for data that may never be read) · TTL-only caching without skipping the DB (violates Story 20) · no cache (fails the efficiency quality goal).

**Consequences**
*Easier:* DB load and read latency drop; Story 20 is satisfied structurally rather than by convention; video and plot data for popular periods is served cheaply.
*Harder:* newly ingested images can be invisible in already-cached periods until the entry expires or is invalidated, so a TTL/invalidation rule must be defined; Redis becomes a runtime dependency whose outage must degrade to the uncached path; the `topic + period` cache key is a contract between the read endpoints of the APIService.

### AD-04 — Image compression triggered by the S3 upload

*Status:* Accepted · *Related requirements:* Stories 22-25

**Context**
Original webcam images are larger than needed for display and video assembly, but compression must not delay ingestion or block the webcam's POST. Story 22 asks for a notification on a new DB entry. According to the course FAQ, a trigger on RDS inserts may not work and the event source may be chosen freely. Because of AD-07 the DB entry is created *before* the image exists in S3, so an event on the insert would fire too early.

**Decision**
PictureService is triggered by an S3 `ObjectCreated` event on the prefix `originals/`, i.e. when the image of the new DB entry has arrived. It reads the original from S3, compresses/resizes it, stores the compressed variant under `compressed/` (keeping the original) and updates the DB entry.

**Alternatives considered**
`ingest` Lambda writes the DB entry and then invokes PictureService asynchronously (closest to Story 22, but fires before the upload) · Postgres trigger via the RDS `aws_lambda` extension (extra IAM and network effort; also fires before the upload) · compress synchronously during upload in the API (adds upload latency, couples ingestion to image processing) · compress in the webcam (untrusted clients, inconsistent results) · nightly batch compression (images unavailable for hours).

**Consequences**
*Easier:* ingestion stays fast; the trigger fires exactly when the image is available; the untouched original remains available for reprocessing; compression scales independently.
*Harder:* deviates from the wording of Story 22 (justified above); the compressed variant is eventually consistent, so readers must tolerate "compressed not yet available"; event delivery is at-least-once, so the Lambda must be idempotent; PictureService needs DB access and therefore runs in the VPC (AD-08).

### AD-05 — Hourly MP4 video generation

*Status:* Accepted · *Related requirements:* Stories 26-30

**Context**
Users consume one video per topic and period. Rendering is long-running and expensive, and Story 29 forbids reusing a picture that already appeared in a past video. The course FAQ asks for a schedule (EventBridge/CloudWatch schedules), an adequate timespan and a format the browser can play. The UI selects one date and one hour (Stories 6-8), so timespan and UI must match.

**Decision**
- **Period:** one video per topic and hour. 12 pictures per hour give a video of about 3 s at 4 fps.
- **Trigger:** EventBridge rule a few minutes after every full hour (e.g. `cron(5 * * * ? *)`), so that the PictureService has finished.
- **Input:** the compressed images.
- **Format:** MP4 with H.264 (`yuv420p`, `+faststart`), created with FFmpeg as Lambda layer.
- **No reuse:** pictures already used in a video are marked (`used_in_video`) and excluded.

**Alternatives considered**
Render on the first user request (unbounded latency plus duplicate work for concurrent viewers) · assemble the video in the browser (infeasible for hundreds of images) · continuous streaming pipeline (over-engineered for the required scope).

**Consequences**
*Easier:* predictable, off-peak load; reads become a plain object GET from S3; no rendering code path on the user-facing critical path.
*Harder:* the first viewer of a new period has to wait until the schedule has run; Lambda's 15-minute and memory limits cap how long a period may be; "no reuse" requires persisted per-image state (used flag) and makes re-runs for a corrected period non-trivial.

### AD-06 — Validated selection and tiered error messages

*Status:* Accepted · *Related requirements:* Stories 2-4, 7-8, 10, 13

**Context**
Users may only choose topics that exist and dates/hours that actually have data (Stories 2-4, 7-8); errors must be human-readable for users but machine-parseable for webcams (Stories 10, 13).

**Decision**
The frontend offers only valid topics (autocomplete) and only available dates/hours (date-picker, hour slider); error messages are tiered — human-readable text for the UI, good HTTP error codes for API and webcam clients.

**Alternatives considered**
Server-side validation only, surfacing errors after submit (extra round trips, invalid selections look like system failures) · free-text topic/date entry with a "no data" page (contradicts Stories 2-4).

**Consequences**
*Easier:* fewer error paths in the UI because invalid input cannot be produced; separate endpoints serve the autocomplete (`GET /topics`) and the pickers (`GET /availability`).
*Harder:* the frontend needs the availability data up front (an additional round trip per topic), that data must be fresh, and it interacts with caching (AD-03) — stale availability would allow selections that lead nowhere.

### AD-07 — Media transfer via presigned S3 URLs

*Status:* Accepted · *Related requirements:* Stories 6, 11, 14, 17

**Context**
The pictures are high resolution. API Gateway accepts payloads up to 10 MB, but a synchronous Lambda invocation is limited to 6 MB for request and response, and binary data sent as Base64 grows by about 33 %. Uploading an image through API Gateway into a Lambda can therefore fail; the same limit applies to returning a video through a Lambda response.

**Decision**
- **Upload:** the webcam calls `POST /images` with topic and metadata (API key). The API stores the entry and returns a presigned S3 PUT URL; the webcam uploads the image directly to S3.
- **Delivery:** `GET /data` returns a presigned S3 GET URL for the video; the browser loads the video directly from S3.

**Alternatives considered**
Image as Base64 in the POST body (fails for large images) · CloudFront URL for video delivery (possible later optimisation).

**Consequences**
*Easier:* no size limit from Lambda; less Lambda runtime; the bucket stays private.
*Harder:* ingestion is a two-step flow for the webcam; an entry can exist without an image if the upload fails (AD-02).

### AD-08 — Lambdas in a VPC with NAT gateway

*Status:* Accepted · *Related requirements:* Stories 15-21, 27

**Context**
RDS Postgres runs in a VPC, so the Lambdas that access the database must also run in the VPC. Inside a VPC a Lambda has no internet access by default, but Redis Cloud is outside AWS and S3 must be reachable.

**Decision**
Lambdas run in private subnets of the VPC. They reach Redis Cloud through a NAT gateway and S3 through a VPC endpoint. This is implemented in `terraform/main.tf`.

**Alternatives considered**
Publicly accessible RDS (exposes the database to the internet).

**Consequences**
*Easier:* the database is never exposed to the internet.
*Harder:* the NAT gateway costs money even when idle.

## 9.2 Notes / open points (draft)

- The exact API payload schemas and error codes are not specified yet; they should return the data needed by the UI (topics, availability, video, hourly averages).
- Cache invalidation/TTL for topic/time-period results (AD-03) still needs a concrete rule.
- The Terraform draft still routes all API calls to one placeholder Lambda, uses `rate(1 hour)` for the schedule and has no S3 event for the PictureService; it must be aligned with AD-04, AD-05 and section 5.2.

<!-- pagebreak -->

# 12. Glossary

| Term | Definition |
|---|---|
| Topic | A city with an installed webcam (e.g. Vienna). |
| Time period | One hour of one day for one topic; the unit of a video and of the hour slider. |
