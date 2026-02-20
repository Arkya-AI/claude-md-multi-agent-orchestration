# Multi-Model Delegation Framework: Best Performance at Least Cost

## Context

You currently delegate heavy lifting from Claude to Gemini via MCP (~90% Claude token reduction). The goal: **best possible output quality for each task type, with cost minimized as secondary optimization.** This plan adds DeepSeek R1 for logic validation and optimizes the existing Claude + Gemini delegation.

## Research Findings

### Model Comparison (Feb 2026)

| Model | Input $/M | Output $/M | SWE-bench | Speed | Context |
|-------|-----------|------------|-----------|-------|---------|
| Claude Opus 4.6 | $5.00 | $25.00 | **80.8%** | 40-60 tok/s | 1M |
| Claude Sonnet 4.6 | $3.00 | $15.00 | 79.6% | 80-100 tok/s | 1M |
| Gemini 3.1 Pro | $2.00 | $12.00 | 80.6% | 60-80 tok/s | 1M |
| Gemini 3 Flash | $0.50 | $3.00 | 78.0% | **213 tok/s** | 1M |
| DeepSeek R1 | $0.55 | $2.19 | — | Moderate | 128K |

### Code Generation Sub-Capabilities — Who Wins Where

| Sub-Capability | Best Model | Why | Runner-Up |
|----------------|-----------|-----|-----------|
| **Logic/algorithm design** | Claude Opus 4.6 | Reasoning-first, root cause analysis, 18% self-testing boost | Sonnet 4.6 |
| **Code architecture** | Claude Opus 4.6 | 1M context, +20 pts on multi-file SWE-bench | Gemini 3.1 Pro |
| **Syntax/implementation** | Gemini 3 Flash / Sonnet 4.6 | Fewest syntax errors; Sonnet native integration | Gemini 3.1 Pro |
| **Test generation** | Claude Sonnet 4.6 | Self-testing is highest-leverage capability, 82% defect recall | Opus 4.6 |
| **Bug detection (logic)** | DeepSeek R1 | 95.7% AIME, transparent CoT traces, 5.5x cheaper than Gemini Pro thinking | Claude Opus 4.6 |
| **Bug detection (security)** | Claude Opus 4.6 | Deep reasoning catches security patterns | DeepSeek R1 |
| **Refactoring** | Claude Opus 4.6 | Consolidates shared logic vs duplicating | DeepSeek V3.2 |
| **Documentation** | Gemini 3.1 Pro (large repos) / Sonnet 4.6 (prose) | Gemini for synthesis, Sonnet for natural language | — |

### GPT-5.3 Codex: Verdict

**REJECT as general code provider. ACCEPT only as niche terminal execution agent.**

