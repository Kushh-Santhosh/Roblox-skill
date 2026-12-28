# NVIDIA NIM MCP Server

Zero-dependency Python 3 stdio MCP server for calling NVIDIA NIM models (`https://integrate.api.nvidia.com/v1`) from the Antigravity App.

## Tools
- `nvidia_list_models` — list/filter models available to your key
- `nvidia_chat` — send a chat completion prompt to any model ID

## Configuration
Your key is read from `NVIDIA_API_KEY` in the environment, or from `.env` in this directory (gitignored, `chmod 600`).

Optional overrides:
- `NVIDIA_MODEL` — default model ID (default: `nvidia/nemotron-3.5-lightning-30b-a3b`)
- `NVIDIA_BASE_URL` — API base URL (default: `https://integrate.api.nvidia.com/v1`)

## Register in Antigravity App
Add this entry under `"mcpServers"` in `~/.gemini/config/mcp_config.json` (merge with existing servers if any):

```json
{
  "mcpServers": {
    "nvidia-nim": {
      "command": "/Library/Frameworks/Python.framework/Versions/3.14/bin/python3",
      "args": [
        "/Users/saitejas/Downloads/roblex reels/roblex 3d/nvidia-nim-mcp/server.py"
      ]
    }
  }
}
```

Then inspect the connection in the Antigravity App under **Additional Options (...) > MCP Servers**.
