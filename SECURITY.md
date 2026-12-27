# Security

Only the latest version, the one at [trazocode.com](https://trazocode.com), gets fixes.

What matters most: a picture that makes the reader return the wrong text, hang or run code; a way to open a code with a password without knowing it; and anything that sends pictures or codes out of the device.

Please do not publish the details in an issue. If the **Security** tab of this repository shows **Report a vulnerability**, use it. If not, open an issue that says only that you found a security problem, and a maintainer will arrange a private channel.

Passwords use PBKDF2-SHA-256 with 600,000 rounds and AES-256-GCM, as described in section 3.1 of the [specification](docs/SPECIFICATION.md). A code without a password is not secret: anyone with a reader can read it.
