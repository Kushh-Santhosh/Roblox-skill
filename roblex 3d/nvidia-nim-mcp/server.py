#!/usr/bin/env python3
"""Zero-dependency stdio MCP server for NVIDIA NIM (integrate.api.nvidia.com/v1).

Reads NVIDIA_API_KEY from the process environment, or falls back to a sibling `.env` file.
Exposes two tools:
  - nvidia_list_models: list/filter models available to the key
  - nvidia_chat: run a chat completion against any NVIDIA NIM model
"""

from __future__ import annotations

import json
import os
import ssl
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"
DEFAULT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b"
SUPPORTED_PROTOCOLS = ("2025-03-26", "2024-11-05")
SCRIPT_DIR = Path(__file__).resolve().parent


def load_dotenv(env_path: Path) -> None:
    if not env_path.is_file():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val
    except OSError:
        pass


load_dotenv(SCRIPT_DIR / ".env")


def get_config() -> tuple[str, str, str]:
    api_key = os.environ.get("NVIDIA_API_KEY", "").strip()
    base_url = os.environ.get("NVIDIA_BASE_URL", DEFAULT_BASE_URL).strip().rstrip("/")
    default_model = os.environ.get("NVIDIA_MODEL", DEFAULT_MODEL).strip()
    return api_key, base_url, default_model


def build_ssl_context() -> ssl.SSLContext:
    """Create a verified TLS context, handling macOS python.org missing CA bundles."""
    env_ca = os.environ.get("SSL_CERT_FILE", "").strip()
    if env_ca and Path(env_ca).is_file():
        return ssl.create_default_context(cafile=env_ca)
    try:
        import certifi  # type: ignore[import-not-found]

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        pass
    system_ca = Path("/etc/ssl/cert.pem")
    if system_ca.is_file():
        return ssl.create_default_context(cafile=str(system_ca))
    return ssl.create_default_context()


SSL_CONTEXT = build_ssl_context()


def nvidia_request(method: str, path: str, payload: dict[str, Any] | None = None, timeout: int = 120) -> dict[str, Any]:
    api_key, base_url, _ = get_config()
    if not api_key:
        raise RuntimeError(
            "NVIDIA_API_KEY is not set. Set it in mcp_config.json env or in "
            f"{SCRIPT_DIR / '.env'}."
        )
    url = f"{base_url}{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
    }
    if data is not None:
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CONTEXT) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"NVIDIA API HTTP {exc.code}: {body[:1000]}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"NVIDIA API connection error: {exc.reason}") from exc


TOOLS: list[dict[str, Any]] = [
    {
        "name": "nvidia_list_models",
        "description": "List models available via your NVIDIA NIM API key (https://integrate.api.nvidia.com/v1/models). Optionally filter by substring.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Optional case-insensitive substring filter (e.g. 'llama', 'nemotron', 'deepseek', 'qwen').",
                },
                "limit": {
                    "type": "integer",
                    "description": "Maximum number of model IDs to return (default 50).",
                    "default": 50,
                    "minimum": 1,
                    "maximum": 500,
                },
            },
        },
    },
    {
        "name": "nvidia_chat",
        "description": "Send a chat completion prompt to an NVIDIA NIM model (OpenAI-compatible /v1/chat/completions).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {
                    "type": "string",
                    "description": "User message to send to the model.",
                },
                "model": {
                    "type": "string",
                    "description": "NVIDIA model ID (e.g. 'nvidia/nemotron-...', 'meta/llama-...'). Falls back to NVIDIA_MODEL env var or default.",
                },
                "system": {
                    "type": "string",
                    "description": "Optional system instruction.",
                },
                "temperature": {
                    "type": "number",
                    "description": "Sampling temperature (default 0.6).",
                    "default": 0.6,
                },
                "max_tokens": {
                    "type": "integer",
                    "description": "Maximum completion tokens (default 1024).",
                    "default": 1024,
                },
            },
            "required": ["prompt"],
        },
    },
]


def handle_tool_call(name: str, args: dict[str, Any]) -> tuple[str, bool]:
    try:
        if name == "nvidia_list_models":
            query = str(args.get("query", "")).strip().lower()
            limit = int(args.get("limit", 50))
            limit = max(1, min(limit, 500))
            res = nvidia_request("GET", "/models", timeout=30)
            items = res.get("data", [])
            ids = sorted(str(item.get("id", "")) for item in items if item.get("id"))
            if query:
                ids = [mid for mid in ids if query in mid.lower()]
            shown = ids[:limit]
            header = f"Found {len(ids)} matching model(s) (showing {len(shown)}):"
            return "\n".join([header, *shown]) if shown else "No matching models found.", False

        if name == "nvidia_chat":
            prompt = str(args.get("prompt", "")).strip()
            if not prompt:
                return "Error: 'prompt' must be a non-empty string.", True
            _, _, default_model = get_config()
            model = str(args.get("model", "")).strip() or default_model
            messages: list[dict[str, str]] = []
            system = str(args.get("system", "")).strip()
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})

            payload = {
                "model": model,
                "messages": messages,
                "temperature": float(args.get("temperature", 0.6)),
                "max_tokens": int(args.get("max_tokens", 1024)),
            }
            res = nvidia_request("POST", "/chat/completions", payload=payload, timeout=120)
            choices = res.get("choices") or []
            if not choices:
                return f"Unexpected response (no choices): {json.dumps(res)[:1000]}", True
            message = choices[0].get("message") or {}
            content = message.get("content") or ""
            reasoning = message.get("reasoning_content")
            if reasoning and not content:
                content = f"[reasoning]\n{reasoning}"
            return f"[model: {model}]\n\n{content}", False

        return f"Unknown tool: {name}", True
    except Exception as exc:  # noqa: BLE001
        return f"Error: {exc}", True


def send_message(msg: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(msg, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def handle_request(msg: dict[str, Any]) -> None:
    method = msg.get("method")
    req_id = msg.get("id")
    params = msg.get("params") or {}

    # Notifications have no id and expect no response.
    if req_id is None:
        return

    if method == "initialize":
        client_proto = str(params.get("protocolVersion", ""))
        chosen = client_proto if client_proto in SUPPORTED_PROTOCOLS else SUPPORTED_PROTOCOLS[-1]
        send_message(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": chosen,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "nvidia-nim-mcp", "version": "1.0.0"},
                },
            }
        )
        return

    if method == "ping":
        send_message({"jsonrpc": "2.0", "id": req_id, "result": {}})
        return

    if method == "tools/list":
        send_message({"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}})
        return

    if method == "tools/call":
        name = str(params.get("name", ""))
        args = params.get("arguments") or {}
        if not isinstance(args, dict):
            args = {}
        text, is_error = handle_tool_call(name, args)
        send_message(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": text}],
                    "isError": is_error,
                },
            }
        )
        return

    send_message(
        {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        }
    )


def main() -> int:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            send_message(
                {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": "Parse error"},
                }
            )
            continue
        if isinstance(msg, dict):
            handle_request(msg)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
