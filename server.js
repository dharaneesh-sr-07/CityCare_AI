
require('dotenv').config();
console.log(
  'Gemini key loaded:',
  process.env.GEMINI_API_KEY ? 'YES' : 'NO'
);


const express = require('express');
const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype));
  }
});
const voiceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});


const dataDir = path.join(__dirname, 'data');
const dbPath = process.env.DB_PATH || path.join(dataDir, 'publicfix.sqlite');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let database;

async function db() {
  if (database) return database;

  const SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    database = new SQL.Database(fs.readFileSync(dbPath));
  } else {
    database = new SQL.Database();
  }

  database.run(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      citizen_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      effects TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      address TEXT,
      area TEXT,
      district TEXT,
      municipality TEXT,
      photo_mime TEXT,
      photo_data BLOB,
      ai_result TEXT,
      priority_score INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Submitted',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  database.run(`
    CREATE INDEX IF NOT EXISTS idx_reports_category
    ON reports(category)
  `);

  saveDatabase();

  return database;
}

function saveDatabase() {
  if (!database) return;

  const exported = database.export();
  fs.writeFileSync(dbPath, Buffer.from(exported));
}

function queryAll(sql, params = []) {
  const statement = database.prepare(sql);
  try {
    statement.bind(params);
    const rows = [];

    while (statement.step()) {
      rows.push(statement.getAsObject());
    }

    return rows;
  } finally {
    statement.free();
  }
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function execute(sql, params = []) {
  database.run(sql, params);

  const changes = database.getRowsModified();
  const lastId = queryOne('SELECT last_insert_rowid() AS id')?.id;

  saveDatabase();

  return { changes, lastId };
}


function makeRef() {
  return `PF-${new Date().getFullYear()}-${uuidv4()
    .replace(/-/g, '')
    .slice(0, 6)
    .toUpperCase()}`;
}

function fallbackAI(data) {
  const s = `${data.category} ${data.description} ${data.effects}`.toLowerCase();

  const critical =
    /open manhole|electrical wire|electric shock|major sewage|collapsed|accident|fire/.test(s);

  const high =
    /pothole|drain|sewage|streetlight|garbage|leak|broken|damage/.test(s);

  const urgency = critical
    ? 'Critical'
    : high
      ? 'High'
      : 'Medium';

  const department =
    /garbage|sanitation/.test(s)
      ? 'Sanitation Department'
      : /water|tap|leak/.test(s)
        ? 'Water Supply Department'
        : /streetlight|electric/.test(s)
          ? 'Electrical Department'
          : /drain|sewage/.test(s)
            ? 'Drainage Department'
            : /road|pothole/.test(s)
              ? 'Roads Department'
              : 'Municipal Engineering Department';

  return {
    detectedIssue: data.category,
    photoObservations:
      'AI vision is not configured. Add GEMINI_API_KEY to enable photo analysis.',
    urgency,
    priorityScore: critical ? 95 : high ? 78 : 52,
    department,
    publicImpact:
      data.effects ||
      'The reported issue may affect residents and public facility users.',
    recommendedAction:
      'Arrange a site inspection and take appropriate corrective action.',
    complaintDraft: `Subject: Request for action – ${data.category}

Respected Sir/Madam,

A public issue has been reported at ${
      data.address || data.area || 'the submitted GPS location'
    }.

${data.description}

Public impact: ${
      data.effects || 'This may inconvenience local residents.'
    }

Kindly inspect the location and take necessary action.

Regards,
${data.citizenName}`
  };
}



async function analyseWithGemini(data, file) {
  if (!process.env.GEMINI_API_KEY) {
    return fallbackAI(data);
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

  const prompt = `You are an AI assistant for a civic public issue reporting platform.

Analyse the complaint and uploaded photograph.

Return ONLY valid JSON with:
detectedIssue,
photoObservations,
urgency,
priorityScore,
department,
publicImpact,
recommendedAction,
complaintDraft.

Urgency must be Low, Medium, High or Critical.
Priority score must be between 0 and 100.
Do not invent official contacts.

Category: ${data.category}
Description: ${data.description}
Public effects: ${data.effects || 'Not provided'}
Date/time: ${new Date().toISOString()}
GPS: ${data.latitude}, ${data.longitude}
Address: ${data.address || data.area || 'Not available'}
Citizen: ${data.citizenName}`;

  const parts = [{ text: prompt }];

  if (file) {
    parts.push({
      inline_data: {
        mime_type: file.mimetype,
        data: file.buffer.toString('base64')
      }
    });
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`Gemini AI attempt ${attempt}/3`);

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2
            }
          })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();

        console.error('Gemini error:', response.status, errorText);

        if (
          (response.status === 503 ||
           response.status === 429 ||
           response.status >= 500) &&
          attempt < 3
        ) {
          await new Promise(resolve =>
            setTimeout(resolve, attempt * 2000)
          );
          continue;
        }

        throw new Error(`Gemini API returned ${response.status}`);
      }

      const body = await response.json();

      const raw = body.candidates?.[0]?.content?.parts
        ?.map(p => p.text || '')
        .join('') || '';

      if (!raw) {
        throw new Error('Gemini returned an empty response.');
      }

      const parsed = JSON.parse(
        raw.replace(/^```json\s*/i, '')
           .replace(/```$/, '')
           .trim()
      );

      parsed.priorityScore = Math.max(
        0,
        Math.min(100, Number(parsed.priorityScore) || 50)
      );

      console.log('Gemini AI analysis successful.');

      return parsed;

    } catch (error) {
      console.error(`Gemini attempt ${attempt} failed:`, error.message);

      if (attempt === 3) {
        throw error;
      }

      await new Promise(resolve =>
        setTimeout(resolve, attempt * 2000)
      );
    }
  }

  throw new Error('Gemini AI unavailable.');
}

app.get('/api/health', async (req, res) => {
  try {
    await db();

    res.json({
      ok: true,
      database: 'SQLite connected',
      ai: !!process.env.GEMINI_API_KEY
    });
  } catch (e) {
    console.error(e);

    res.status(503).json({
      ok: false,
      error: 'SQLite database connection failed.'
    });
  }
});


app.get('/api/municipality-email/:city', (req, res) => {
  try {
    const contactsPath = path.join(dataDir, 'contacts.json');

    if (!fs.existsSync(contactsPath)) {
      return res.status(404).json({
        success: false,
        message: 'Municipality contact directory not found.'
      });
    }

    const contacts = JSON.parse(
      fs.readFileSync(contactsPath, 'utf8')
    );

    const normalizeEnglish = value =>
      String(value || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, '');

    const normalizeUnicode = value =>
      String(value || '')
        .normalize('NFC')
        .toLowerCase()
        .trim()
        .replace(/[\s\-_.]/g, '');

    const requestedCity = normalizeUnicode(req.params.city);
console.log("REQUESTED CITY:", req.params.city);
console.log("NORMALIZED CITY:", requestedCity);
    // Search exact key, municipality name and aliases
    const match = Object.entries(contacts).find(
      ([key, value]) => {
        const names = [
          key,
          value.municipality,
          ...(Array.isArray(value.aliases) ? value.aliases : [])
        ];

        return names.some(name => {
         
const unicodeName = normalizeUnicode(name);
const englishName = normalizeEnglish(name);
const requestedEnglish = normalizeEnglish(req.params.city);

return (
  (requestedCity.length > 0 &&
    unicodeName.length > 0 &&
    unicodeName === requestedCity) ||

  (requestedEnglish.length > 0 &&
    englishName.length > 0 &&
    englishName === requestedEnglish)
);

        });
      }
    );
console.log(
  "MATCHED MUNICIPALITY:",
  match ? match[1].municipality : "NO MATCH",
  match ? match[1].email : "NO EMAIL"
);
    if (!match) {
      console.log('Municipality not found:', req.params.city);

      return res.status(404).json({
        success: false,
        message: `Municipality not found: ${req.params.city}`
      });
    }

    const contact = match[1];

    if (
      !contact.email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)
    ) {
      return res.status(404).json({
        success: false,
        message: 'Municipality email is not configured.'
      });
    }

    console.log(
      'Municipality matched:',
      contact.municipality,
      contact.email
    );

    return res.json({
      success: true,
      municipality: contact.municipality,
      email: contact.email
    });

  } catch (error) {
    console.error('Municipality email lookup:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve municipality email.'
    });
  }
});


app.post('/api/reports', upload.single('photo'), async (req, res) => {
  try {
    const d = req.body;

    if (
      !d.citizenName ||
      !d.mobile ||
      !d.category ||
      !d.description ||
      d.latitude === undefined ||
      d.longitude === undefined ||
      d.latitude === '' ||
      d.longitude === ''
    ) {
      return res.status(400).json({
        error: 'Please provide name, mobile, category, description and GPS coordinates.'
      });
    }

    const latitude = Number(d.latitude);
    const longitude = Number(d.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      return res.status(400).json({
        error: 'Invalid GPS coordinates.'
      });
    }

    const report = {
      citizenName: d.citizenName.trim(),
      mobile: d.mobile.trim(),
      category: d.category,
      description: d.description.trim(),
      effects: d.effects || '',
      latitude,
      longitude,
      address: d.address || '',
      area: d.area || '',
      district: d.district || '',
      municipality: d.municipality || ''
    };

    let ai;

    try {
      ai = await analyseWithGemini(report, req.file);
    } catch (e) {
      console.error('AI analysis:', e.message);
      ai = fallbackAI(report);
      ai.aiWarning =
        'AI provider unavailable; basic rule-based analysis was used.';
    }

    const ref = makeRef();

    await db();

    execute(
      `INSERT INTO reports (
        reference_id, citizen_name, mobile, category,
        description, effects, latitude, longitude,
        address, area, district, municipality,
        photo_mime, photo_data, ai_result, priority_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ref,
        report.citizenName,
        report.mobile,
        report.category,
        report.description,
        report.effects,
        latitude,
        longitude,
        report.address,
        report.area,
        report.district,
        report.municipality,
        req.file?.mimetype || null,
        req.file ? new Uint8Array(req.file.buffer) : null,
        JSON.stringify(ai),
        ai.priorityScore || 0
      ]
    );

    const dupes = queryAll(
      `SELECT reference_id, category, area, status, created_at
       FROM reports
       WHERE reference_id <> ?
       AND category = ?
       AND created_at >= datetime('now', '-30 days')
       AND latitude BETWEEN ? AND ?
       AND longitude BETWEEN ? AND ?
       ORDER BY created_at DESC
       LIMIT 5`,
      [
        ref,
        report.category,
        latitude - 0.002,
        latitude + 0.002,
        longitude - 0.002,
        longitude + 0.002
      ]
    );

    res.status(201).json({
      referenceId: ref,
      ai,
      possibleDuplicates: dupes,
      message: 'Report saved successfully.'
    });

  } catch (e) {
    console.error(e);

    res.status(500).json({
      error: 'Could not save report to SQLite database.'
    });
  }
});