- **77.3% Terminal-Bench #1** — best at executing terminal commands and self-correcting
- **56.8% SWE-bench Pro** — significantly worse than Sonnet (79.6%) for actual software engineering
- Token efficiency (3-5x) sounds good, but "token efficient" often = terse, uncommented code
- 400K context (vs 1M Claude) fragments working memory
- **Bottom line:** Great at running commands, poor at writing maintainable software. At $14/M output (vs Sonnet's $15/M), the $1 savings isn't worth the quality gap.

### The Context Handoff Problem

Switching models mid-task incurs a **"Context Tax":**
- Re-uploading 50K tokens of repo context costs input tokens twice
- New model loses KV cache attention — must re-learn repo structure from scratch
- For a 50K context + 2K output task: switching to a cheaper model often costs MORE total tokens

**Rule of thumb:** Only switch models when the quality gain justifies the context re-upload cost. This limits external hops to review/validation (small input, high reasoning value).

---

## Architecture: Performance-Optimized Delegation

### The Stack (3 providers, 4 models)

**Default session model: Sonnet 4.6** — handles 80%+ of work at $3/$15.
**Opus escalation: Hybrid** — sub-agent for quick tasks, model switch for extended sessions.

```
Claude Sonnet 4.6 (Default Driver — $3/$15)
│  Code gen, orchestration, file I/O, routine delegation
│  79.6% SWE-bench, native codebase awareness
│
│  OPUS ESCALATION (hybrid):
│
│  SPAWN OPUS SUB-AGENT when:
│  → Single-prompt tasks: architecture critique, plan review, decision validation
│  → Quick reasoning: "Is this the right approach?" type questions
│  → Code architecture review before large implementation
│  → Pattern: Pass specific context in prompt → Opus returns structured answer
│
│  ASK USER TO SWITCH TO OPUS (/model opus) when:
│  → Multi-turn planning sessions (new project setup, large refactors)
│  → Complex debugging requiring iterative back-and-forth
│  → High-stakes proposal writing needing multiple revision rounds
│  → Any task requiring extended conversation with full context
│
├── CODE: Claude Sonnet 4.6 (Native)
│   │  ALL code generation stays in Claude ecosystem
│   │  Logic design + implementation + tests in one context
│   │
│   └── REVIEW (>100 lines): DeepSeek R1 (direct API)
│       Generator-Verifier pattern:
│       Sonnet writes → R1 critiques logic → Sonnet applies fixes
│       $0.55/$2.19. No data restrictions.
│
├── ANALYSIS: Gemini 3 Flash (via MCP)
│   │  All analysis >300 words. Doc processing. Summarization.
│   │  1M flat-rate context, 213 tok/s, $0.50/$3.00
│   │
│   └── ESCALATE: Gemini 3.1 Pro (via MCP)
│       Multi-source research synthesis. Structured reports.
│       Handles conflicting data sources. $2/$12.
│
├── RESEARCH: Gemini web_search + web_reader → Gemini 3.1 Pro
│   Competitive intelligence, market research, trend analysis
│   Google Search grounding is unmatched
│
└── LOGIC VALIDATION: DeepSeek R1 (direct API)
    Pre-implementation architecture critique
    "Think before you code" — plan the logic, find the flaws
    No data restrictions. Reasoning only. $0.55/$2.19
```

### Code Generation: When to Decompose

| Task Size | Approach | Models Used |
|-----------|----------|-------------|
| **< 100 lines** | **Monolithic.** Stay in Sonnet. No delegation. | Sonnet 4.6 only |
| **100-200 lines** | **Sonnet + R1 review.** One external hop for logic validation. | Sonnet 4.6 → R1 review → Sonnet fix |
| **> 200 lines** | **Full decomposition.** Sonnet plans + implements, R1 reviews. | Sonnet plan → Sonnet implement → R1 review → Sonnet test/fix |
| **Complex architecture** (>5 files, 500+ lines) | **Escalate to Opus.** Claude asks you to switch model. | Opus plan → (switch to Sonnet) → implement → R1 review |
| **Massive refactor** (1000+ lines) | **Opus + Gemini Flash scan.** | Flash scan → Opus plan → (Sonnet) implement → R1 review |

### The Generator-Verifier Pattern (Detail)

For tasks >100 lines:
```
1. [Claude]  Implement: Write code following plan (native, full context)
2. [R1]      Review: Chain-of-thought critique of logic only (stripped context)
             Input: just the generated code + spec, NOT full repo
             Output: list of logic issues, edge cases missed
3. [Claude]  Fix: Apply R1 feedback + generate tests (back in native context)
```

**Why this works:** R1 only needs the code + spec to find logic bugs (~5K tokens input). The context tax is minimal. And R1's chain-of-thought reasoning genuinely catches errors that Sonnet and Opus miss.

---

## Task Routing Table (Complete)

| Task | Model | Cost (Out $/M) | Quality | Rationale |
|------|-------|-----------------|---------|-----------|
| **Planning (routine)** | Sonnet 4.6 | $15.00 | 95% | Default driver. Handles most planning fine. |
| **Planning (complex architecture)** | Opus 4.6 (escalate) | $25.00 | 100% | Claude asks you to switch. Multi-file, high-stakes only. |
| **Code gen (<100 lines)** | Sonnet 4.6 (native) | $15.00 | 98% | Zero overhead, full codebase context. |
| **Code gen (100-200 lines)** | Sonnet 4.6 → R1 review | $15 + $2.19 | 100%+ | Generator-Verifier beats single model. |
| **Code gen (>200 lines)** | Sonnet plan → Sonnet → R1 → Sonnet | $15 + $2.19 | 98%+ | Full decomposition. |
| **Code review / bug detection** | DeepSeek R1 (direct API) | $2.19 | 100% | Best at logic bugs via chain-of-thought. |
| **Analysis (<1000 words)** | Gemini Flash | $3.00 | 95% | Fast, cheap, flat-rate 1M context. |
| **Research synthesis (multi-source)** | Gemini 3.1 Pro | $12.00 | 100% | Beats Opus on structured multi-source synthesis. |
| **Long doc analysis (>100K tokens)** | Gemini Flash | $3.00 | 95% | No price surcharge for long context. |
| **Proposal writing (draft)** | Sonnet 4.6 | $15.00 | 95% | Best non-robotic prose. |
| **Proposal writing (final)** | Opus 4.6 (escalate) | $25.00 | 100% | Claude asks you to switch for high-stakes polish. |
| **Logic validation / architecture critique** | DeepSeek R1 (direct API) | $2.19 | 100% | Red Teamer — pokes holes in plans. |
| **Multimodal (video/image)** | Gemini Flash/Pro | $3-12 | 100% | Only viable option at this cost. |
| **Quick responses / file I/O** | Claude (native) | — | 100% | Trivial, stays in orchestrator. |
| **Documentation (large repo)** | Gemini 3.1 Pro | $12.00 | 100% | Best for synthesis from massive codebases. |

---

## Architect Review

**Reviewer:** Gemini 3 Pro (Senior Architect persona) — three review rounds

### Round 1 (Cost-first framing)
Verdict: 3-tier with DeepSeek V3.2 is over-engineered. Data sovereignty blocks DeepSeek for client data.

### Round 2 (Performance-first framing)
Verdict: Performance routing is sound. R1 genuinely beats Opus for code review. Sonnet wins code gen via native integration.

### Round 3 (Code decomposition + GPT-5.3 Codex evaluation)
Verdict: **Reject GPT-5.3 Codex as general code provider** — 56.8% SWE-bench Pro is a disqualifying quality gap despite 77.3% Terminal-Bench. Accept decomposed pipeline with thresholds.

**Accepted:**
- Sonnet as default code gen — native integration, zero context tax, 79.6% SWE-bench
- DeepSeek R1 as the ONLY external hop for code — chain-of-thought logic validation justifies the context re-upload
- Task-size thresholds for decomposition (<100: monolithic, 100-200: +R1 review, >200: full decomposition)
- Gemini Flash for analysis, 3.1 Pro for research synthesis — each genuinely best at their task
- Context Tax analysis — switching models mid-task is often net negative on cost

**Rejected:**
- GPT-5.3 Codex as implementation model — $14/M vs $15/M Sonnet isn't worth 23% lower SWE-bench Pro
- 4-provider stack — cognitive load of 4 API keys + MCP servers outweighs marginal gains
- Gemini Flash for code gen — 78% vs 79.6% SWE-bench matters for code quality; save Flash for analysis
- Gemini 3.1 Pro as middle tier for code — awkward position between Sonnet (native) and Flash (cheap)

**Modified:**
- Drop Codex entirely unless building terminal-execution agents specifically
- Keep Gemini to 2 models: Flash (speed/cost) and 3.1 Pro (quality)
- R1 review trigger at 100+ lines (not 200+) — the logic validation value justifies the small context tax

*This plan was reviewed with Gemini 3 Pro across three rounds with progressively refined optimization framings.*
