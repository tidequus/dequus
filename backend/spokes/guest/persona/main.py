from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "https://tidequus.com", "https://www.tidequus.com"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

try:
    from launcher.feature.adapter.inbound.api.v1.controller.feature_controller import router as feature_router
except ImportError:
    from backend.spokes.launcher.feature.adapter.inbound.api.v1.controller.feature_controller import router as feature_router

try:
    from cctv.controller.cctv_controller import router as cctv_router
except ImportError:
    from backend.cctv.controller.cctv_controller import router as cctv_router