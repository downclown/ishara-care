# Ishara Care

Gesture-based request system for people who cannot speak. Student prototype, not a medical or emergency device.

- `backend/`: FastAPI and SQLite API (also serves the website)
- `frontend/`: web pages; the gesture model runs in the browser
- `gesture-test/`: model testing page
- `ml/`: training notebook (HaGRIDv2 hand landmarks, CC BY-SA 4.0 variant)

## Run
    cd backend
    python -m pip install -r requirements.txt
    python -m uvicorn main:app --reload

Open http://127.0.0.1:8000
