const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
        .catch(err => console.error('❌ MongoDB Connection Error:', err));

        // User Schema
        const userSchema = new mongoose.Schema({
            fullName: String,
                email: String,
                    phone: String,
                        location: String,
                            referral: String,
                                createdAt: { type: Date, default: Date.now }
                                });

                                const User = mongoose.model('User', userSchema);

                                // Signup Route
                                app.post('/api/signup', async (req, res) => {
                                    try {
                                            const newUser = new User(req.body);
                                                    await newUser.save();
                                                            res.status(201).json({ message: "✅ Account created successfully!" });
                                                                } catch (error) {
                                                                        res.status(500).json({ message: "❌ Error saving data" });
                                                                            }
                                                                            });

                                                                            // Get All Users (Dashboard)
                                                                            app.get('/api/users', async (req, res) => {
                                                                                try {
                                                                                        const users = await User.find().sort({ createdAt: -1 });
                                                                                                res.json(users);
                                                                                                    } catch (error) {
                                                                                                            res.status(500).json({ message: "Server error" });
                                                                                                                }
                                                                                                                });

                                                                                                // AI proxy endpoint: forwards user messages to OpenAI and returns a safe reply.
                                                                                                app.post('/api/ai-chat', async (req, res) => {
                                                                                                    const { message, mode } = req.body || {};
                                                                                                    if (!message) return res.status(400).json({ error: 'Missing message in request body' });

                                                                                                    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
                                                                                                    if (!OPENAI_API_KEY) return res.status(500).json({ error: 'OpenAI API key not configured on server. Set OPENAI_API_KEY in .env' });

                                                                                                    // use global fetch when available (Node 18+), otherwise require node-fetch if installed
                                                                                                    let fetchFn;
                                                                                                    if (typeof fetch === 'function') {
                                                                                                        fetchFn = fetch;
                                                                                                    } else {
                                                                                                        try {
                                                                                                            // CommonJS require for node-fetch if available
                                                                                                            const nodeFetch = require('node-fetch');
                                                                                                            fetchFn = nodeFetch;
                                                                                                        } catch (e) {
                                                                                                            try {
                                                                                                                fetchFn = (...args) => import('node-fetch').then(m => m.default(...args));
                                                                                                            } catch (innerErr) {
                                                                                                                return res.status(500).json({ error: 'Server fetch unavailable and node-fetch not installed' });
                                                                                                            }
                                                                                                        }
                                                                                                    }

                                                                                                    try {
                                                                                                        // Mode-specific system prompt
                                                                                                        let systemPrompt = 'You are an expert biogas assistant. Answer concisely in clear English and do not request API keys or personal data.';
                                                                                                        let userContent = String(message);
                                                                                                        if (mode === 'translate') {
                                                                                                            systemPrompt = 'You are a translation assistant. Translate the user-provided text to clear, natural English. Return ONLY the translated text with no extra commentary or labels. Preserve formatting where possible.';
                                                                                                            userContent = `Translate the following text to English exactly. Preserve punctuation and structure. Text:\n\n${String(message)}`;
                                                                                                        }

                                                                                                        const payload = {
                                                                                                            model: 'gpt-3.5-turbo',
                                                                                                            messages: [
                                                                                                                { role: 'system', content: systemPrompt },
                                                                                                                { role: 'user', content: userContent }
                                                                                                            ],
                                                                                                            max_tokens: 1500,
                                                                                                            temperature: 0.2
                                                                                                        };

                                                                                                        const r = await fetchFn('https://api.openai.com/v1/chat/completions', {
                                                                                                            method: 'POST',
                                                                                                            headers: {
                                                                                                                'Content-Type': 'application/json',
                                                                                                                'Authorization': `Bearer ${OPENAI_API_KEY}`
                                                                                                            },
                                                                                                            body: JSON.stringify(payload)
                                                                                                        });

                                                                                                        const data = await r.json();
                                                                                                        if (!r.ok) {
                                                                                                            const errorText = (data && (data.error || data.message)) ? (data.error || data.message) : `OpenAI returned status ${r.status}`;
                                                                                                            return res.status(500).json({ error: 'AI proxy error', details: errorText });
                                                                                                        }
                                                                                                        const reply = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) ? data.choices[0].message.content : 'No response from AI';
                                                                                                        res.json({ reply });
                                                                                                    } catch (err) {
                                                                                                        console.error('AI proxy error', err);
                                                                                                        res.status(500).json({ error: 'AI proxy error', details: err.message });
                                                                                                    }
                                                                                                });

// Health endpoint for AI client status
app.get('/api/ai-chat-status', (req, res) => {
    res.json({ status: 'ok' });
});

                                                                                                                const PORT = 5000;
                                                                                                                app.listen(PORT, () => {
                                                                                                                    console.log(`🚀 Server running on http://localhost:${PORT}`);
                                                                                                                    });