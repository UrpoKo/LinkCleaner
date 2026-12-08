# UrpoKo's LinkCleaner

Shows the real address behind a link. It removes **Proofpoint URL Defense** (v1, v2, v3) and
**Microsoft Safe Links** wrapping, and marketing and tracking parameters such as `utm_source` and `fbclid`.
There are two versions:

- **Outlook add-in.** Adds a **Clean links** button when you read an email. It opens a side panel that
  lists the links in the email.
- **Browser extension.** Paste a link and get it cleaned. See [Browser extension](#browser-extension-no-admin-needed).

## Outlook add-in

Each row in the side panel shows the link text, the real address and a label saying what was
removed. Each row also has **Open** and **Copy** buttons. Hover over an address to see the original wrapped link.

- **Read-only.** The add-in reads the message body with `body.getAsync` and never changes it.
- **Local only.** Decoding runs in the panel's own JavaScript. Links are never sent to
  any service. The only network requests are for the add-in's own files and Microsoft's `office.js`.
- Finds `<a href>` links and also web addresses that appear as plain text in the email.
- **Remove tracking** (on by default) also removes marketing and tracking parameters. See
  [Tracking parameters](#tracking-parameters).
- Links that need no cleaning are hidden. Untick **Only changed links** to see them. A wrapped link that cannot be decoded is
  marked *still wrapped* and shows the reason.
- Works in new Outlook for Windows, classic Outlook for Windows, Outlook on the web and
  Outlook for Mac. The ribbon button needs Mailbox requirement set 1.5.

> Opening a link from the panel skips Proofpoint's click-time check. Use it only for links you trust.

## Browser extension (no admin needed)

If your organisation blocks personal Outlook add-ins, use the browser extension in
`browser-extension/` instead.

1. Copy a link, then click the UrpoKo's LinkCleaner icon in the toolbar.
2. If the clipboard holds a link, the popup fills it in and cleans it right away. Otherwise, paste
   into the **Paste a link** box with Ctrl+V, or select **Paste from clipboard**. A whole block of text with
   several links also works.
3. Select **Copy clean link**, or **Open**.

Like the Outlook add-in, it removes tracking parameters unless you untick the box. It uses the same code
and sends nothing anywhere. Its only permission is **clipboardRead**, which Edge describes as
"Read data you copy and paste". The popup uses it only to read the clipboard when the popup opens
or when you select **Paste from clipboard**, and the text stays in the popup.

Install it in **Microsoft Edge** (Chrome works the same way at `chrome://extensions`):

1. Go to `edge://extensions`.
2. Turn on **Developer mode** (bottom left).
3. Select **Load unpacked** and choose the `browser-extension` folder.
4. Click the puzzle-piece **Extensions** button in the toolbar and select the eye icon next to
   **UrpoKo's LinkCleaner** to pin it.

The extension is loaded straight from the folder, so keep the folder where it is.
After changing the decoder, run `npm run sync-extension`, then select **Reload** on the
extension's card. `npm test` fails if the extension's copy of the decoder is out of date.

If Developer mode or Load unpacked is greyed out, company policy blocks unpacked extensions.
IT can deploy it instead, either through the Edge Add-ons store or as a forced install via Intune or Group Policy.

### Publishing to Microsoft Edge Add-ons

1. Raise `version` in `browser-extension/manifest.json`. Every upload needs a higher version.
2. Run `npm test`, then `npm run package-extension`. This creates
   `dist/linkcleaner-extension-<version>.zip` with `manifest.json` at the top level. It refuses to
   build if the extension's decoder copy is out of date.
3. If the popup's look changed, re-render the store images with `.scriptsender-store-images.ps1`.
   It needs Microsoft Edge and writes `store/logo-300.png`, `store/screenshot-1280x800.png` and
   `store/promo-440x280.png`.
4. In Partner Center (https://partner.microsoft.com/dashboard/microsoftedge), with a personal
   Microsoft account registered for the Edge program, create the extension, upload the zip and fill in the pages.
   Every text and setting, including the privacy answers and notes for the reviewers, is ready
   to copy from [store/listing.md](store/listing.md). The privacy policy is [PRIVACY.md](PRIVACY.md).
5. Submit. Microsoft says certification takes up to seven business days.

## Files

| File | Purpose |
|---|---|
| `manifest.xml` | Add-in-only XML manifest. It points to `https://localhost:3000` for testing. |
| `src/decode.js` | URL decoder (Proofpoint v1/v2/v3 and Safe Links). It has no dependencies and also runs in Node. |
| `src/tracking.js` | Removes marketing and tracking parameters |
| `src/links.js` | Finds the links (anchors and plain-text URLs) in the message HTML. |
| `src/taskpane.html`, `.js`, `.css` | The side panel |
| `assets/` | Icons |
| `browser-extension/` | Edge/Chrome extension: paste a link and get it cleaned. Holds copies of `decode.js`, `links.js` and `tracking.js`. |
| `scripts/package-extension.js` | Builds the store zip of the extension (`npm run package-extension`) |
| `scripts/render-store-images.ps1` | Renders the store logo, screenshot and promo tile with headless Edge |
| `store/` | Edge Add-ons listing texts (`listing.md`), images, and their source pages (`store/src/`) |
| `PRIVACY.md` | Privacy policy (linked from the store listing) |
| `test/decode.test.js` | Unit tests for the decoder and the plain-text URL finder |
| `test/tracking.test.js` | Unit tests for tracking-parameter removal |
| `test/security.test.js` | Security regression tests |
| `test/preview.html` | Offline preview of the panel with a fake Outlook and a sample email |
| `serve.js` | Local HTTPS server for sideloading |
| `Set-BaseUrl.ps1` | Creates `manifest.prod.xml` for a production address |

## How the decoding works

Proofpoint's rules come from Proofpoint's reference decoder, `urldecoder.py` v3.0.1, published on
help.proofpoint.com:

- **v1** `urldefense.proofpoint.com/v1/url?u=<url>&k=…`. The `u` value is percent-decoded and then HTML-unescaped.
- **v2** `urldefense.proofpoint.com/v2/url?u=<url>&d=…` (or `&c=`). In the `u` value, `-` becomes `%` and `_` becomes `/`. The result is then percent-decoded and HTML-unescaped.
- **v3** `urldefense.com/v3/__<url>__;<bytes>!!…$`. The `<url>` part is percent-decoded. Then
  each `*` is replaced by the next character of `<bytes>`, which is base64url-encoded UTF-8.
  Each `**X` is replaced by the next *N* characters, where `X` is one of `A–Z a–z 0–9 - _`
  meaning *N* = 2…65. `https:/host` with a single slash is restored to `https://host`.
- **Safe Links** `*.safelinks.protection.outlook.com/?url=<url>&data=…`. The decoder returns the `url`
  query parameter. Microsoft's Safe Links documentation does not describe the address
  layout. This follows the format seen in real Safe Links URLs.

Wrappers can be nested, for example Safe Links around Proofpoint. The decoder unwraps up to 5 layers.

## Tracking parameters

After unwrapping, `src/tracking.js` removes known marketing and click-tracking parameters.
The rest of the address is kept exactly as it was, including the order and encoding of the other
parameters and the `#fragment`. Hover over the *tracking removed* label to see what was taken out.

- **Removed on every site:**
  - Campaign tags: `utm_*`, `mtm_*`, `pk_*`, `hsa_*`.
  - Ad click IDs: `gclid`, `fbclid`, `msclkid`, `ttclid`, `twclid`, `li_fat_id`, `igshid` and others.
  - Email-platform tokens: Mailchimp `mc_cid`/`mc_eid`, HubSpot `_hsenc`/`_hsmi`, Marketo `mkt_tok`,
    Eloqua `elq*`, Klaviyo `_kx`.
  - Google Analytics linkers `_ga`/`_gl`, and LinkedIn `trk`.
- **Removed only on the matching site:** share parameters whose short names mean something
  else elsewhere. Examples are Instagram `igsh`/`gwpx`, YouTube and Spotify `si`, X `s`/`t`,
  TikTok `_t`/`_r`, Facebook `mibextid` and Amazon `ref`/`tag`.

To add a parameter, edit the `NAMES`, `PREFIXES` or `SITE_RULES` list in `src/tracking.js` and add a
test. Then run `npm run sync-extension` and `npm test`.

Redirect trackers that hide the address on the sender's server can't be decoded offline.
Examples are Mailchimp `list-manage.com/track/click` and HubSpot `hs-*.com` links. They are left as they are.

## Security

- **No HTML injection.** Email and pasted content is parsed with `DOMParser`, which
  runs no scripts and loads nothing. It is shown only through `textContent`. There is no `innerHTML`, `eval`
  or similar anywhere, and a test checks this.
- **Only web links open.** A wrapped link can decode to anything, for example `javascript:` or `data:`.
  Only `http:` and `https:` addresses become clickable or can be opened. Anything else is shown as plain
  text marked *not a web address*.
- **No network use.** Decoding, tracking removal and the clipboard all stay on your computer. Outlook
  loads Microsoft's `office.js`. The add-in has `ReadItem` permission only, and the extension has
  `clipboardRead` only.
- **Hostile input.** Corrupt wrappers and very long text are handled without errors or freezes.
  `test/security.test.js` covers this.
- **Local test server (`serve.js`).**
  - It listens on this computer only (`127.0.0.1` and `::1`) and accepts only GET and HEAD.
  - It serves only `.html`, `.js`, `.css` and `.png` files from `src/`, `assets/` and `test/`.
    It never serves `.git`, `package.json` or files outside those folders.
- **Remaining risk:** **Open** skips Proofpoint's click-time check by design. Cleaning a link
  doesn't make it safe, so check the address before you open it.

## Run the tests

Requires Node.js 18 or later. There are no packages to install.

```powershell
npm test
```

To see the panel without Outlook, open `test/preview.html` from any local web server.
For example, while `node serve.js` is running, go to https://localhost:3000/test/preview.html.

## Sideload for yourself (local testing)

1. Trust a development certificate (once). This installs a local certificate authority in your Windows certificate store, so Windows asks you to confirm:
   ```powershell
   npx office-addin-dev-certs install
   ```
2. Start the server and leave it running:
   ```powershell
   node serve.js
   ```
   Check that https://localhost:3000/src/taskpane.html opens without a certificate warning.
3. Add the add-in to your mailbox in **Outlook on the web** (https://outlook.office.com):
   1. Open any email, then select **Apps** (or **…** → **Get Add-ins**). You can also go straight to https://aka.ms/olksideload.
   2. In the Add-ins dialog choose **My add-ins**.
   3. Under **Custom Addins**, select **Add a custom add-in** → **Add from File…**.
   4. Choose `manifest.xml` from this folder and confirm **Install**.
4. The add-in now also appears in new Outlook and classic Outlook for the same mailbox.
   Restart classic Outlook if the button does not show.
5. Open an email and select **Clean links**. In classic Outlook it is on the **Home** tab, in
   the **Proofpoint** group. In new Outlook and on the web it is under **Apps**, or on the
   **…** menu of the message.

The add-in works only while `node serve.js` is running, so this setup is for testing.
To remove it, go to the same **My add-ins** page, open the add-in's **…** menu and choose **Remove**.

You can check the manifest with `npm run validate`. This sends `manifest.xml` itself, not any
email content, to Microsoft's validation service.

## Deploy for the whole organisation

Centralized deployment needs the files on a real HTTPS host that every user's Outlook can reach.
`localhost` works only on your own computer.

1. **Host the static files.** Copy the `src` and `assets` folders, keeping their names, to any HTTPS
   web server with a trusted certificate. Examples are Azure Static Web Apps, an Azure Storage
   static website behind HTTPS, or an internal IIS site that every Outlook client can reach.
   The files are static: no server code, database or API.
   Ask IT to approve the host, because the panel runs inside users' mailboxes.
2. **Create the production manifest:**
   ```powershell
   .\Set-BaseUrl.ps1 -BaseUrl "https://your-host.example.com"
   ```
   This writes `manifest.prod.xml` with every `https://localhost:3000` replaced.
   Leave the `<Id>` unchanged, and raise `<Version>` each time you change the add-in.
3. **Deploy it.** A Microsoft 365 admin with the Global Administrator or Exchange Administrator role does this. In the
   **Microsoft 365 admin center**, go to **Settings → Integrated apps → Upload custom apps**.
   Choose *Office Add-in*, upload `manifest.prod.xml`, then assign it to users or groups
   (or the whole organisation). It can take up to 24–72 hours to appear for everyone.
4. **Updates.** Changes to the hosted files reach users immediately. A change to the manifest (new
   version, button text, permissions) means uploading the new manifest in **Integrated apps** again.

Users who sideloaded the test version should remove it first, because both use the same `<Id>`.

## License

Apache License 2.0. See [LICENSE](LICENSE).

If you fork this project or reuse its code, keep the [NOTICE](NOTICE) file, which credits
UrpoKo's LinkCleaner and links back here. Apache 2.0 also requires you to mark the files you changed.
