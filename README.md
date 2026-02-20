# Claude MD: Multi-Agent Orchestration

A production-tested `CLAUDE.md` configuration for multi-model delegation in Claude Code and Claude Desktop. Routes tasks to **Claude**, **Gemini**, and **DeepSeek R1** — best model for each task type, cost minimized as secondary optimization.

## The Problem

Running Claude Opus/Sonnet for everything is expensive. But blindly delegating to cheaper models loses quality. The question: **which model is genuinely best at which task?**

## The Solution

A research-backed delegation framework that:
- **Keeps code generation in Claude** (79.6% SWE-bench, native codebase context)
- **Sends analysis/research to Gemini** (1M context, $0.50-$12/M)
- **Uses DeepSeek R1 for logic validation** (95.7% AIME reasoning, $0.55/$2.19)
- **Achieves 90%+ Claude token reduction** on analytical work

## Architecture

```
Claude Sonnet 4.6 (Default Driver — $3/$15)
│
├── CODE: Claude (Native)
│   └── REVIEW (>100 lines): DeepSeek R1 → Generator-Verifier pattern
│
├── ANALYSIS: Gemini Flash ($0.50/$3)
│   └── ESCALATE: Gemini Pro ($2/$12) for multi-source synthesis
│
├── RESEARCH: Gemini web_search → Gemini Pro synthesis
│
└── LOGIC VALIDATION: DeepSeek R1 ($0.55/$2.19)
```

## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Code stays in Claude | Native codebase context > cheaper model. Context Tax makes switching net-negative. |
| DeepSeek R1 for code review | 95.7% AIME, transparent CoT, 5.5x cheaper than Gemini Pro for reasoning |
| Gemini Flash for analysis | 1M flat-rate context, 213 tok/s, $0.50/$3.00 |
| Gemini Pro for research synthesis | Beats all models on structured multi-source synthesis |
| GPT-5.3 Codex rejected | 56.8% SWE-bench Pro — disqualifying quality gap despite terminal execution strength |
| Opus via hybrid escalation | Sub-agent for quick tasks, model switch for multi-turn sessions |

## What's Included

```
CLAUDE.md                                    # Drop-in configuration file
docs/
  research/
    multi-model-delegation-plan.md           # Full research: benchmarks, pricing, architecture review
setup/
  deepseek-mcp-server.js                     # Minimal DeepSeek MCP server (Node.js)
  claude-desktop-config-example.json         # Example MCP configuration
```

## Quick Start

### 1. Set up MCP servers

You need Gemini and DeepSeek MCP servers configured. Example Claude Desktop config:

```json
{
  "mcpServers": {
    "gemini": {
      "command": "node",
      "args": ["/path/to/gemini-mcp/index.js"],
      "env": {
        "GOOGLE_API_KEY": "your-google-api-key"
      }
    },
    "deepseek": {
      "command": "node",
      "args": ["/path/to/deepseek-mcp/index.js"],
      "env": {
        "DEEPSEEK_API_KEY": "your-deepseek-api-key"
      }
    }
  }
}
```

### 2. Copy CLAUDE.md

Copy `CLAUDE.md` to your project root or `~/.claude/CLAUDE.md` for global use.

### 3. Customize the Identity section

Replace the placeholder identity with your role and domain.

## MCP Server Requirements

This framework requires two MCP servers exposing these tools:

**Gemini MCP** (analysis & research):
- `ask_gemini` — Gemini Flash for general analysis
- `ask_gemini_pro` — Gemini Pro for research synthesis
- `web_search` — Google Search grounding
- `web_reader` — URL content extraction
- `parse_document` — Multimodal OCR

**DeepSeek MCP** (logic validation):
- `deepseek_reasoner` — R1 chain-of-thought reasoning
- `deepseek_chat` — V3 general chat (optional)

A minimal DeepSeek MCP server is included in `setup/deepseek-mcp-server.js`.

## Research Methodology

The delegation framework was developed through:
1. **Benchmark analysis** of 5 model families across SWE-bench, AIME, Terminal-Bench
2. **Sub-capability mapping** — which model wins at logic design vs. implementation vs. review
3. **Context Tax analysis** — when switching models costs more than it saves
4. **3 rounds of Gemini Architect Review** with progressively refined optimization framing
5. **Live testing** of the Generator-Verifier pattern with DeepSeek R1

Full research with benchmarks, pricing tables, and architect review notes is in `docs/research/`.

## Cost Comparison

```
Code generation (200-line module):
  Before: ~20,000 Claude tokens
  After:  ~12,000 Claude + ~2,500 DeepSeek tokens
  Quality: HIGHER (Generator-Verifier catches bugs single model misses)

Competitive analysis report:
  Before: ~21,000 Claude tokens
  After:  ~800 Claude + ~8,000 Gemini tokens
  Savings: 96% Claude reduction

Research synthesis:
  Before: ~25,000 Claude tokens
  After:  ~1,000 Claude + ~12,000 Gemini tokens
  Savings: 96% Claude reduction
```

## License

MIT

## Credits

Built by [Arkya AI](https://github.com/Arkya-AI). Framework designed through iterative research with Claude Opus 4.6, Gemini 3 Pro, and DeepSeek R1.
