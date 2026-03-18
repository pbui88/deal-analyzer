# Deal Analyzer Pro

Wholesale real estate deal analyzer — live ARV, comps, map, wholesale & novation MAO.

## How it works
- Enter your RentCast API key and any property address
- Pulls live sold comps (90 days, same beds, ±20% sqft, ±5yr built)
- Calculates Low ARV, AVM, and MAO for all 3 repair tiers
- Interactive map with color-coded comp markers
- Export to PDF

## Deploy to Netlify (3 steps)

1. **Push to GitHub**
   ```bash
   git init && git add . && git commit -m "initial"
   git remote add origin https://github.com/YOUR_USERNAME/deal-analyzer-pro.git
   git push -u origin main
   ```

2. **Deploy on Netlify**
   - Go to app.netlify.com → New site → Import from GitHub
   - Select your repo — build settings auto-detected
   - No environment variables needed
   - Click **Deploy site**

3. **Done** — open your site and enter your RentCast API key

## Local development
```bash
npm install
npm run dev
# → http://localhost:3000
```

## Get a RentCast API key
Sign up at https://app.rentcast.io — free tier includes 50 calls/month.

## Tech stack
- Next.js 14 (App Router)
- Tailwind CSS
- Leaflet (maps)
- jsPDF (PDF export)
- RentCast API (property data)
