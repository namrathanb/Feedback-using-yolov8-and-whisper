import cv2
import json
import sys
from ultralytics import YOLO

def analyze_video(video_path):
    try:
        model = YOLO("yolov8n.pt")  # Load a pretrained YOLO model
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError("Error: Cannot open video file.")
        
        results = []
        frame_count = 0
        
        while True:
            ret, frame = cap.read()
            if not ret:
                break  # Stop if the video ends
            
            # Perform YOLO inference
            yolo_results = model(frame)
            frame_data = []
            
            for result in yolo_results:
                for box in result.boxes.data.tolist():
                    frame_data.append({
                        "x1": box[0], "y1": box[1],
                        "x2": box[2], "y2": box[3],
                        "confidence": box[4],
                        "class": int(box[5])
                    })
            
            results.append({"frame": frame_count, "detections": frame_data})
            frame_count += 1
        
        cap.release()
        return {"body_language_analysis": results}
    
    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No video file provided."}))
        sys.exit(1)
    
    video_path = sys.argv[1]
    analysis = analyze_video(video_path)
    print(json.dumps(analysis))
