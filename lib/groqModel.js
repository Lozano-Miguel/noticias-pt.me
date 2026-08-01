// Single source of truth for the Groq model used by both AI features (the
// daily summary and the chat). Groq retires models on a rolling basis — the
// Llama family got its end-of-life notice on 2026-07-31 — and a retired ID
// only ever fails at runtime. Keeping the ID here makes the next migration a
// one-line change instead of a hunt through the routes.
export const GROQ_MODEL = "openai/gpt-oss-120b";

// gpt-oss models are reasoning models: they spend part of the completion
// budget on reasoning tokens before emitting any content, and both callers
// treat empty content as a hard error. "low" keeps reasoning to ~100 tokens
// (vs ~280 unconstrained) while still returning a better summary.
export const GROQ_REASONING_EFFORT = "low";
