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

## Configure and run the backend

In a terminal, from the project root:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Edit `backend/.env` and set both required variables:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/purvanchal_dive
JWT_SECRET=replace-with-a-long-random-secret
```

Use your own MongoDB connection string if MongoDB is hosted elsewhere. Replace the example JWT secret with a long, unique secret. Keep `.env` private; it is excluded from Git.

Start the API:

```powershell
npm run dev
```

The backend listens on `http://localhost:7000`. It must be running for the frontend to load news or use API features.

## Configure and run the frontend

Open a second terminal at the project root:

```powershell
cd BLOG
npm ci
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`). The frontend API client currently targets `http://localhost:7000`.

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

## Deployment notes

The frontend API URL is currently set to `http://localhost:7000` in `BLOG/src/lib/auth.js`. Update it to your deployed API URL when hosting the frontend. Configure production CORS and provide `MONGO_URI` and a strong `JWT_SECRET` through your hosting provider's environment settings; do not commit real credentials.