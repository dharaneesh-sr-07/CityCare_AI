# TN_FIX AI — Advanced Public Issue Reporting Platform

A full-stack citizen reporting project built with HTML, CSS, JavaScript, Node.js, Express, MySQL, Gemini Vision and Leaflet/OpenStreetMap.

## Features
- No citizen login or account creation.
- GPS location capture, draggable/selectable map pin and reverse-geocoded address suggestion.
- Photo upload (JPG/PNG/WEBP, 8 MB maximum).
- Gemini multimodal AI analysis of issue text and uploaded photo.
- AI-generated issue classification, visible photo observations, urgency, priority score, suggested department, public impact, recommended action and complaint draft.
- Rule-based fallback if Gemini is not configured or unavailable (fallback does not inspect the image).
- MySQL persistence and unique tracking reference.
- Possible duplicate detection using category and nearby GPS coordinates (heuristic, not semantic image matching).
- Citizen tracking page and aggregate dashboard.
- Prefilled email / WhatsApp draft links; user must review and manually send.

## Requirements
- Node.js 18 or later (Node 20 LTS recommended).
- MySQL 8.x.
- Gemini API key for real AI and image understanding. Without it, the application uses a basic rule-based fallback.
- Internet access for map tiles, reverse geocoding and Gemini API.

## Run in VS Code
1. Install Node.js and MySQL.
2. Open this folder in VS Code and open a terminal.
3. Run the SQL file in MySQL Workbench or MySQL CLI:

   ```sql
   SOURCE /full/path/to/PUBLICFIX_AI/schema.sql;
   ```

   Or open `schema.sql` in Workbench and execute it.
4. Copy `.env.example` to `.env` and fill in your MySQL password and Gemini API key.
5. Install dependencies:

   ```bash
   npm install
   ```
6. Start the app:

   ```bash
   npm start
   ```
7. Open `http://localhost:3000`.

## Gemini setup
Create an API key in Google AI Studio and set `GEMINI_API_KEY` in `.env`. The default model is `gemini-2.0-flash`; change `GEMINI_MODEL` if your account uses another available model. Keep the key on the server only. Never place it in `public/app.js` or commit `.env` to GitHub.

## Important limitations and production checklist
- **Official contacts are not guessed.** The citizen must enter a verified official email or WhatsApp number. Configure a verified directory / official integration before claiming automatic routing.
- Email and WhatsApp links only prefill messages. They do not send automatically; the citizen presses Send.
- Reverse geocoding is a suggestion. It does not prove the exact municipal boundary. Citizen must verify the municipality and address.
- Tracking status is the status stored in this PUBLICFIX database, not the government's complaint status. Real government status requires an official API/integration.
- The dashboard and status-update API are currently a project demo. Protect `/api/reports/:ref/status` with authentication and role-based authorisation before deployment. Add rate limiting, CAPTCHA/abuse controls, HTTPS, privacy notice, retention policy, secure backups and input moderation before public launch.
- Citizen mobile numbers and uploaded images are personal data. Restrict access and do not expose them in public dashboards.
- Duplicate detection currently checks same category within a small GPS bounding box and recent 30-day window; it is a possible-match signal, not proof of duplication.
- GPS works on localhost or a secure HTTPS deployment and requires browser permission.

## Project structure

```text
PUBLICFIX_AI/
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── .env.example
├── package.json
├── schema.sql
├── server.js
└── README.md
```
