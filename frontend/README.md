# Smart Grocery Frontend (ShopHub)

React 19 + Vite 8 + Tailwind CSS v4 frontend for Smart Grocery.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173
npm run lint      # ESLint check
npm run build     # Production build -> dist/
npm run preview   # Preview production build
```

## Environment Variables

Copy `.env.example` to `.env` for local overrides:

- `VITE_API_URL` — Backend API base URL (defaults to `http://localhost:8085` in code; `.env.production` points to Render `https://shopsy-jcu9.onrender.com`).
- `VITE_GOOGLE_CLIENT_ID` — Google OAuth Web Client ID.
