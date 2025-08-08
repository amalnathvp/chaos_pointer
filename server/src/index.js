import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URI = process.env.MONGO_URI || '';
let mongoConnected = false;

if (MONGO_URI) {
  mongoose
    .connect(MONGO_URI)
    .then(() => {
      mongoConnected = true;
      console.log('MongoDB connected');
    })
    .catch((err) => {
      console.warn('MongoDB connection failed, using in-memory store.', err.message);
    });
}

// Schema and model if Mongo available
let ScoreModel = null;
try {
  if (mongoConnected || MONGO_URI) {
    const scoreSchema = new mongoose.Schema(
      {
        name: { type: String, required: true, maxlength: 24 },
        score: { type: Number, required: true, min: 0 },
      },
      { timestamps: true }
    );
    ScoreModel = mongoose.model('Score', scoreSchema);
  }
} catch (e) {
  // noop: model may be registered twice on hot reload
}

// In-memory fallback
const memoryScores = [];

app.get('/api/health', (_, res) => {
  res.json({ ok: true });
});

app.get('/api/scores', async (req, res) => {
  try {
    const top = parseInt(req.query.top || '10', 10);
    if (ScoreModel && mongoConnected) {
      const scores = await ScoreModel.find({})
        .sort({ score: -1, createdAt: 1 })
        .limit(top)
        .lean();
      return res.json(scores);
    } else {
      const scores = memoryScores
        .slice()
        .sort((a, b) => b.score - a.score)
        .slice(0, top);
      return res.json(scores);
    }
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch scores' });
  }
});

app.post('/api/scores', async (req, res) => {
  try {
    const { name, score } = req.body || {};
    if (!name || typeof score !== 'number') {
      return res.status(400).json({ error: 'Invalid payload' });
    }
    const entry = { name: String(name).slice(0, 24), score: Math.max(0, Math.floor(score)), createdAt: new Date() };
    if (ScoreModel && mongoConnected) {
      const saved = await ScoreModel.create(entry);
      return res.status(201).json(saved);
    } else {
      memoryScores.push(entry);
      return res.status(201).json(entry);
    }
  } catch (e) {
    res.status(500).json({ error: 'Failed to save score' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
