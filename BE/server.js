const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./src/Routes/authRoutes');
const adminRoutes = require('./src/Routes/adminRoutes');
const imageRoutes = require('./src/Routes/imageRoutes');
const videoRoutes = require('./src/Routes/videoRoutes');
const dataExportRoutes = require('./src/Routes/dataExportRoutes');
const { initializeDatabase } = require('./src/config/initDb');
const { pool } = require('./src/config/database');

const app = express();
const port = process.env.PORT || 5000;

// CORS — allow NextGenAI frontend
app.use(cors({
    origin: [
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:3002',
        'https://sweet-licorice-2ce6c8.netlify.app',
        'https://king-prawn-app-yxslp.ondigitalocean.app'
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
}));

// Body parser with large limits for image uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Global error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something broke!' });
});

// ✅ Root route — fixes "Cannot GET /" in Eden iframe
app.get('/', (req, res) => {
    const authToken = req.query.auth_token;
    const isEmbedded = req.query.embedded === 'true';
    
    // If embedded in NextGenAI iframe, serve a minimal HTML shell
    // that the frontend JS can interact with via postMessage
    if (isEmbedded) {
        return res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Eden AI Studio</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    body { 
                        font-family: -apple-system, sans-serif;
                        background: #0f0f0f;
                        color: white;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        min-height: 100vh;
                    }
                    .container { text-align: center; padding: 2rem; }
                    h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
                    p { color: #888; font-size: 0.9rem; }
                    .status { 
                        margin-top: 1rem;
                        padding: 0.5rem 1rem;
                        background: #1a1a1a;
                        border-radius: 8px;
                        font-size: 0.8rem;
                        color: #4ade80;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>⚡ Eden AI Studio</h1>
                    <p>Advanced Image & Video Generation</p>
                    <div class="status">✅ Connected to NextGenAI</div>
                </div>
                <script>
                    // Store the auth token from NextGenAI for API calls
                    window.__NEXTGEN_TOKEN__ = "${authToken || ''}";
                    window.__IS_EMBEDDED__ = true;
                    
                    // Notify parent that Eden is ready
                    window.parent.postMessage({ 
                        type: 'EDEN_READY',
                        status: 'connected'
                    }, 'http://localhost:3000');
                </script>
            </body>
            </html>
        `);
    }

    // Standalone mode — just health info
    res.json({ 
        status: '✅ Eden AI Studio Online',
        service: 'NextGenAI Worker',
        version: '1.0.0',
        endpoints: {
            image: '/api/image/generate',
            video: '/api/video/generate',
            health: '/api/health'
        }
    });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/image', imageRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/export', dataExportRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'Server is running' });
});

// Start server
const startServer = async () => {
    try {
        await initializeDatabase();
        const server = app.listen(port, () => {
            console.log(`✅ Eden Worker running on port ${port}`);
            console.log(`   Health: http://localhost:${port}/api/health`);
            console.log(`   Embedded: http://localhost:${port}/?embedded=true`);
        });

        const shutdown = async (signal) => {
            try {
                console.log(`Received ${signal}. Shutting down gracefully...`);
                server.close(async () => {
                    try {
                        await pool.end();
                        console.log('Database pool closed.');
                        process.exit(0);
                    } catch (e) {
                        console.error('Error closing database pool', e);
                        process.exit(1);
                    }
                });
            } catch (err) {
                console.error('Shutdown error', err);
                process.exit(1);
            }
        };

        process.on('SIGINT', () => shutdown('SIGINT'));
        process.on('SIGTERM', () => shutdown('SIGTERM'));
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();