import json
import logging
import time

from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from knowledge.models import Document

from .models import AnswerFeedback
from .services import BackendUnavailable, get_answer
from .usage import record_failure

logger = logging.getLogger(__name__)

ALLOWED_LANGUAGES = ("en", "es")


def _parse_json_object(request):
    if request.content_type != "application/json":
        return None, JsonResponse({"error": "Send a JSON request."}, status=415)
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError):
        return None, JsonResponse({"error": "Invalid JSON."}, status=400)
    if not isinstance(data, dict):
        return None, JsonResponse({"error": "Expected a JSON object."}, status=400)
    return data, None


def _validate_optional_choice(value, valid_values, label):
    if value is None or value == "":
        return ""
    if not isinstance(value, str) or value not in valid_values:
        raise ValueError(f"Invalid {label}.")
    return value


@require_GET
@never_cache
def index(request):
    return render(request, "chat/index.html", {
        "backend_pending": settings.RELAY_ANSWER_BACKEND == "chat.services.unavailable_backend",
        "disaster_choices": [c for c in Document.DisasterType.choices if c[0] != Document.DisasterType.GENERAL],
        "phase_choices": [c for c in Document.Phase.choices if c[0] != Document.Phase.GENERAL],
    })


@require_GET
def health(request):
    # Process liveness only; this does not assert that the RAG backend is ready.
    return JsonResponse({"status": "ok"})


@require_POST
@never_cache
def ask(request):
    data, err = _parse_json_object(request)
    if err is not None:
        return err
    question = data.get("question")
    if not isinstance(question, str) or not 1 <= len(question.strip()) <= 2000:
        return JsonResponse({"error": "Enter a question between 1 and 2,000 characters."}, status=400)
    history = data.get("history", [])
    if not isinstance(history, list) or len(history) > 20 or any(
        not isinstance(message, dict)
        or message.get("role") not in ("user", "assistant")
        or not isinstance(message.get("content"), str)
        or not 1 <= len(message["content"]) <= 12000
        for message in history
    ):
        return JsonResponse({"error": "Invalid conversation history. Start a new chat."}, status=400)
    try:
        disaster_type = _validate_optional_choice(
            data.get("disaster_type"), Document.DisasterType.values, "disaster_type"
        )
        phase = _validate_optional_choice(
            data.get("phase"), Document.Phase.values, "phase"
        )
        language = _validate_optional_choice(
            data.get("language"), ALLOWED_LANGUAGES, "language"
        ) or "en"
    except ValueError as exc:
        return JsonResponse({"error": str(exc)}, status=400)

    history = [{"role": m["role"], "content": m["content"]} for m in history]
    extra_kwargs = {}
    if disaster_type:
        extra_kwargs["disaster_type"] = disaster_type
    if phase:
        extra_kwargs["phase"] = phase
    if language != "en":
        extra_kwargs["language"] = language

    started = time.perf_counter()
    try:
        result = (
            get_answer(question.strip(), history, **extra_kwargs)
            if extra_kwargs
            else get_answer(question.strip(), history)
        )
        return JsonResponse(result)
    except BackendUnavailable:
        record_failure(started, 503, "BackendUnavailable")
        return JsonResponse({"error": "Relay's answer service is not connected yet. Please try again once the project backend is ready."}, status=503)
    except Exception as exc:
        record_failure(started, 502, type(exc).__name__)
        # Do not log questions, history, credentials, or backend exception text.
        logger.error("Answer service failure: %s", type(exc).__name__)
        return JsonResponse({"error": "Relay could not get an answer. Please try again."}, status=502)


@require_POST
@never_cache
def feedback(request):
    """Store anonymous helpfulness feedback without any question or answer text."""
    data, err = _parse_json_object(request)
    if err is not None:
        return err
    helpful = data.get("helpful")
    if not isinstance(helpful, bool):
        return JsonResponse({"error": "helpful must be true or false."}, status=400)
    try:
        reason = _validate_optional_choice(
            data.get("reason"), AnswerFeedback.Reason.values, "reason"
        )
        language = _validate_optional_choice(
            data.get("language"), ALLOWED_LANGUAGES, "language"
        ) or "en"
        disaster_type = _validate_optional_choice(
            data.get("disaster_type"), Document.DisasterType.values, "disaster_type"
        )
        phase = _validate_optional_choice(
            data.get("phase"), Document.Phase.values, "phase"
        )
    except ValueError as exc:
        return JsonResponse({"error": str(exc)}, status=400)

    if helpful:
        reason = ""
    AnswerFeedback.objects.create(
        helpful=helpful,
        reason=reason,
        language=language,
        disaster_type=disaster_type,
        phase=phase,
    )
    return JsonResponse({"status": "ok"})
