#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import OpenAI from "openai";

// Initialize DeepSeek client (OpenAI-compatible API)
const deepseek = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

// Create MCP server
const server = new Server(
  {
    name: "deepseek-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "deepseek_chat",
        description: "Send a query to DeepSeek V3 chat model",
        inputSchema: {
          type: "object",
          properties: {
            prompt: {
              type: "string",
              description: "The prompt to send to DeepSeek",
            },
            model: {
              type: "string",
              description: "DeepSeek model (default: deepseek-chat)",
              enum: ["deepseek-chat", "deepseek-reasoner"],
              default: "deepseek-chat",
            },
            max_tokens: {
              type: "number",
              description: "Maximum tokens in response (default: 4000)",
              default: 4000,
            },
          },
          required: ["prompt"],
        },
      },
      {
        name: "deepseek_reasoner",
        description:
          "Use DeepSeek R1 reasoning model for logic validation, code review, and architecture critique. Returns chain-of-thought reasoning.",
        inputSchema: {
          type: "object",
          properties: {
            prompt: {
              type: "string",
              description: "The reasoning task to send to DeepSeek R1",
            },
            max_tokens: {
              type: "number",
              description: "Maximum tokens in response (default: 8000)",
              default: 8000,
            },
          },
          required: ["prompt"],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === "deepseek_chat") {
      const model = args.model || "deepseek-chat";
      const max_tokens = args.max_tokens || 4000;

      const completion = await deepseek.chat.completions.create({
        model: model,
        messages: [{ role: "user", content: args.prompt }],
        max_tokens: max_tokens,
      });

      return {
        content: [
          {
            type: "text",
            text: completion.choices[0].message.content,
          },
        ],
      };
    } else if (name === "deepseek_reasoner") {
      const max_tokens = args.max_tokens || 8000;

      const completion = await deepseek.chat.completions.create({
        model: "deepseek-reasoner",
        messages: [{ role: "user", content: args.prompt }],
        max_tokens: max_tokens,
      });

      // Extract reasoning chain if available
      let response = completion.choices[0].message.content;
      const reasoning = completion.choices[0].message.reasoning_content;

      if (reasoning) {
        response = `<thinking>\n${reasoning}\n</thinking>\n\n${response}`;
      }

      return {
        content: [
          {
            type: "text",
            text: response,
          },
        ],
      };
    } else {
      throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("DeepSeek MCP server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
