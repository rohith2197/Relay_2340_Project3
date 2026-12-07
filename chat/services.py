"""Integration boundary owned jointly with the US 3 teammate.

Backend contract: answer(question: str, history: list[dict]) -> dict
Return {"answer": "...", "sources": [{"title": "...", "url": "https://..."}]}.
Optionally add "show_help": True when the backend could not answer, so the page
shows how to reach a person.
History is untrusted user input. Apply RAG grounding in the backend.
"""
import inspect

from django.conf import settings
from django.utils.module_loading import import_string


class BackendUnavailable(Exception):
    pass


def unavailable_backend(question, history):
    raise BackendUnavailable("The answer service is not connected yet.")


def _supported_extra_kwargs(backend, extras):
    """Forward optional filter/language arguments only if the backend accepts them."""
    if not extras:
        return {}
    try:
        sig = inspect.signature(backend)
    except (TypeError, ValueError):
        return {}
    params = sig.parameters
    accepts_var_kw = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())
    if accepts_var_kw:
        return extras
    return {k: v for k, v in extras.items() if k in params}


def get_answer(question, history, *, disaster_type=None, phase=None, language="en"):
    backend = import_string(settings.RELAY_ANSWER_BACKEND)
    extras = {}
    if disaster_type:
        extras["disaster_type"] = disaster_type
    if phase:
        extras["phase"] = phase
    if language and language != "en":
        extras["language"] = language
    kwargs = _supported_extra_kwargs(backend, extras)
    result = backend(question=question, history=history, **kwargs)
    if not isinstance(result, dict) or not isinstance(result.get("answer"), str) or not result["answer"].strip():
        raise ValueError("Backend must return a nonempty answer string.")
    sources = result.get("sources", [])
    if not isinstance(sources, list) or any(
        not isinstance(source, dict)
        or not isinstance(source.get("title"), str)
        or not isinstance(source.get("url", ""), str)
        for source in sources
    ):
        raise ValueError("Backend returned invalid sources.")
    response = {"answer": result["answer"], "sources": sources}
    if result.get("show_help") is True:
        response["show_help"] = True
    return response
