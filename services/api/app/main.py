from fastapi import FastAPI

app = FastAPI(title="Redshift API")

@app.get("/api/health")
def health():
    return {"status": "ok"}
