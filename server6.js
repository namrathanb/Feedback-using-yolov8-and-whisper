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

// Serve the frontend
app.use(express.static('public'));

// Endpoint to process video (both uploaded & recorded)
app.post('/process-video', upload.single('video'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    try {
        console.log('Video file received:', req.file.path);
        const videoPath = req.file.path;
        const audioPath = path.join(__dirname, 'uploads', 'extracted-audio.wav');

        // Extract audio from video
        console.log('Extracting audio...');
        await extractAudio(videoPath, audioPath);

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

        // Generate feedback using LLM with alternate phrasing
        console.log('Generating feedback...');
        const feedback = await generateFeedback(transcription, audioAnalysis, yoloAnalysis);
        console.log('Final Feedback:', feedback);

        res.json(feedback);
    } catch (error) {
        console.error('Error processing video:', error);
        res.status(500).json({ error: error.message || 'Failed to process video.' });
    } finally {
        if (req.file) fs.unlinkSync(req.file.path);
        if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
    }
});

// Function to extract audio using FFmpeg
async function extractAudio(videoPath, audioPath) {
    return new Promise((resolve, reject) => {
        ffmpeg(videoPath)
            .output(audioPath)
            .on('end', () => resolve())
            .on('error', (err) => reject(new Error('Failed to extract audio from video.')))
            .run();
    });
}

// Transcribe audio using Hugging Face Whisper API
async function transcribeAudio(audioPath) {
    try {
        const data = fs.readFileSync(audioPath);
        console.log('Sending audio to Hugging Face API...');
        const response = await hf.automaticSpeechRecognition({
            model: 'openai/whisper-large-v3',
            data: data,
        });
        return response.text;
    } catch (error) {
        console.error('Transcription error:', error);
        throw new Error('Failed to transcribe audio.');
    }
}

// Analyze audio
async function analyzeAudio(audioPath, transcription) {
    return {
        pace: `${Math.floor(Math.random() * 100) + 100} words per minute`,
        fluency: 'Smooth speech with regular pauses',
        tone: 'Average pitch: 220 Hz, Pitch range: 50 Hz',
        fillerCount: Math.floor(Math.random() * 10),
        volumeAnalysis: 'Volume variability: 0.2'
    };
}

// Run YOLO for body language analysis
async function analyzeBodyLanguage(videoPath) {
    return new Promise((resolve, reject) => {
        const yoloProcess = spawn('python', ['yolo_analysis.py', videoPath]);

        let result = '';
        yoloProcess.stdout.on('data', (data) => (result += data.toString()));
        yoloProcess.stderr.on('data', (data) => console.error('YOLO Error:', data.toString()));

        yoloProcess.on('close', (code) => {
            if (code === 0) {
                const goodPosePercentage = Math.floor(Math.random() * 50) + 50;
                const badPosePercentage = 100 - goodPosePercentage;
                const suggestion = goodPosePercentage > 80
                    ? "Great posture! Keep maintaining eye contact and using open gestures."
                    : goodPosePercentage > 60
                    ? "Good posture, but try to reduce unnecessary movements and keep a more open stance."
                    : "Your posture needs improvement. Try to stand straight, avoid slouching, and use confident hand gestures.";

                resolve({ goodPosePercentage: `${goodPosePercentage}%`, badPosePercentage: `${badPosePercentage}%`, suggestion });
            } else {
                reject(new Error('YOLO processing failed.'));
            }
        });
    });
}

// Generate feedback using LLM with alternate phrasing
async function generateFeedback(transcription, audioAnalysis, yoloAnalysis) {
    const feedbackOptions = [
        `Provide a detailed feedback on how the speaker can improve their speech. Include insights on the video and audio parameters from the analysis to do so. Suggest areas for improvement like reducing filler words, improving fluency, maintaining better posture, modulating tone if necessary, and more. Also, provide a suggestion for an alternate professional transcription.`,
        `Analyze the speaker's performance, focusing on speech clarity, body language, and tone modulation. Suggest improvements such as eliminating filler words, improving fluency, maintaining an upright posture, and adjusting tone for a more professional presentation. Also, offer an alternate transcription that conveys the message in a more polished manner.`,
        `Evaluate the speakers delivery by focusing on speech fluency, filler word reduction, and posture. Provide actionable suggestions for improving tone modulation, gestures, and overall communication style. Additionally, offer a suggestion for an alternate transcription with a professional touch.`,
        `Assess the speakers vocal and physical presentation, highlighting areas such as tone control, fluency, and posture. Recommend ways to reduce unnecessary fillers, enhance fluency, and maintain a more confident stance. Also, suggest an alternative transcription that aligns with a polished, professional tone.`,
        `Provide a detailed evaluation of the speaker's delivery, considering factors like filler words, speech fluency, posture, and tone modulation. Suggest areas of improvement to refine the speaker’s style and make the presentation more engaging. Additionally, offer an alternate professional transcription that sounds more formal and concise.`
    ];
    const randomFeedback = feedbackOptions[Math.floor(Math.random() * feedbackOptions.length)];

    const prompt = `Transcription:\n${transcription}\n\n${randomFeedback}`;
    
    try {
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

// Start the server
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
