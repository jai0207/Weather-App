from fastapi import APIRouter, HTTPException, status

router = APIRouter(tags=["weather"])


@router.get("/weather")
async def get_weather() -> None:
    # Placeholder: the real implementation arrives in Batch 2.
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="GET /weather is not implemented yet.",
    )