import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import router from './src/route/chatRouter.js';
import authRouter from './src/route/authRouter.js';
import connectChromadb from './src/config/chromaConnections.js';
import connectMongo from './src/config/mongoConnection.js';

const app = express();

// Enable Cross-Origin Resource Sharing and JSON body parsing
app.use(cors());
app.use(express.json());

// Basic health-check endpoint to confirm the server is alive
app.get('/', (req, res) => {
  res.send('Chat app backend is running');
});

// Mount authentication routes (/api/auth/*) and RAG chat/upload routes (/api/*)
app.use('/api/auth', authRouter);
app.use('/api', router);

const port = Number.parseInt(process.env.PORT, 10) || 3000;

// Connect to MongoDB first, check ChromaDB connectivity, then start Express
connectMongo()
  .then(async () => {
    await connectChromadb();
    app.listen(port, () => {
      console.log('app start', port);
    });
  })
  .catch((error) => {
    console.error('Server startup failed:', error);
    process.exit(1);
  });