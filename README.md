# @ldtaohid/ntlm-wrapper

A robust Node.js TypeScript NTLM Fetch wrapper around `NtlmFetcher.exe` that replicates standard Fetch API behaviors.

## Features

- **Windows Single Sign-On (SSO)**: Authenticate with the current active Windows user credentials automatically.
- **Explicit NTLM Credentials**: Supply an explicit username, password, and domain for NTLM-protected endpoints.
- **SSL Validation Control**: Bypass invalid or self-signed SSL/TLS certificate errors using the `insecure` flag.
- **Fetch API Mimicry**: Returns standard response properties (`status`, `ok`) and functions (`text()`, `json()`, `buffer()`).

## Installation

Install directly from your GitHub repository:

```bash
npm install ldtaohid/ntlm-wrapper
```

## Usage

Here is a quick example of how to use this library in a TypeScript project:

```typescript
import { fetch } from '@ldtaohid/ntlm-wrapper';

async function run() {
    try {
        const response = await fetch('https://your-internal-server.local/api/massive-data', {
            method: 'POST',
            insecure: true,              // Bypass self-signed SSL certificate issues
            useSystemCredentials: true,  // Automatically log in as the current Windows user (SSO)
            
            // Or explicitly provide credentials:
            // username: 'john.doe',
            // password: 'SuperSecretPassword!',
            // domain: 'CORP',

            headers: {
                'Content-Type': 'application/json',
                'X-Custom-Auth-Token': 'abc-123',
                'User-Agent': 'Node-NTLM-Bridge'
            },
            body: {
                query: "SELECT * FROM huge_table",
                limit: 100000 
            }
        });

        console.log(`Status: ${response.status}`);
        console.log(`Is OK?: ${response.ok}`);

        if (response.ok) {
            const data = await response.json();
            console.log("Successfully fetched data payload:", data);
        } else {
            console.error("Server returned error status:", response.status);
            console.error(await response.text());
        }
    } catch (err: any) {
        console.error("Network / Execution error:", err.message);
    }
}

run();
```

## API Reference

### `fetch(url, options)`

- **`url`** (`string`): The target URL endpoint.
- **`options`** (`NtlmOptions`): Custom request options:
  - `method` (`string`): HTTP method (defaults to `GET`).
  - `headers` (`Record<string, string>`): Key-value pair headers.
  - `body` (`any`): JSON payload object or raw string body.
  - `insecure` (`boolean`): Set to `true` to disable SSL/TLS certificate checking.
  - `useSystemCredentials` (`boolean`): Set to `true` to authenticate via Single Sign-On (current Windows credentials).
  - `username` (`string`): Explicit NTLM username.
  - `password` (`string`): Explicit NTLM password.
  - `domain` (`string`): Explicit NTLM domain.
  - `exePath` (`string`): Custom file path to override location of `NtlmFetcher.exe`.

### `NtlmResponse`

An instance returned by `fetch()` containing:
- **`status`** (`number`): HTTP status code.
- **`ok`** (`boolean`): `true` if `status` is between `200` and `299`.
- **`text()`** (`Promise<string>`): Resolves as a UTF-8 string representation of response body.
- **`json<T>()`** (`Promise<T>`): Parsed JSON body.
- **`buffer()`** (`Promise<Buffer>`): Raw response binary buffer.
