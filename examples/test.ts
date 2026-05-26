import { fetch } from '../src/index';

async function run() {
    console.log("Starting NTLM fetch request example...");

    try {
        // We will make a sample request to a public API endpoint.
        // In a real scenario, this would be your internal NTLM-secured URL (e.g. SharePoint, IIS, SSRS)
        const response = await fetch('https://httpbin.org/headers', {
            method: 'GET',
            insecure: true,              // Bypass SSL/TLS certificate validation
            useSystemCredentials: true,  // Single Sign-On using current Windows User credentials
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'Node-NTLM-Bridge'
            }
        });

        console.log(`Status: ${response.status}`);
        console.log(`Is OK?: ${response.ok}`);

        if (response.ok) {
            const data = await response.json();
            console.log("Successfully fetched response headers JSON:", data);
        } else {
            console.error("Server returned an error status:", response.status);
            console.error(await response.text());
        }

    } catch (err: any) {
        console.error("Network / Executable Error:", err.message);
    }
}

run();
