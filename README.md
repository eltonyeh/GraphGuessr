# GraphGuessr 
Group #14: Gilles Vogt, An-Jie Li, Simon Peter, Yu-Cheng Yeh

## Pitch Video
Video: https://www.dropbox.com/scl/fi/7qn3yjdzaz5a4x0kyei0c/project_a14_pitch_trim.mp4?rlkey=opxovh5oizfnrk61bu79dmzv1&st=sw5ym7e3&dl=0

Slides: https://docs.google.com/presentation/d/e/2PACX-1vTzF8y4LPsdMn3rCDezVQn-rKfKF3Z68lp6vgEM91hf_aK5aafNWn-9nCNe_QbHQsG3oNDiVxa1ig_h/pub?start=false&loop=false&delayms=3000

## Project Structure
```
TurboTamarin/
├── backend/         # FastAPI backend service
│   ├── Dockerfile
│   ├── requirements.txt
│   └── src/
│       ├── main.py
│       ├── models/
│       └── routes/
├── frontend/        # Next.js frontend app
│   ├── Dockerfile
│   └── nextjs/
│       ├── app/
│       ├── components/
│       ├── public/
│       ├── package.json
│       └── ...
├── microservice/    # Not used right now
│   ├── Dockerfile
│   ├── requirements.txt
│   └── src/
│       ├── main.py
│       ├── models/
│       └── routes/
├── helm/            # Not used right now
│   ├── app.yaml
│   ├── microservice.yaml
│   └── postgres.yaml
├── docker-compose.yml  # Multi-service orchestration
└── README.md
```

## How to Use

### Prerequisites

- [Docker](https://www.docker.com/get-started) and [Docker Compose](https://docs.docker.com/compose/) installed on your machine.
- (For local dev) [Node.js](https://nodejs.org/) and [Yarn](https://yarnpkg.com/) if you want to run the frontend without Docker.

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd TurboTamarin
```

### 2. Start All Services with Docker Compose

This will build and start the frontend (Next.js), backend (FastAPI), and (optionally) the microservice.

```bash
docker compose up --build
```

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:8080](http://localhost:8080)
<!-- - Microservice API: [http://localhost:8081](http://localhost:8081) (if enabled in `docker-compose.yml`) -->

### 3. Stopping the Services

```bash
docker compose down --remove-orphans
```
