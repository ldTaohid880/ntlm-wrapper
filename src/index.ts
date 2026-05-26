import { spawn } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Fetch options supported by the NTLM Fetcher wrapper.
 */
export interface NtlmOptions {
    /** HTTP Method (GET, POST, PUT, DELETE, etc.) */
    method?: string;
    /** Custom headers to send with the request */
    headers?: Record<string, string>;
    /** Request body payload. Objects will be automatically serialized to JSON. */
    body?: string | Record<string, any> | any;
    /** Ignore SSL certification errors (e.g. self-signed certificates) */
    insecure?: boolean;
    /** Automatically authenticate using current Windows user's credentials (SSO) */
    useSystemCredentials?: boolean;
    /** Explicit username for NTLM authentication */
    username?: string;
    /** Explicit password for NTLM authentication */
    password?: string;
    /** Domain for NTLM authentication */
    domain?: string;
    /** Override path to NtlmFetcher.exe */
    exePath?: string;
}

/**
 * Custom response class representing the result of the fetch operation,
 * mimicking the standard Fetch API Response.
 */
export class NtlmResponse {
    /** HTTP status code returned by the server */
    public readonly status: number;
    /** Boolean status indicating success (status in the range 200-299) */
    public readonly ok: boolean;
    
    private readonly _bodyChunks: Buffer[];

    constructor(statusCode: number, bodyChunks: Buffer[]) {
        this.status = statusCode;
        this.ok = statusCode >= 200 && statusCode < 300;
        this._bodyChunks = bodyChunks;
    }

    /**
     * Resolve the body content as a UTF-8 string.
     */
    async text(): Promise<string> {
        return Buffer.concat(this._bodyChunks).toString('utf8');
    }

    /**
     * Parse the body content as JSON.
     */
    async json<T = any>(): Promise<T> {
        const text = await this.text();
        return JSON.parse(text) as T;
    }
    
    /**
     * Retrieve the raw buffer of the response body.
     * Useful for downloading files, binary data, or images.
     */
    async buffer(): Promise<Buffer> {
        return Buffer.concat(this._bodyChunks);
    }
}

/**
 * Robust NTLM Fetch implementation calling the underlying NtlmFetcher.exe process.
 * 
 * @param url - Target HTTP/HTTPS URL
 * @param options - Configure NTLM authentication, credentials, headers, method and body
 * @returns A promise resolving to an NtlmResponse
 */
export function fetch(url: string, options: NtlmOptions = {}): Promise<NtlmResponse> {
    return new Promise<NtlmResponse>((resolve, reject) => {
        let exePath = options.exePath;

        if (!exePath) {
            // Find NtlmFetcher.exe in candidate locations:
            // 1. In a 'bin' directory relative to the module root (parent of 'src' or 'dist')
            // 2. In a 'bin' directory relative to the current file directory
            // 3. In a 'bin' directory under current working directory
            // 4. Fallbacks to sibling/parent direct paths for compatibility
            const candidates = [
                path.join(__dirname, '..', 'bin', 'NtlmFetcher.exe'),
                path.join(__dirname, 'bin', 'NtlmFetcher.exe'),
                path.join(process.cwd(), 'bin', 'NtlmFetcher.exe'),
                path.join(__dirname, 'NtlmFetcher.exe'),
                path.join(__dirname, '..', 'NtlmFetcher.exe'),
                path.join(process.cwd(), 'NtlmFetcher.exe')
            ];

            for (const candidate of candidates) {
                if (fs.existsSync(candidate)) {
                    exePath = candidate;
                    break;
                }
            }

            // Fallback to primary candidate if none exist, so spawn will fail clearly
            if (!exePath) {
                exePath = candidates[0];
            }
        }

        // Build the configuration payload for C# stdin
        const config = {
            url: url,
            method: options.method || 'GET',
            headers: options.headers || {},
            body: typeof options.body === 'object' ? JSON.stringify(options.body) : options.body,
            insecure: options.insecure === true,
            useSystemCredentials: options.useSystemCredentials === true,
            username: options.username || '',
            password: options.password || '',
            domain: options.domain || ''
        };

        const child = spawn(exePath, [], {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        let statusCode = 500;
        const bodyChunks: Buffer[] = [];
        let stderrBuffer = '';

        // Capture errors if the process cannot be spawned
        child.on('error', (err) => {
            reject(new Error(`Failed to spawn NtlmFetcher process at "${exePath}": ${err.message}`));
        });

        // 1. Read status code and error messages from stderr
        child.stderr.on('data', (chunk: Buffer) => {
            stderrBuffer += chunk.toString('utf8');
        });

        // 2. Stream the body payload from stdout
        child.stdout.on('data', (chunk: Buffer) => {
            bodyChunks.push(chunk);
        });

        // 3. Handle process completion and parse results
        child.on('close', (code) => {
            let errorMessage = '';

            // Parse status code and error messages from stderr buffer
            const lines = stderrBuffer.split(/\r?\n/);
            for (const line of lines) {
                if (line.startsWith('STATUS:')) {
                    const parsed = parseInt(line.split(':')[1].trim(), 10);
                    if (!isNaN(parsed)) {
                        statusCode = parsed;
                    }
                } else if (line.startsWith('FATAL_ERROR:')) {
                    errorMessage = line.replace('FATAL_ERROR:', '').trim();
                } else if (line.trim()) {
                    if (errorMessage) {
                        errorMessage += '\n' + line;
                    } else {
                        errorMessage = line;
                    }
                }
            }

            if (code !== 0) {
                return reject(
                    new Error(`C# NtlmFetcher Error (Exit Code ${code}): ${errorMessage || 'Unknown error'}`)
                );
            }

            resolve(new NtlmResponse(statusCode, bodyChunks));
        });

        // Write configuration and close standard input
        try {
            child.stdin.write(JSON.stringify(config));
            child.stdin.end();
        } catch (err: any) {
            reject(new Error(`Failed to send configuration to NtlmFetcher process: ${err.message}`));
        }
    });
}
