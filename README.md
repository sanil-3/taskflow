# TaskFlow

Secure team task-management platform built with Node.js and Express, with automated testing, Docker, and a GitHub Actions CI/CD pipeline.

## Live demo
https://taskflow-khtx.onrender.com

Note: the free Render tier sleeps when idle, so the first load can take about a minute. Data resets on redeploy.

## Problem
Small teams need a simple, secure place to create, assign and track work. TaskFlow provides authenticated task management with role-based access and operational endpoints for monitoring.

## Screenshots
![Login](docs/login.png)
![Dashboard](docs/dashboard.png)
![CI pipeline](docs/ci.png)

## Features
- JWT authentication with bcrypt password hashing
- Roles: the first user becomes admin, later users are members
- Task create, update, delete, filter and status dashboard
- Input validation with Zod
- Health (`/health`), readiness (`/ready`) and Prometheus metrics (`/metrics`) endpoints
- Production check: the app refuses to start without `JWT_SECRET`
- Automated tests, Docker image, GitHub Actions CI, CodeQL scanning

## Tech stack
Node.js, Express, Zod, JWT, bcrypt, prom-client, Docker, GitHub Actions, CodeQL, Render

## Run locally
    npm install
    npm run dev
Open http://localhost:5000

## Test
    npm test

## Docker
    docker build -t taskflow .
    docker run -p 5000:5000 -e JWT_SECRET=change-me taskflow

## Roadmap
PostgreSQL, Prometheus and Grafana dashboards, Terraform, Kubernetes.