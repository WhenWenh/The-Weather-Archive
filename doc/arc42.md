# The Weather Archive — arc42 Architecture Documentation

> **Document status.** This file is the single source of truth for the project: it bundles the
> complete specification (overview, goal, constraints, user groups, user stories) with the arc42
> architecture documentation, and supersedes the former separate `spec.md`.
>
> **Documentation scope** (spec §6): Sections 4 (Solution Strategy) and 5 (Building Block View) are
> mandatory and complete here. Sections 6–8 (Runtime View, Deployment View, Crosscutting Concepts)
> are deliberately omitted at this draft stage.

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

### Functional requirements (User Stories, word-for-word)
1. As a user, I want to navigate to “The Weather Archive” application in the browser and see a logo and a search bar with a button. (similar to the Google Homepage).
2. As a user, I would like to type into the search bar and to retrieve autocomplete results (topics e.g. cities) in a list.
3. As a user, I am only able to choose topics (e.g. cities) from the autocomplete.
4. As a user, I want to retrieve an error message when I am searching for a topic that is not in the autocomplete list.
5. As a user, I would like to be taken to a new site when I select a valid topic from the autocomplete and click on the search button.
6. As a user, I would like to see a heading (topic, e.g. Vienna), a video (a compilation of the time period), a plot of the metadata (temperature, humidity, air pressure - of that time period), a date-picker, and a slider to select the hour of the day on the new page.
7. As a user, I am only able to select dates that are available.
8. As a user, I can only select hours that are available for the selected date.
9. As a user, I want to see the logo of “The Weather Archive” on the new page so that I can navigate back to the homepage when I click on it.
10. As a user, I would like to receive good (human-readable) error messages when something goes wrong.
11. As a webcam, I would like to be able to communicate via a RESTful Interface to POST data (an image, the topic, and metadata) to the API.
12. As a webcam, I want to use an API key when communicating with the API to ensure only authenticated users can POST data.
13. As a webcam, I would like to receive good error codes when something goes wrong.
14. As API, I would like to be able to store an image in an object storage.
15. As API, I want to be able to store data (image location, topic, timestamps, metadata) in a database
16. As API, I would like to be able to retrieve the data from the database
17. As API, I would like to be able to retrieve data from the S3 Bucket
18. As API, I want to be able to store data in the Redis Cache
19. As API, I would like to be able to retrieve data from the Cache
20. As API, I will not access the DB if the requested topic and time period is already in the Redis cache
21. As API, I will return the cached results if the requested topic and time period is already in the Redis cache
22. As PictureService, I want to get notified when a new entry was made to the database (e.g. image location)
23. As PictureService, I would like to be able to retrieve data from the S3 Bucket
24. As PictureService, I would like to be able to store data in the S3 Bucket
25. As PictureService, I want to be able to resize an image (compress)
26. As VideoService, I would like to be scheduled for a specific time period
27. As VideoService, I would like to be able to read the database
28. As VideoService, I would like to be able to create a video based on the images of that topic (that were sent from the webcam).
29. As VideoService, I will only create a video per time period (so a picture that was already used in a past video will not be used for the new schedule).
30. As VideoService, I want to be able to store a video in a S3 Bucket

## 1.2 Quality Goals

| Priority | Quality goal | Motivation / related requirements |
|---|---|---|
| 1 | Usability | Browser-accessible UI with a simple Google-like home page, autocomplete topic selection, and navigation back to home via logo (Stories 1-6, 9). |
| 2 | Correctness / data consistency in UI | Users can only choose valid topics and only select dates/hours that are available (Stories 2-4, 7-8). |
| 3 | Security (ingestion) | Only authenticated webcams can POST data using an API key (Stories 11-12). |
| 4 | Performance / efficiency | Cached results are used for already-cached topic/time periods; DB is not accessed on cache hit (Stories 18-21). |
| 5 | Understandable error handling | Human-readable errors for users and good error codes for webcam/API clients (Stories 10, 13). |

## 1.3 Stakeholders

