import json
import logging
import sys
import traceback
from datetime import datetime, timezone


class JSONFormatter(logging.Formatter):
    """
    Formats all log records as single-line JSON.
    Compatible with Python 3.12, 3.13, 3.14+

    Python 3.14 changed formatMessage() internals — we resolve
    the message directly via record.getMessage() instead.
    """

    def format(self, record: logging.LogRecord) -> str:
        # Resolve message directly — works on all Python versions including 3.14
        record.message = record.getMessage()

        log_entry = {
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
            "level": record.levelname,
            "logger": record.name,
            "message": record.message,
        }

        # Attach any extra fields passed via extra={}
        skip_keys = {
            "name", "msg", "args", "levelname", "levelno", "pathname",
            "filename", "module", "exc_info", "exc_text", "stack_info",
            "lineno", "funcName", "created", "msecs", "relativeCreated",
            "thread", "threadName", "processName", "process", "message",
            "taskName",
        }
        for key, value in record.__dict__.items():
            if key not in skip_keys:
                log_entry[key] = value

        # Attach exception info if present
        if record.exc_info:
            log_entry["exception"] = {
                "type": record.exc_info[0].__name__ if record.exc_info[0] else None,
                "message": str(record.exc_info[1]) if record.exc_info[1] else None,
                "traceback": traceback.format_exception(*record.exc_info),
            }

        return json.dumps(log_entry, default=str)


def setup_logging(log_level: str = "INFO") -> None:
    """
    Replace default uvicorn/FastAPI logging with structured JSON logging.
    Call this once at application startup in main.py lifespan.
    """
    # fmt="%(message)s" required for Python 3.14 compatibility
    formatter = JSONFormatter(fmt="%(message)s")

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, log_level.upper(), logging.INFO))
    root_logger.handlers.clear()
    root_logger.addHandler(handler)

    for logger_name in ("uvicorn", "uvicorn.error", "uvicorn.access", "fastapi"):
        uvicorn_logger = logging.getLogger(logger_name)
        uvicorn_logger.handlers.clear()
        uvicorn_logger.addHandler(handler)
        uvicorn_logger.propagate = False

    logging.getLogger(__name__).info(
        "Structured JSON logging initialized",
        extra={"log_level": log_level}
    )