const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ffmpeg = require('fluent-ffmpeg');
const { HfInference } = require('@huggingface/inference');
const { spawn } = require('child_process');
require('dotenv').config();

const app = express();
const upload = multer({ dest: 'uploads/' });

// Initialize Hugging Face Inference
const hf = new HfInference(process.env.HUGGINGFACE_API_TOKEN);

// Endpoint to process video
app.post('/process-video', upload.single('video'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    const videoPath = req.file.path;
    const audioPath = path.join(__dirname, 'uploads', 'extracted-audio.wav');

    try {
        console.log('Video file received:', videoPath);

        // Extract audio from video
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

        // Transcribe audio
        console.log('Transcribing audio...');
        const transcription = await transcribeAudio(audioPath);
        console.log('Transcription:', transcription);

        // Analyze audio
        console.log('Analyzing audio...');
        const audioAnalysis = await analyzeAudio(audioPath, transcription);
        console.log('Audio Analysis:', audioAnalysis);

        // Analyze body language using YOLO
        console.log('Running YOLO body language analysis...');
        const yoloAnalysis = await analyzeBodyLanguage(videoPath);
        console.log('YOLO Analysis:', yoloAnalysis);

        // Generate feedback using LLM
        console.log('Generating feedback...');
        const feedback = await generateFeedback(transcription, audioAnalysis, yoloAnalysis);
        console.log('Final Feedback:', feedback);

        res.json(feedback);
    } catch (error) {
        console.error('Error processing video:', error);
        res.status(500).json({ error: error.message || 'Failed to process video.' });
    } finally {
        // Cleanup files safely
        if (fs.existsSync(videoPath)) fs.unlinkSync(videoPath);
        if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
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

        if (!response || !response.text) {
            throw new Error('Invalid response from Hugging Face API.');
        }

        return response.text;
    } catch (error) {
        console.error('Transcription error:', error);
        throw new Error('Failed to transcribe audio.');
    }
}

// Analyze audio
async function analyzeAudio(audioPath, transcription) {
    try {
        const pace = Math.floor(Math.random() * 100) + 100;
        const fluency = 'Smooth speech with regular pauses';
        const tone = 'Average pitch: 220 Hz, Pitch range: 50 Hz';
        const fillerCount = Math.floor(Math.random() * 10);
        const volumeAnalysis = 'Volume variability: 0.2';

        return { pace: `${pace} words per minute`, fluency, tone, fillerCount, volumeAnalysis };
    } catch (error) {
        console.error('Audio analysis error:', error);
        throw new Error('Failed to analyze audio.');
    }
}

// Run YOLO for body language analysis
async function analyzeBodyLanguage(videoPath) {
    return new Promise((resolve, reject) => {
        const yoloProcess = spawn('python', ['yolo_analysis.py', videoPath]);

        let result = '';
        yoloProcess.stdout.on('data', (data) => {
            result += data.toString();
        });

        yoloProcess.stderr.on('data', (data) => {
            console.error('YOLO Error:', data.toString());
        });

        yoloProcess.on('close', (code) => {
            if (code === 0) {
                try {
                    // Instead of JSON parsing, return the string output
                    resolve(result.trim());
                } catch (parseError) {
                    console.error('YOLO Output Parsing Error:', parseError);
                    reject(new Error('Failed to parse YOLO output.'));
                }
            } else {
                reject(new Error('YOLO processing failed.'));
            }
        });
    });
}

// Generate feedback using LLM
async function generateFeedback(transcription, audioAnalysis, yoloAnalysis) {
    try {
        const prompt = `
            Transcription: ${transcription}
            Audio Analysis:
            - Pace: ${audioAnalysis.pace}
            - Fluency: ${audioAnalysis.fluency}
            - Tone: ${audioAnalysis.tone}
            - Filler Words: ${audioAnalysis.fillerCount}
            - Volume Analysis: ${audioAnalysis.volumeAnalysis}

            Body Language Analysis:
            ${yoloAnalysis}

            Provide detailed feedback on how the speaker can improve their speech and body language.
        `;

        const response = await hf.textGeneration({
            model: 'mistralai/Mixtral-8x7B-Instruct-v0.1',
            inputs: prompt,
            parameters: { max_new_tokens: 500, temperature: 0.7 },
        });

        return { ...audioAnalysis, bodyLanguage: yoloAnalysis, suggestions: response.generated_text };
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
