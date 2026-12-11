from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "https://tidequus.com", "https://www.tidequus.com"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)