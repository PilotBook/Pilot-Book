# Custom domain — mypilotbook.org

The domain has been purchased at Namecheap. The repository's staging branch contains a `CNAME` file with `mypilotbook.org`. This is preparation only: GitHub Pages settings and public DNS have not been changed.

## DNS records to configure at Namecheap when production activation is approved

In **Domain List → mypilotbook.org → Advanced DNS**, add:

| Type | Host | Value | TTL |
|---|---|---|---|
| A | @ | 185.199.108.153 | Automatic |
| A | @ | 185.199.109.153 | Automatic |
| A | @ | 185.199.110.153 | Automatic |
| A | @ | 185.199.111.153 | Automatic |
| CNAME | www | pilotbook.github.io | Automatic |

Remove conflicting parking/URL redirect records for `@` or `www` only when replacing them with the records above. Do not remove MX, TXT or email-related records.

## GitHub Pages activation (production change — approval required)

1. Open repository **PilotBook/Pilot-Book → Settings → Pages**.
2. Under **Build and deployment**, confirm the intended production branch and root folder.
3. Enter `mypilotbook.org` in **Custom domain** and save.
4. Wait for DNS verification, then enable **Enforce HTTPS** when available.
5. Confirm both `https://mypilotbook.org` and `https://www.mypilotbook.org` behave as expected.

Do not merge the staging CNAME into the production branch, change GitHub Pages settings, or edit Namecheap DNS until the owner explicitly approves production activation.

## Current status

- [x] Domain acquired.
- [x] CNAME prepared on `staging/domain-setup`.
- [ ] Staging application validated.
- [ ] Production Pages custom domain configured.
- [ ] Namecheap DNS updated.
- [ ] HTTPS verified.
