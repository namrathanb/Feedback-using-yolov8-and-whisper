import whisper
import sys
import os
import subprocess

def convert_audio(input_audio):
    """ Converts audio to 16kHz WAV format for Whisper compatibility. """
    output_audio = "converted_audio.wav"
    
    try:
        command = f"ffmpeg -i {input_audio} -ar 16000 -ac 1 -c:a pcm_s16le {output_audio} -y"
        subprocess.run(command, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return output_audio
    except Exception as e:
        print(f"Error in audio conversion: {e}")
        return None

def transcribe_audio(audio_path):
    """ Transcribes audio locally using OpenAI Whisper. """
    try:
        model = whisper.load_model("base")  # Change model if needed
        processed_audio = convert_audio(audio_path)
        if not processed_audio:
            return None

        result = model.transcribe(processed_audio)
        os.remove(processed_audio)  # Clean up temp file
        return result["text"]
    except Exception as e:
        print(f"Transcription failed: {e}")
        return None

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python whisper_transcribe.py <audio_file>")
        sys.exit(1)

    audio_file = sys.argv[1]
    
    if not os.path.exists(audio_file):
        print("Error: Audio file not found!")
        sys.exit(1)

    transcription = transcribe_audio(audio_file)
    if transcription:
        print(transcription)
    else:
        print("Error: Could not transcribe the audio.")
