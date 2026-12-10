# Dearly — Letters That Last

Dearly is a static HTML/CSS/JavaScript website hosted on Netlify. Netlify Functions provide the API and Neon Postgres stores encrypted letter records. There is no visitor sign-in, account requirement, or photo attachment feature.

## What stays private

- Letter content is encrypted in the browser with AES-256-GCM. Password-based keys use PBKDF2-SHA-256 with 210,000 iterations.
- Passwords, decryption keys, and plaintext letter content are never sent to the database or functions.
- Neon stores only encrypted letter fields, revocation state, and a SHA-256 hash of the creator token.
- Creator tokens are generated from 32 cryptographically random bytes. The share ID is independent from the management token.
- Revocation checks happen in the server function before encrypted content can be retrieved.

Dearly cannot protect a letter after someone has obtained its decryption key/password, creator link, or decrypted content. Revocation prevents future retrieval; it cannot erase content already downloaded.

## Configure Neon

1. Create a Neon project and run `database/schema.sql` in its SQL Editor.
2. Add the pooled connection string to Netlify as `DATABASE_URL`.
3. Keep the connection string private and out of browser JavaScript.

## Configure Netlify

Set the publish directory to `.` and the functions directory to `netlify/functions`. Use Node.js 22 or newer.

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon connection string |

Run `npm install`, `npm run check`, and `npm test` before deployment.

## Upload to GitHub

```sh
git init
git add .
git commit -m "Initial Dearly website"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

The repository includes a GitHub Actions workflow at `.github/workflows/deploy-pages.yml`.
It runs syntax checks and tests, then publishes the static website to GitHub Pages.

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **GitHub Actions**.
4. Run the **Deploy Dearly to GitHub Pages** workflow if it does not start automatically.

GitHub Pages hosts the HTML, CSS, and JavaScript. Because Netlify Functions provide the letter API and Neon provides storage, deploy the repository to Netlify as well for the full working application. The Netlify deployment uses `netlify.toml` and `DATABASE_URL`.

## API flow

- `POST /api/letters-create`: validates encrypted letter metadata and stores a published letter.
- `POST /api/letters-complete`: confirms that a letter has been published.
- `POST /api/letters-read`: returns ciphertext only if the share ID is valid, published, and not revoked.
- `POST /api/letters-manage`: validates the creator token for status checks and revocation.

## Tests and limitations

- `npm test` checks server-side request validation.
- `npm run check` checks JavaScript syntax for the frontend and functions.
- Live Neon operation requires the schema and credentials above.
- The creator dashboard supports revocation. Editing published letter content is not implemented.