| Role/Name | Contact | Expectations |
|---|---|---|
| User | TBD | Browse historical weather data by city/topic; see video and weather plots; get clear error messages. |
| Webcam (device/operator) | TBD | Reliably POST image + topic + metadata via REST API using an API key; receive clear error codes. |
| Project team / developers | TBD | Implement the specified functionality using the required technologies; keep the solution simple and complete. |
| Operators / maintainers | TBD | Run and maintain AWS/Redis components, scheduled video generation, and storage. |

<a id="section-constraints"></a>

# 2. Constraints

## 2.1 Technical Constraints

| ID | Constraint | Background / motivation |
|---|---|---|
| C-01 | Object storage must be AWS S3; metadata storage must be AWS RDS Postgres; AWS Lambdas must be used where possible. | Technical specification. |
| C-02 | Caching must use Redis Cloud (Redis). | Technical specification. |
| C-03 | The archive must be accessible through a web browser (HTML/JS/CSS). | Technical specification; no client installation possible. Implemented as an Angular/TypeScript SPA, which builds to HTML/CSS/JS. |
| C-04 | No programming language is prescribed. | Technical specification; leaves implementation choice to the team. |

## 2.2 Organizational Constraints

| ID | Constraint | Background / motivation |
|---|---|---|
| C-05 | `WeatherArchive.puml` is the source of truth for diagrams; documentation follows arc42. | Team convention; keeps diagrams and text in sync. |

## 2.3 Assumptions and Volumetrics

Derived from the specification (one picture every 5 minutes per webcam). These numbers size ingestion, storage and video generation; only the first two are stated by the specification, the rest are working assumptions.

| Quantity | Value | Source / note |
|---|---|---|
| Picture interval | 5 minutes | Specification — no live streaming, single pictures instead. |
| Pictures per webcam per day | 288 | 24 h × 60 / 5. |
| Pictures per webcam per hour | 12 | 60 / 5 — frame count of a one-hour video, sample count for one hourly average. |
| Fleet size | 6 configured topics (Vienna, Berlin, Paris, London, Amsterdam, Peking); additional major cities worldwide TBD | Assumption — drives S3 layout, scheduler fan-out and render cost (AD-05). |
| Image resolution / file size | High resolution; pixels and bytes TBD | Specification — motivates compression (AD-04). |
| Metadata per picture | Temperature, humidity, air pressure, timestamp, plus topic and image location | Specification (Stories 14-15). |
| Retention | Unbounded historical archive; no deletion policy defined | Assumption — storage grows monotonically. |

# 3. Context and Scope

**Out of scope:** live streaming or live viewing of webcam footage — the webcams deliberately send single pictures every 5 minutes instead of a stream, so the system is a historical archive without live feeds or real-time views. Also out of scope: topics other than the cities with installed webcams, and clients other than the browser web application.

## 3.1 Business Context

The Weather Archive collects webcam images and weather metadata from city webcams and provides a browser-based interface for users to explore historical weather visuals and aggregated values.

**Business context diagram (from `WeatherArchive.puml`, simplified):**

```plantuml
@startuml
left to right direction
actor "User" as User
actor "Webcam" as Webcam <<Technology>>

rectangle "The Weather Archive" {
  component "FrontendWebApplication" as Frontend
  component "APIService" as API
}

User --> Frontend : Browse topics, view video/plots
Frontend --> API : Read requests (topics, data)
Webcam --> API : POST image + topic + metadata (API key)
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
left to right direction
actor "User" as User
actor "Webcam\n<<HTTP client>>" as Webcam

rectangle "The Weather Archive" as WA {
  component "FrontendWebApplication\n<<Angular, TypeScript>>" as Frontend
  component "APIService\n<<Multiple Lambdas>>" as API
}

cloud "AWS managed services" as AWS {
  database "ObjectStorage\n<<S3>>" as S3
  database "Database\n<<Postgres>>" as DB
}

cloud "Redis Cloud" as RedisCloud {
  database "Cache\n<<Redis>>" as Redis
}

User --> Frontend : HTTPS / Browser
Frontend --> API : HTTPS GET
Webcam --> API : HTTPS POST + API key
API --> S3 : S3 API over HTTPS
API --> DB : SQL over TLS
API <--> Redis : Redis protocol over TLS
@enduml
```

