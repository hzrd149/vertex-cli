# Nostr Profile Lookup CLI

A command-line tool for looking up Nostr profiles using the Vertex API. This tool allows you to search for Nostr profiles by query and check your credit balance.

## Installation

To install dependencies:

```bash
bun install
```

## Usage

### Interactive Mode

Run without any arguments to enter interactive mode:

```bash
bun index.ts
```

In interactive mode, you can run multiple commands after logging in once. Available commands:
- `lookup <query>` - Look up Nostr profiles
- `credits` - Check credit balance
- `help` - Show available commands
- `exit` - Exit interactive mode

### Command Line Mode

Run specific commands directly:

```bash
# Look up profiles
bun index.ts lookup "alice" --nsec nsec1...

# Check credit balance
bun index.ts credits --nsec nsec1...

# Show help
bun index.ts --help
```

### Options

- `--nsec <key>` - Your Nostr private key (nsec format). If not provided, you'll be prompted to enter it.
- `--query <query>` - Search query for profile lookup
- `--sort <method>` - Sort method (global or local)

### Examples

```bash
# Enter interactive mode
bun index.ts

# Single command with nsec
bun index.ts lookup "alice" --nsec nsec1...

# Single command, will prompt for nsec
bun index.ts lookup "alice"

# Check credits
bun index.ts credits --nsec nsec1...
```

## Authentication

This tool requires a Nostr private key (nsec format) for authentication with the Vertex API. You can provide it via the `--nsec` flag or enter it when prompted.

## Features

- **Profile Lookup**: Search for Nostr profiles by query
- **Credit Balance**: Check your Vertex API credit balance
- **Interactive Mode**: Run multiple commands in a session
- **Command Line Mode**: Execute single commands directly
- **Secure Authentication**: Uses Nostr private keys for API authentication

This project was created using `bun init` in bun v1.2.21. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