app.get('/api/reports/:ref', async (req, res) => {
  try {
    await db();

    const r = queryOne(
      `SELECT reference_id, citizen_name, category,
       description, effects, latitude, longitude,
       address, area, district, municipality,
       ai_result, priority_score, status,
       created_at, updated_at
       FROM reports WHERE reference_id = ?`,
      [req.params.ref.toUpperCase()]
    );

    if (!r) {
      return res.status(404).json({
        error: 'Report not found.'
      });
    }

    res.json({
      ...r,
      ai: r.ai_result ? JSON.parse(r.ai_result) : {},
      ai_result: undefined
    });

  } catch (e) {
    console.error(e);

    res.status(500).json({
      error: 'Database error.'
    });
  }
});


app.get('/api/reports/:ref/photo', async (req, res) => {
  try {
    await db();

    const r = queryOne(
      'SELECT photo_mime, photo_data FROM reports WHERE reference_id = ?',
      [req.params.ref.toUpperCase()]
    );

    if (!r || !r.photo_data) {
      return res.sendStatus(404);
    }

    res.type(r.photo_mime).send(Buffer.from(r.photo_data));

  } catch (e) {
    console.error(e);
    res.sendStatus(500);
  }
});


app.get('/api/dashboard', async (req, res) => {
  try {
    await db();

    const totals = queryOne(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status='Submitted' THEN 1 ELSE 0 END) AS submitted,
        SUM(CASE WHEN status='Under Review' THEN 1 ELSE 0 END) AS underReview,
        SUM(CASE WHEN status='In Progress' THEN 1 ELSE 0 END) AS inProgress,
        SUM(CASE WHEN status='Resolved' THEN 1 ELSE 0 END) AS resolved,
        SUM(CASE WHEN status='Rejected' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN priority_score >= 75 THEN 1 ELSE 0 END) AS highPriority
      FROM reports
    `);

    const categories = queryAll(`
      SELECT category, COUNT(*) AS count
      FROM reports
      GROUP BY category
      ORDER BY count DESC
    `);

    const recent = queryAll(`
      SELECT reference_id, category, area, status,
      priority_score, created_at
      FROM reports
      ORDER BY created_at DESC
      LIMIT 12
    `);

    res.json({ totals, categories, recent });

  } catch (e) {
    console.error(e);

    res.status(500).json({
      error: 'Database error.'
    });
  }
});

app.patch('/api/reports/:ref/status', async (req, res) => {
  const allowed = [
    'Submitted',
    'Under Review',
    'In Progress',
    'Resolved',
    'Rejected'
  ];

  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({
      error: 'Invalid status.'
    });
  }

  try {
    await db();

    const result = execute(
      `UPDATE reports
       SET status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE reference_id = ?`,
      [req.body.status, req.params.ref.toUpperCase()]
    );

    if (!result.changes) {
      return res.sendStatus(404);
    }

    res.json({ ok: true });

  } catch (e) {
    console.error(e);
    res.status(500).json({
      error: 'Database error.'
    });
  }
});
app.post('/api/transcribe', voiceUpload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please record your voice first.'
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    console.log('API KEY CHECK:', process.env.GEMINI_API_KEY ? 'FOUND' : 'NOT FOUND');
console.log('Current folder:', process.cwd());

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: 'Gemini API key is missing.'
      });
    }

    const audioBase64 = req.file.buffer.toString('base64');

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.0-flash'}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                text: `Listen to this audio carefully.
                Automatically identify the language being spoken.
                Transcribe the speech accurately in the SAME language and script.
                If Tamil is spoken, return Tamil script.
                If Hindi is spoken, return Devanagari script.
                If English is spoken, return English.
                Do not translate the speech.
                Do not explain anything.
                Return only the transcribed words.`
              },
              {
                inlineData: {
                  mimeType: req.file.mimetype,
                  data: audioBase64
                }
              }
            ]
          }]
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error('Gemini transcription error:', result);

      return res.status(500).json({
        success: false,
        message: 'Voice transcription failed. Please try again.'
      });
    }

    const transcript =
      result.candidates?.[0]?.content?.parts
        ?.map(part => part.text || '')
        .join('')
        .trim();

    if (!transcript) {
      return res.status(500).json({
        success: false,
        message: 'Could not understand the voice. Please try again.'
      });
    }

    res.json({
      success: true,
      transcript
    });

  } catch (error) {
    console.error('Transcription error:', error);

    res.status(500).json({
      success: false,
      message: 'Voice processing failed.'
    });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  try {
    await db();

    app.listen(PORT, () => {
      console.log(`PUBLICFIX AI running at http://localhost:${PORT}`);
      console.log('SQLite database:', dbPath);
    });
  } catch (e) {
    console.error('Failed to initialize SQLite:', e);
    process.exit(1);
  }
}

startServer();
