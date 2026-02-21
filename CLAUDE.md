# CLAUDE.md — gcc-news-to-slack

This file provides guidance for AI assistants (Claude, etc.) working on this
repository. It documents the project purpose, conventions, and development
workflows.

---

## Project Overview

**gcc-news-to-slack** is an automation tool that fetches news or announcements
from a GCC-related source and posts them to a Slack channel. The exact source
(e.g. GCC mailing lists, release pages, RSS feeds) and the target Slack
workspace are configured via environment variables.

This project has no source code yet. The information below describes the
intended architecture and conventions to follow when building it out.

---

## Repository State

- This is a brand-new, empty repository.
- No source code, tests, or configuration files exist yet.
- When adding files, follow the conventions described in this document.

---

## Intended Architecture

A typical implementation for a news-to-Slack bot looks like:

```
gcc-news-to-slack/
├── src/
│   ├── fetcher.js       # Fetches news from the upstream source (RSS/HTTP/etc.)
│   ├── parser.js        # Parses raw news data into structured objects
│   ├── formatter.js     # Formats structured news into Slack message payloads
│   └── sender.js        # Sends formatted messages to Slack via webhook or API
├── index.js             # Entry point; orchestrates fetch → parse → format → send
├── .env.example         # Example environment variable definitions (no secrets)
├── package.json
├── package-lock.json
└── CLAUDE.md            # This file
```

Adjust this structure as needed based on the actual chosen language (Node.js,
Python, etc.) and framework.

---

## Environment Variables

Never commit secrets. Use a `.env` file locally and configure them in CI/CD.
Always keep a `.env.example` with placeholder values.

| Variable | Description |
|---|---|
| `SLACK_WEBHOOK_URL` | Slack Incoming Webhook URL for posting messages |
| `SLACK_CHANNEL` | Optional: override the default channel for the webhook |
| `GCC_NEWS_URL` | URL or feed endpoint to poll for news |
| `POLL_INTERVAL_MS` | How frequently to check for new items (milliseconds) |

---

## Development Workflow

### Prerequisites

- Node.js >= 18 (if using JavaScript/TypeScript) **or** Python >= 3.10 (if Python)
- A Slack workspace with an Incoming Webhook configured
- Access to the upstream news source (URL, feed, API key if required)

### Setup

```bash
# Clone and install dependencies
git clone <repo-url>
cd gcc-news-to-slack
npm install          # or: pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with real values
```

### Running Locally

```bash
node index.js        # or: python main.py
```

### Running Tests

```bash
npm test             # or: pytest
```

### Linting

```bash
npm run lint         # or: flake8 / ruff
```

### Building (if applicable)

```bash
npm run build
```

---

## Code Conventions

### General

- Keep functions small and focused on a single responsibility.
- Separate concerns: fetching, parsing, formatting, and sending should be in
  distinct modules.
- Do not hardcode URLs, tokens, or channel names in source files. Use
  environment variables.
- Validate environment variables at startup and fail fast with a clear error
  message if required ones are missing.

### Error Handling

- Log errors with enough context to diagnose without exposing secrets.
- Retry transient network failures with exponential back-off.
- Do not swallow errors silently.

### Slack Messaging

- Use Slack's Block Kit for rich formatting when appropriate.
- Keep messages concise; link to full articles rather than quoting entire content.
- Avoid posting duplicate items — track seen item IDs (in memory, file, or DB).

### Git

- Write clear, imperative commit messages (e.g. "Add RSS fetcher module").
- Keep commits focused; one logical change per commit.
- Use feature branches; do not commit directly to `main`/`master`.
- The Claude-assigned branch for this session is:
  `claude/claude-md-mlw6pjdnl4j0cxjt-8B0hU`

---

## Adding New Features

1. Create a feature branch from `main`.
2. Implement the feature following the conventions above.
3. Add or update tests.
4. Run lint and tests locally before pushing.
5. Open a pull request with a clear description.

---

## Security Notes

- Never log or print Slack webhook URLs or API tokens.
- Never commit `.env` files (ensure `.gitignore` excludes them).
- Sanitize any user-controlled input before including it in Slack payloads.

---

## Continuous Integration

When CI is set up, it should run on every pull request:

1. `npm install` (or equivalent)
2. `npm run lint`
3. `npm test`

A passing CI build is required before merging.

---

## Contact / Ownership

Repository: `takekishinkawa-ux/gcc-news-to-slack`
