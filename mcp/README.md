# Trazo Code for AI assistants

An [MCP](https://modelcontextprotocol.io) server that lets Claude, and other assistants that support MCP, create and read [Trazo Code](https://trazocode.com): an open 2D code, like QR, made of pen strokes. It can be printed or drawn by hand.

It runs on your computer and does not use the network. It needs [Node.js](https://nodejs.org) 20.9 or later.

## Install

Claude Code:

```sh
claude mcp add trazo-code -- npx -y trazo-code-mcp
```

Claude Desktop, Cursor and others, in their MCP settings:

```json
{
  "mcpServers": {
    "trazo-code": { "command": "npx", "args": ["-y", "trazo-code-mcp"] }
  }
}
```

Then ask, for example: "Make a Trazo Code of https://example.org that I can draw by hand", or "Read the Trazo Code in C:\photos\label.jpg".

## Tools

| Tool | What it does |
|---|---|
| `create_trazo_code` | Turns text into a code. Returns a picture and the strokes to copy by hand, and can save a new PNG or SVG file. It never overwrites one. |
| `read_trazo_code` | Reads the code in a picture on your computer. |

Codes with a password are recognised but not opened, so that the password does not pass through the assistant. Open them at [trazocode.com](https://trazocode.com).

**Status: draft.** The format may change before version 1.0, so do not use it for anything permanent, such as a tattoo.

License: Apache 2.0. [Source and specification](https://github.com/julio004/trazo-code).
