# Roblox Studio MCP Engine (`engines/studio/` — Premium Mode)

Optional route for real Roblox Studio lighting (**Future lighting**), native Creator Store assets, and live Luau staging over Studio's built-in MCP server.

## 1. Official Setup
1. Install Roblox Studio from Roblox's official site and sign in **yourself** (never ask an agent for or share passwords or `.ROBLOSECURITY` cookies).
2. Open a place file and set **`StarterPlayer.AvatarJointUpgrade = Disabled`** manually (Properties panel) so code poses work with classic joints.
3. Open **Assistant → … → Settings → MCP Servers** and turn on **Enable Studio as MCP server** (guide: `https://create.roblox.com/docs/studio/mcp`).
4. Verify with `list_roblox_studios` (from `Roblox/roblox-studio-agent-plugin`). Community fallback if built-in MCP is unavailable: `Chrrxs/robloxstudio-mcp`.

## 2. Safety & Hygiene Rules
- **One upfront approval** before installing/opening Studio; never force-quit Studio or edit its settings files manually.
- **Strip scripts from Creator Store models** before staging any prop/building:
  ```lua
  for _, desc in ipairs(model:GetDescendants()) do
      if desc:IsA("BaseScript") or desc:IsA("ModuleScript") then
          desc:Destroy()
      end
  end
  ```
- **Keep Studio visible on screen** during frame capture (minimised or covered windows return blank frames).
- **Never** upload images/assets to Roblox without explicit user consent, and never use Roblox logos or official game soundtracks.

## 3. Production Notes
- Place-first workflow: build & capture Place 1 (`5–15 s`) for GATE 2 before populating remaining places.
- Inspect faces at full size and the first `3 s` as a `0.25 s` contact strip.
- Follow the per-place visual quality ladder in [references/visual-quality-layer.md](../../references/visual-quality-layer.md) and Studio traps in [references/troubleshooting.md](../../references/troubleshooting.md).