| Interface | Channel / technology | Input/Output mapping |
|---|---|---|
| User -> Frontend | Browser, HTTPS, Angular/TypeScript SPA (HTML/CSS/JS output) | Requests pages; receives search, topic page, video, plot, date-picker, hour slider. |
| Frontend -> APIService | HTTPS (GET) | Requests topics/autocomplete, availability, video/plot data; receives JSON data. |
| Webcam -> APIService | REST over HTTPS, API key | Image + topic + metadata in; success/error code out. |
| APIService -> ObjectStorage | S3 API over HTTPS | Put original images; get images/videos for reads. |
| APIService -> Database | SQL over TLS | Put/read image location, topic, timestamp, metadata. |
| APIService <-> Cache | Redis protocol over TLS | Get cached result; put cache entry on miss. |

Internal decomposition — PictureService, VideoService, Scheduler, and their event/trigger flows — is described in [Section 5](#section-building-block-view) and is not repeated here.

> **Current draft status:** the frontend draft is a static Angular component. It does not yet call the APIService, so the `Frontend -> APIService` interfaces above describe the target design, not the current implementation. See the [FrontendWebApplication status note](#frontendwebapplication-status) in Section 5.

# 4. Solution Strategy

| Goal / requirement | Solution approach |
|---|---|
| Browser-accessible web application | An Angular/TypeScript frontend web application (compiled to HTML/CSS/JS) served to users in the browser; it communicates with the backend via HTTP GET requests. |
| Webcam ingestion via REST | APIService exposes RESTful endpoints; webcams POST image + topic + metadata and authenticate with an API key. |
| Required technologies | Use AWS S3 (images/videos), AWS RDS Postgres (metadata), AWS Lambdas where possible (API/Picture/Video services), and Redis Cloud for cache. No programming language is prescribed. |
| Store images and metadata | API stores images in S3 and stores image location/topic/timestamp/metadata in Postgres. |
| Fast repeated reads / reduced DB load | API uses Redis cache (GET/PUT). For a requested topic and time period already in cache, API returns cached results and does not access the DB. |
| Image size reduction | PictureService is triggered on a new DB entry/image location, retrieves the original image from S3, compresses/resizes it, and stores the compressed result in S3. |
| Video generation | VideoService is time-scheduled for a specific period, reads relevant DB entries for the topic/period, creates a video from images for that topic/period, and stores the video in S3. A picture used in a past video is not reused for a new schedule. |
| Usable search and detail view | Frontend provides autocomplete topic search (only selectable topics), topic detail page with heading, video, metadata plot (hourly averages), date-picker, and hour slider; only available dates/hours are selectable. |
| Error handling | User-facing errors are human-readable; webcam/API errors return good error codes. |

<a id="section-building-block-view"></a>

# 5. Building Block View

## 5.1 Whitebox Overall System

***Overview Diagram***

The overall system decomposition follows `WeatherArchive.puml`: a browser frontend, an API layer, storage/cache components, and two processing services (picture compression and scheduled video generation).

```plantuml
@startuml
left to right direction
actor "User" as User
actor "Webcam" as Webcam <<Technology>>
cloud "Amazon Web Services" as AWS {
  component "FrontendWebApplication\n<<Angular, TypeScript>>" as Frontend
  component "APIService\n<<Multiple Lambdas>>" as API
  database "ObjectStorage\n<<S3>>" as S3
  database "Database\n<<Postgres>>" as DB
  component "PictureService\n<<Lambda>>" as Picture
  component "VideoService\n<<Lambda>>" as Video
  component "Scheduler\n<<Time-based trigger>>" as Scheduler
}
cloud "Redis Cloud" as RedisCloud {
  database "Cache\n<<Redis>>" as Redis
}
User --> Frontend : GET
Frontend --> API : GET
Webcam --> API : POST image + topic + metadata
API --> S3 : Store / Retrieve images
API --> DB : Store / Retrieve metadata
API <--> Redis : GET/PUT cached results
DB --> Picture : Event (New entry / image location)
Picture --> S3 : Retrieve original / Store compressed
Scheduler --> Video : Scheduled trigger
Video --> DB : Read entries for topic/period
Video --> S3 : Read images / Store generated video
@enduml
```

Motivation
:   The decomposition separates user-facing delivery, ingestion/API, persistent storage, caching, image processing, and scheduled video generation. This maps directly to the required technologies and user stories.

Contained Building Blocks
:   
| Building block | Responsibility |
|---|---|
| FrontendWebApplication | Angular browser UI for home/search, autocomplete, topic detail page (video, plot, date-picker, hour slider), navigation and human-readable errors. |
| APIService | REST API for webcam ingestion and frontend reads; validates API key; stores/retrieves S3/DB data; uses Redis cache; returns cached results on cache hit. |
| ObjectStorage (S3) | Stores original/compressed images and generated videos. |
| Database (Postgres) | Stores image location, topic, timestamps, and weather metadata; source for available dates/hours and video generation inputs. |
| Cache (Redis) | Caches topic/time-period query results for fast retrieval. |
| PictureService | Compresses/resizes newly ingested images and stores compressed output in S3. |
| VideoService | Scheduled generation of per-topic/per-period videos from stored images; stores videos in S3. |
| Scheduler | Time-based trigger for VideoService. |

Important Interfaces
:   
| Interface | Description |
|---|---|
| Webcam ingestion API | REST POST endpoint(s) accepting image, topic, metadata; requires API key; returns good error codes. |
| Frontend read API | GET endpoint(s) for topic autocomplete, topic availability (dates/hours), and topic/time-period data (video + hourly-averaged plot data). |
| Storage interfaces | S3 object read/write; Postgres read/write; Redis get/put. |
| Processing triggers | DB new-entry event to PictureService; scheduled trigger to VideoService. |

### FrontendWebApplication (black box)

*Purpose/Responsibility*
:   Provide the browser-based Weather Archive UI as an Angular/TypeScript single-page application.

*Interface(s)*
:   Target: HTTP GET to APIService; renders pages in browser.

*Fulfilled Requirements (design target)*
:   Stories 1-10. Displays logo/search/home, autocomplete topics, validates selectable topics, navigates to topic page, shows heading/video/plot/date-picker/hour slider, restricts to available dates/hours, navigates home via logo, shows human-readable errors.

<a id="frontendwebapplication-status"></a>

*Current implementation status (draft)*
:   The draft is a static Angular component and does not yet reach the target above. Implemented: Story 1 (logo, search bar, button) and partly Story 4 (a "City not found" message). Not yet implemented: Stories 2-3 (autocomplete / select-only), 5 (navigation to a detail page), 6-8 (detail page, video, plot, date-picker, hour slider), 9 (logo as home link) and 10 (full human-readable error handling). It uses a hardcoded six-city list (Vienna, Berlin, Paris, London, Amsterdam, Peking) with exact-match validation, makes no APIService calls (no HTTP client configured), and has no routing.

### APIService (black box)

*Purpose/Responsibility*
:   Central backend API for ingestion and read access.

*Interface(s)*
:   REST POST (webcam), HTTP GET (frontend), S3/DB/Redis access.

*Fulfilled Requirements*
:   Stories 11-21. Accepts webcam POST data, enforces API key, returns good error codes, stores image in S3 and metadata in Postgres, retrieves from DB/S3, uses Redis cache, skips DB and returns cached result on cache hit.

### ObjectStorage (S3) (black box)

*Purpose/Responsibility*
:   Persistent object storage for images and videos.

*Interface(s)*
:   S3 object APIs (put/get).

*Fulfilled Requirements*
:   Stories 14, 17, 23, 24, 30 (and supports 25, 28 by storing processed media).

### Database (Postgres) (black box)

*Purpose/Responsibility*
:   Persistent relational storage for metadata and media references.

*Interface(s)*
:   SQL read/write.

*Fulfilled Requirements*
:   Stories 15, 16, 20, 22, 27 (and supports 7, 8, 28, 29 by providing available periods/entries).

### Cache (Redis) (black box)

*Purpose/Responsibility*
:   Cache topic/time-period query results.

*Interface(s)*
:   Redis GET/PUT.

*Fulfilled Requirements*
:   Stories 18-21.

### PictureService (black box)

*Purpose/Responsibility*
:   Compress/resize ingested images.

*Interface(s)*
:   Triggered by new DB entry/image-location event; reads/writes S3.

*Fulfilled Requirements*
:   Stories 22-25.

### VideoService (black box)

*Purpose/Responsibility*
:   Generate videos per topic and time period.

*Interface(s)*
:   Scheduled trigger; reads DB; reads/writes S3.

*Fulfilled Requirements*
:   Stories 26-30.

### Scheduler (black box)

*Purpose/Responsibility*
:   Invoke VideoService on a configured schedule/time period.

*Interface(s)*
:   Time-based trigger to VideoService.

*Fulfilled Requirements*
:   Story 26.

## 5.2 Level 2

No further level-2 decomposition is specified at this draft stage. The components above are sufficient to cover the current requirements and the Arc42 draft scope.

# 9. Architecture Decisions

Important, expensive or risky architecture decisions, recorded as lightweight decision records (arc42 9.1). Mandated technologies are captured as constraints in [Section 2](#section-constraints) and are not repeated here.

| ID | Title | Status | Related requirements |
|---|---|---|---|
| AD-01 | REST ingestion API secured by API key | Accepted | Stories 11-13 |
| AD-02 | Images in S3, metadata in Postgres | Accepted | Stories 14-17 |
| AD-03 | Cache-aside for topic/time-period reads | Accepted | Stories 18-21 |
| AD-04 | Event-driven image compression | Accepted | Stories 22-25 |
| AD-05 | Scheduled per-period video generation | Accepted | Stories 26-30 |
| AD-06 | Validated selection and tiered error messages | Accepted | Stories 2-4, 7-8, 10, 13 |

## 9.1 Decision Records

### AD-01 — REST ingestion API secured by API key

*Status:* Accepted · *Related requirements:* Stories 11-13

**Context**
Webcams post images unattended, around the clock, from city networks over the public internet. Unauthenticated or misconfigured devices must be rejected with clear error codes, and the webcam firmware can only send simple HTTP requests. The fleet is operator-owned and known in advance (the company installed the webcams), so keys can be issued per device.

**Decision**
Expose a RESTful HTTPS endpoint that accepts image + topic + metadata and authenticates callers with an API key; return good error codes on failure.

**Alternatives considered**
OAuth2 client credentials (webcams cannot run a token flow; heavier ops) · mutual TLS with per-device certificates (strongest, but certificate distribution/rotation for many devices is expensive) · IP allowlist (breaks on dynamic city uplinks).

**Consequences**
*Easier:* trivial adoption by webcam operators, stateless key validation at the Lambda, no session handling.
*Harder:* key rotation and revocation are manual and undocumented so far; a leaked key is only detectable statistically; key material must be held in secrets management rather than configuration files.

### AD-02 — Images in S3, metadata in Postgres

*Status:* Accepted · *Related requirements:* Stories 14-17

**Context**
Images are large binaries read as whole objects, while metadata is small, structured, and queried by topic and time range (availability, hourly averages, video assembly).

**Decision**
Store image objects in S3 and keep only the image location, topic, timestamps and weather metadata in Postgres.

**Alternatives considered**
Images as Postgres `bytea` columns (no independent scaling, DB bloat, expensive whole-object reads) · metadata as S3 sidecar objects or object tags (no efficient range/aggregate queries) · a single document store for both (contradicts constraints C-01/C-02).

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
*Harder:* newly ingested images can be invisible in already-cached periods until the entry expires or is invalidated, so a TTL/invalidation rule must be defined; Redis becomes a runtime dependency whose outage must degrade to the uncached path; the `topic + period` cache key turns into an architectural contract shared by API and VideoService.

### AD-04 — Event-driven image compression

*Status:* Accepted · *Related requirements:* Stories 22-25

**Context**
Original webcam images are larger than needed for display and video assembly, but compression must not delay ingestion or block the webcam's POST.

**Decision**
Trigger PictureService on a new DB entry (image location); it reads the original from S3, compresses/resizes it, and stores the compressed variant in S3, keeping the original.

**Alternatives considered**
Compress synchronously during upload in the API (adds upload latency and Lambda duration cost, couples ingestion to image processing) · compress in the webcam (untrusted clients, inconsistent results) · nightly batch compression (images unavailable for hours).

**Consequences**
*Easier:* ingestion stays fast and returns immediately; the untouched original remains available for reprocessing with better algorithms later; compression scales independently.
*Harder:* the compressed variant is eventually consistent, so readers must tolerate "compressed not yet available"; event delivery is at-least-once, so the Lambda must be idempotent; the concrete event mechanism is still open (see 9.2).

### AD-05 — Scheduled per-period video generation

*Status:* Accepted · *Related requirements:* Stories 26-30

**Context**
Users consume one video per topic and period. Rendering is long-running and expensive, and Story 29 forbids reusing a picture that already appeared in a past video.

**Decision**
A scheduler triggers VideoService for a specific time period; it reads the DB entries for that topic/period, builds the video from the stored images, and writes it to S3. Pictures already used in a previous video are excluded.

**Alternatives considered**
Render on the first user request (unbounded latency plus duplicate work for concurrent viewers) · assemble the video in the browser (infeasible for hundreds of images) · continuous streaming pipeline (over-engineered for the required scope).

**Consequences**
*Easier:* predictable, off-peak load; reads become a plain object GET from S3; no rendering code path on the user-facing critical path.
*Harder:* the first viewer of a new period has to wait until the schedule has run; Lambda's 15-minute and memory limits cap how long a period may be, so long ranges must be chunked; "no reuse" requires persisted per-image state (used flag) and makes re-runs for a corrected period non-trivial.

### AD-06 — Validated selection and tiered error messages

*Status:* Accepted · *Related requirements:* Stories 2-4, 7-8, 10, 13

**Context**
Users may only choose topics that exist and dates/hours that actually have data (Stories 2-4, 7-8); errors must be human-readable for users but machine-parseable for webcams (Stories 10, 13).

**Decision**
The frontend offers only valid topics (autocomplete) and only available dates/hours (date-picker, hour slider); error messages are tiered — human-readable text for the UI, good HTTP error codes for API and webcam clients.

**Alternatives considered**
Server-side validation only, surfacing errors after submit (extra round trips, invalid selections look like system failures) · free-text topic/date entry with a "no data" page (contradicts Stories 2-4).

**Consequences**
*Easier:* fewer error paths in the UI because invalid input cannot be produced; one availability endpoint serves both the pickers and the autocomplete.
*Harder:* the frontend needs the availability data up front (an additional round trip per topic), that data must be fresh, and it interacts with caching (AD-03) — stale availability would allow selections that lead nowhere.

## 9.2 Notes / open points (draft)

- The exact event mechanism for “new DB entry” (Story 22) is not specified (e.g., DB stream/trigger/Lambda integration); the architecture only assumes a DB-entry-driven trigger.
- The generation period for VideoService (Story 26) is not fixed: the UI implies an hour (date-picker + hour slider, Stories 6-8), but per-hour, per-day or configurable periods differ greatly in video size and Lambda runtime (see 2.3, AD-05). The concrete trigger mechanism (e.g. an EventBridge schedule rule) is likewise unspecified.
- The exact API routes/payload schemas and the average-calculation endpoint/query shape are not specified; they should return the data needed by the UI (topics, availability, video, hourly averages).
- Cache invalidation/TTL for topic/time-period results (AD-03) and the persisted "picture already used" state (AD-05) still need a concrete rule.
