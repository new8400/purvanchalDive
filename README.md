# Purvanchal Dive

Purvanchal Dive is a local news website for the Purvanchal region of Uttar Pradesh. It has a React frontend and an Express API backed by MongoDB.

## Features

- Browse news and explore it by city, category, and hashtag.
- Sign up and log in with authenticated user accounts.
- Manage news through the admin interface.
- Like articles and participate in discussions with comments and replies.
- Upload article images.

## Project structure

```text
.
├── BLOG/       React and Vite frontend
└── backend/    Express API and MongoDB models
```

## Prerequisites

- Node.js and npm (use a Node.js release supported by Vite 8).
- A running MongoDB instance, or a MongoDB Atlas connection string.

## Configure and run the backend locally

From the project root:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Set these values in `backend/.env`:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/purvanchal_dive
JWT_SECRET=replace-with-a-long-random-secret
```

Use your own MongoDB connection string if MongoDB is hosted elsewhere. Replace the example JWT secret with a long, unique secret. Keep `.env` private; it is excluded from Git.

Start the API:

```powershell
npm run dev
```

The local backend listens on `http://localhost:7000`.

## Configure and run the frontend locally

Open a second terminal at the project root:

```powershell
cd BLOG
npm ci
Copy-Item .env.example .env
npm run dev
```

The frontend API client reads `VITE_API_URL`. The committed `BLOG/.env.example` points to the production API by default. For local full-stack development, set it to:

```dotenv
VITE_API_URL=http://localhost:7000
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## Deploy on Vercel

This repository contains two separately deployed Vercel projects:

### Backend project

- Root Directory: `backend`
- Environment Variables (Production): `MONGO_URI` and `JWT_SECRET`
- The deployed API base URL is `https://purvanchal-dive.vercel.app`

### Frontend project

- Root Directory: `BLOG`
- Environment Variable (Production): `VITE_API_URL=https://purvanchal-dive.vercel.app`
- After changing environment variables, create a new deployment so the Vite build receives the value.

The frontend uses the shared Axios client in `BLOG/src/lib/auth.js` for API requests. It falls back to the production API URL when `VITE_API_URL` is not set.

Configure production CORS on the backend to allow the deployed frontend origin: `https://purvanchal-dive-ugzz.vercel.app`. Keep MongoDB credentials and JWT secrets in Vercel environment settings; never commit real credentials.

## Useful scripts

Run these from `BLOG/`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `BLOG/dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

Run these from `backend/`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the API with Nodemon |
| `npm start` | Start the API with Node.js |


## News image storage

Uploaded news images are stored in MongoDB Atlas using MongoDB GridFS (the `media.files` and `media.chunks` collections). The `Blog` news document stores the image URL in `ImageURL`; the binary image data is stored in GridFS, not directly inside the news document. Images are served through the backend `/media/:id` endpoint. This avoids relying on Vercel's temporary filesystem.

The upload endpoint accepts JPEG, PNG, GIF, and WebP images up to 4 MB. Ensure the MongoDB Atlas database user has read/write permissions for the database configured in `MONGO_URI`.
