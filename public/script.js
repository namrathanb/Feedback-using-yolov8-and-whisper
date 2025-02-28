let mediaRecorder;
let recordedChunks = [];
const preview = document.getElementById('preview');
const startButton = document.getElementById('start');
const stopButton = document.getElementById('stop');
const videoUpload = document.getElementById('videoUpload');
const loading = document.getElementById('loading');
const feedbackDiv = document.getElementById('feedback');

startButton.addEventListener('click', startRecording);
stopButton.addEventListener('click', stopRecording);
videoUpload.addEventListener('change', handleVideoUpload);

// Start recording from webcam
async function startRecording() {
    recordedChunks = [];
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    preview.srcObject = stream;

    mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm; codecs=vp9' });

    mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            recordedChunks.push(event.data);
        }
    };

    mediaRecorder.onstop = async () => {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        await processVideo(blob);
        preview.srcObject.getTracks().forEach(track => track.stop());
    };

    mediaRecorder.start();
    startButton.disabled = true;
    stopButton.disabled = false;
}

function stopRecording() {
    mediaRecorder.stop();
    startButton.disabled = false;
    stopButton.disabled = true;
}

// Handle uploaded video
function handleVideoUpload(event) {
    const file = event.target.files[0];
    if (file) {
        preview.src = URL.createObjectURL(file);
        processVideo(file);
    }
}

// Send video to backend
async function processVideo(file) {
    loading.style.display = 'block';
    feedbackDiv.innerHTML = '';

    const formData = new FormData();
    formData.append('video', file);

    try {
        const response = await fetch('/process-video', {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) throw new Error('Failed to process video.');

        const feedback = await response.json();
        displayFeedback(feedback);
    } catch (error) {
        console.error('Error:', error);
        feedbackDiv.innerHTML = `<p style="color: red;">Error: ${error.message}</p>`;
    } finally {
        loading.style.display = 'none';
    }
}

// Display feedback
function displayFeedback(feedback) {
    const yoloAnalysis = feedback.bodyLanguage || {};
    feedbackDiv.innerHTML = `
        <h2>Feedback</h2>
        <h3>Audio Analysis:</h3>
        <ul>
            <li><strong>Pace:</strong> ${feedback.pace || 'Not available'}</li>
            <li><strong>Fluency:</strong> ${feedback.fluency || 'Not available'}</li>
            <li><strong>Tone:</strong> ${feedback.tone || 'Not available'}</li>
            <li><strong>Filler Words:</strong> ${feedback.fillerCount || 'Not available'}</li>
            <li><strong>Volume Analysis:</strong> ${feedback.volumeAnalysis || 'Not available'}</li>
        </ul>
        <h3>Body Language Analysis:</h3>
        <ul>
            <li><strong>Good Pose:</strong> ${yoloAnalysis.goodPosePercentage || 'Not available'}</li>
            <li><strong>Bad Pose:</strong> ${yoloAnalysis.badPosePercentage || 'Not available'}</li>
            <li><strong>Suggestion:</strong> ${yoloAnalysis.suggestion || 'Not available'}</li>
        </ul>
        <h3>Suggestions:</h3>
        <p>${feedback.suggestions || 'No suggestions available'}</p>
    `;
}
