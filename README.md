# 🏙️ CityCare AI – Public Issue Intelligence

**Smarter Cities Start with Citizens.**

CityCare AI is an AI-powered civic issue reporting platform that helps citizens report public infrastructure problems such as damaged roads, overflowing garbage, water leakage, drainage issues, and streetlight failures.

The platform uses Artificial Intelligence to analyse reported issues, understand their impact, recommend priority levels, identify the responsible department, and prepare complaint messages for the appropriate municipal authority.

🌐 **Live Demo:** https://city-care-ai.vercel.app/

---

## 🚀 Key Features

### 1. Smart Issue Reporting
- Report public problems without creating an account.
- Enter citizen details and problem descriptions.
- Select the appropriate issue category.
- Upload photographs of public issues.
- Generate a unique complaint reference number.

### 2. AI-Powered Issue Analysis
- Powered by Google Gemini AI.
- Analyse uploaded issue photographs.
- Understand the reported problem.
- Generate public impact summaries.
- Estimate issue priority.
- Identify the likely responsible department.
- Generate structured complaint messages.

### 3. Voice-to-Text Reporting
- Report problems using voice input.
- Automatically identify the spoken language.
- Convert speech into text.
- Preserve the original language and script.
- Supports multilingual reporting.

### 4. GPS-Based Location Detection
- Detect the citizen's current location using GPS.
- Select a location directly on the map.
- Identify the approximate address.
- Detect the district and municipality.

### 5. Municipality Email Integration
- Identify the relevant municipal authority.
- Find the configured municipality email address.
- Generate a prepared complaint email.
- Open the user's email application with the complaint details pre-filled.
- Citizens can review and send the email themselves.

**Note:** CityCare AI does not automatically send emails.

### 6. Complaint Tracking
- Generate a unique reference ID for every report.
- Track submitted complaints using the reference number.
- View the latest available complaint status.

### 7. Civic Insights Dashboard
- View total submitted reports.
- Monitor high-priority issues.
- View ongoing and resolved reports.
- Analyse reports by category.
- View recent complaint activity.

---

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive design |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Backend API |
| SQLite (sql.js) | Database |
| Google Gemini AI | AI issue analysis and voice transcription |
| Leaflet.js | Interactive maps |
| GPS / Geolocation API | Location detection |
| Vercel | Deployment |
| GitHub | Version control |

---

## ⚙️ How It Works

1. **Report:** A citizen enters the problem details and uploads a photograph.
2. **Locate:** The platform detects the issue location using GPS or map selection.
3. **Analyse:** Gemini AI analyses the issue and recommends its priority and department.
4. **Prepare:** CityCare AI generates a structured complaint message.
5. **Contact:** The citizen opens the prepared email and sends it after reviewing.
6. **Track:** The citizen uses the reference number to track the report.

---

## 📁 Project Structure

CityCare-AI/
│
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   └── images/
│
├── data/
│   ├── contacts.json
│   └── publicfix.sqlite
│
├── server.js
├── package.json
├── package-lock.json
├── schema.sql
├── .env
├── .gitignore
└── README.md
```

## 🎯 Project Objective

The main objective of CityCare AI is to make civic issue reporting easier, faster, and more accessible.

Traditional complaint systems can be difficult to use and may require citizens to identify the correct department and prepare formal complaint messages themselves.

CityCare AI simplifies this process through artificial intelligence, location detection, multilingual voice input, and complaint tracking.

The project aims to encourage citizen participation and support smarter city management.

---

## 🔮 Future Enhancements

- Real-time municipal authority integration.
- Improved complaint status updates.
- Advanced issue analytics.
- More regional language support.
- Automated notifications.
- Better geographical issue visualisation.
- Integration with official government grievance platforms.

---

⭐ If you find this project useful, consider giving the repository a star on GitHub.

**Making cities better, one report at a time.**