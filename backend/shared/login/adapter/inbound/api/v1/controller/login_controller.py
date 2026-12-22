from fastapi import APIRouter

router = APIRouter(prefix="/login")

@router.get("")
def feature():
    return {"message": "login engineering page"}