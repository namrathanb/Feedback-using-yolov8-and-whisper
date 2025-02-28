const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ffmpeg = require('fluent-ffmpeg');
const { HfInference } = require('@huggingface/inference');
require('dotenv').config();

const app = express();
const upload = multer({ dest: 'uploads/' });

// Initialize Hugging Face Inference
const hf = new HfInference(process.env.HUGGINGFACE_API_TOKEN);

// Test Hugging Face API token
async function testHuggingFaceToken() {
    try {
        const response = await hf.textGeneration({
            model: 'mistralai/Mistral-7B-Instruct-v0.1',
            inputs: 'Hello, world!',
            parameters: { max_new_tokens: 10 },
        });
        console.log('Hugging Face API test response:', response);
    } catch (error) {
        console.error('Hugging Face API test error:', error);
    }
}

// Call the test function
testHuggingFaceToken();

// Endpoint to process video
app.post('/process-video', upload.single('video'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    try {
        console.log('Video file received:', req.file.path);

        const videoPath = req.file.path;
        const audioPath = path.join(__dirname, 'uploads', 'extracted-audio.wav');

        // Extract audio from video using FFmpeg
        console.log('Extracting audio from video...');
        await new Promise((resolve, reject) => {
            ffmpeg(videoPath)
                .output(audioPath)
                .on('end', () => {
                    console.log('Audio extraction completed:', audioPath);
                    resolve();
                })
                .on('error', (err) => {
                    console.error('FFmpeg error:', err);
                    reject(new Error('Failed to extract audio from video.'));
                })
                .run();
        });

        // Transcribe audio using Hugging Face Whisper API
        console.log('Transcribing audio...');
        const transcription = await transcribeAudio(audioPath);
        console.log('Transcription:', transcription);

        // Analyze audio
        console.log('Analyzing audio...');
        const analysis = await analyzeAudio(audioPath, transcription);
        console.log('Analysis:', analysis);

        // Generate feedback using LLM
        console.log('Generating feedback...');
        const feedback = await generateFeedback(transcription, analysis);
        console.log('Feedback:', feedback);

        // Return feedback
        res.json(feedback);
    } catch (error) {
        console.error('Error processing video:', error);
        res.status(500).json({ error: error.message || 'Failed to process video.' });
    } finally {
        // Clean up temporary files
        if (req.file) {
            console.log('Deleting temporary video file:', req.file.path);
            fs.unlinkSync(req.file.path);
        }
        if (fs.existsSync(path.join(__dirname, 'uploads', 'extracted-audio.wav'))) {
            console.log('Deleting temporary audio file:', path.join(__dirname, 'uploads', 'extracted-audio.wav'));
            fs.unlinkSync(path.join(__dirname, 'uploads', 'extracted-audio.wav'));
        }
    }
});

// Transcribe audio using Hugging Face Whisper API
async function transcribeAudio(audioPath) {
    try {
        const data = fs.readFileSync(audioPath);
        console.log('Sending audio to Hugging Face API...');
        const response = await hf.automaticSpeechRecognition({
            model: 'openai/whisper-large-v3',
            data: data,
        });
        console.log('Hugging Face API Response:', response);
        return response.text;
    } catch (error) {
        console.error('Transcription error:', error);
        throw new Error('Failed to transcribe audio.');
    }
}

// Analyze audio
async function analyzeAudio(audioPath, transcription) {
    try {
        // Placeholder for audio analysis logic
        const pace = Math.floor(Math.random() * 100) + 100; // Example: Random pace
        const fluency = 'Smooth speech with regular pauses'; // Example: Fluency analysis
        const tone = 'Average pitch: 220 Hz, Pitch range: 50 Hz'; // Example: Tone analysis
        const fillerCount = Math.floor(Math.random() * 10); // Example: Filler words count
        const volumeAnalysis = 'Volume variability: 0.2'; // Example: Volume analysis

        return {
            pace: `${pace} words per minute`,
            fluency,
            tone,
            fillerCount,
            volumeAnalysis,
        };
    } catch (error) {
        console.error('Audio analysis error:', error);
        throw new Error('Failed to analyze audio.');
    }
}

// Generate feedback using LLM
async function generateFeedback(transcription, analysis) {
    try {
        const prompt = `
            Transcription: ${transcription}
            Pace: ${analysis.pace}
            Fluency: ${analysis.fluency}
            Tone: ${analysis.tone}
            Filler Words: ${analysis.fillerCount}
            Volume Analysis: ${analysis.volumeAnalysis}

            Provide detailed feedback on how the speaker can improve their speech.
        `;

        const response = await hf.textGeneration({
            model: 'mistralai/Mixtral-8x7B-Instruct-v0.1',
            inputs: prompt,
            parameters: { max_new_tokens: 500, temperature: 0.7 },
        });

        return {
            ...analysis,
            suggestions: response.generated_text,
        };
    } catch (error) {
        console.error('Feedback generation error:', error);
        throw new Error('Failed to generate feedback.');
    }
}

// Serve the frontend
app.use(express.static('public'));

// Start the server
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
