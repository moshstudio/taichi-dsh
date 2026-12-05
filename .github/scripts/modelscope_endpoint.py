"""Shared ModelScope Hub host selection for release mirroring."""

from __future__ import annotations

import os

DEFAULT_MODELSCOPE_ENDPOINT = 'https://modelscope.cn'


def modelscope_endpoint(value: str | None = None) -> str:
    """Return the Hub origin used for resolve URLs and HubApi uploads."""
    if value is None:
        raw = os.environ.get('MODELSCOPE_ENDPOINT', DEFAULT_MODELSCOPE_ENDPOINT)
    else:
        raw = value
    cleaned = (raw or '').strip().rstrip('/')
    if cleaned not in ('https://modelscope.cn', 'https://www.modelscope.ai'):
        raise ValueError(
            'MODELSCOPE_ENDPOINT must be https://modelscope.cn or https://www.modelscope.ai'
        )
    return cleaned


def modelscope_resolve_url(repo_id: str, path_in_repo: str, *, endpoint: str | None = None) -> str:
    host = modelscope_endpoint(endpoint)
    cleaned_path = path_in_repo.lstrip('/')
    return f'{host}/models/{repo_id}/resolve/master/{cleaned_path}'


def create_modelscope_api(token: str):
    """Create a HubApi authenticated against MODELSCOPE_ENDPOINT."""
    from modelscope.hub.api import HubApi

    endpoint = modelscope_endpoint()
    api = HubApi(endpoint=endpoint)
    api.login(token)
    return api
