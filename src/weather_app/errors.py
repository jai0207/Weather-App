"""API errors and the single JSON error body every failure is returned in.

PROVISIONAL SHAPE: the repository contains no documented error body (the
frontend only checks `response.ok`). Everything about the body lives in
`error_response` below, so if the frontend contract specifies a different
shape, this is the only place that changes.

    {"error": {"code": "...", "message": "...", "retryable": false}}
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

_RETRYABLE_STATUSES = {429, 502, 503, 504}
_HTTP_CODES = {
    404: "not_found",
    405: "method_not_allowed",
    429: "rate_limited",
}


class ApiError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        *,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.retryable = retryable


class UpstreamError(ApiError):
    """The weather provider failed or returned something unusable."""

    def __init__(self, message: str = "The weather provider is unavailable.") -> None:
        super().__init__(502, "upstream_unavailable", message, retryable=True)


def error_response(
    status_code: int, code: str, message: str, *, retryable: bool = False
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "retryable": retryable}},
    )


async def _handle_api_error(_: Request, exc: ApiError) -> JSONResponse:
    return error_response(
        exc.status_code, exc.code, exc.message, retryable=exc.retryable
    )


async def _handle_validation_error(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    parts: list[str] = []
    for err in exc.errors()[:3]:
        where = ".".join(
            str(p) for p in err["loc"] if p not in ("query", "body", "path")
        )
        parts.append(f"{where}: {err['msg']}" if where else str(err["msg"]))
    return error_response(422, "validation_error", "; ".join(parts))


async def _handle_http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = _HTTP_CODES.get(exc.status_code, "http_error")
    return error_response(
        exc.status_code,
        code,
        str(exc.detail),
        retryable=exc.status_code in _RETRYABLE_STATUSES,
    )


async def _handle_unexpected(_: Request, exc: Exception) -> JSONResponse:
    return error_response(500, "internal_error", "Internal server error.")


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, _handle_api_error)
    app.add_exception_handler(RequestValidationError, _handle_validation_error)
    app.add_exception_handler(StarletteHTTPException, _handle_http_error)
    app.add_exception_handler(Exception, _handle_unexpected)