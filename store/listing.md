# Edge Add-ons submission: copy-paste texts

Everything needed in Partner Center (https://partner.microsoft.com/dashboard/microsoftedge),
in the order the pages ask for it. Images are in this folder; the package is built with
`npm run package-extension` (→ `dist/linkcleaner-extension-<version>.zip`).

---

## Before you register (from the App Developer Agreement v8.11)

- **Account type: Individual.** The agreement (section 2) requires a Company account only if you publish in
  relation to your business, trade or profession. This is a free personal project.
- **Support email is public.** Microsoft may show the Partner Center support email on the store page
  (section 2). Use the GitHub Issues link or a separate address, not your work or main email.
- **Your own license must be in the listing.** If it isn't, Microsoft's Standard Application License
  Terms apply to users, and they forbid copying the extension (section 4(i), Exhibit G).
  The description below therefore states the Apache 2.0 license, and the zip contains LICENSE and NOTICE.

---

## Package

Upload `dist/linkcleaner-extension-1.3.0.zip`.

Name, short description and version are read from `browser-extension/manifest.json`.

---

## Availability

- **Visibility:** Public. Choose Hidden if you only want people with the link to find it.
- **Markets:** All markets.

---

## Properties

- **Category:** Productivity
- **Privacy policy:** Yes → `https://github.com/UrpoKo/LinkCleaner/blob/main/PRIVACY.md`
- **Website:** `https://github.com/UrpoKo/LinkCleaner`
- **Support contact:** `https://github.com/UrpoKo/LinkCleaner/issues`
- **Mature content:** No

---

## Privacy page

**Single purpose description**

> Shows the real web address behind a link that has been wrapped by an email security service (Proofpoint URL Defense or Microsoft Safe Links), with marketing and tracking parameters removed, so the user can see, copy or open the original link.

**Permission justification: clipboardRead**

> When the user opens the popup, or clicks "Paste from clipboard", the extension reads the clipboard once so that a link the user has just copied is filled in and cleaned automatically. The text is processed only inside the popup, is never stored and is never sent anywhere. The clipboard is not read at any other time, and there is no background script.

**Remote code:** No (Manifest V3; all code is in the package).

**Data usage:** tick nothing. The extension collects no user data. Certify the disclosures.

---

## Store listing (English)

**Description** (≈1,850 characters; contains no example addresses, because Partner Center checks every address-like text in the description; the store requires 250–10,000)

```
Paste a link and see where it really goes.

Email security services wrap every link in an email so they can check it when you click. The result is a long, unreadable address that starts with the security service's own domain instead of the real site, which makes it hard to see where a link leads and messy to share.

UrpoKo's LinkCleaner turns them back into the original address:

• Unwraps Proofpoint URL Defense links (v1, v2 and v3), following Proofpoint's published decoding rules
• Unwraps Microsoft Defender for Office 365 Safe Links
• Handles links that are wrapped more than once
• Removes marketing and tracking parameters: utm_source and other campaign tags, fbclid, gclid, Mailchimp, HubSpot, Marketo and similar email-tracking tokens, and share trackers on Instagram, YouTube, Spotify, TikTok, X, Facebook, LinkedIn and Amazon
• Leaves everything else in the address exactly as it was

How to use it: copy a link and click the toolbar icon. The link is filled in and cleaned at once. You can also paste a whole block of text, and every link in it is cleaned. Then click Copy clean link, or Open.

Private by design: everything runs on your own computer. The extension makes no network requests, stores nothing, has no analytics and no background script. It reads the clipboard only when you open the popup or click Paste.

Links that decode to anything other than a normal web address (for example a script link) are shown as text and never opened.

Note: opening a cleaned link skips the click-time check of your email security service. Only open links you trust.

License: this extension is licensed to you under the Apache License 2.0, not under the Microsoft Standard Application License Terms. Full license: https://github.com/UrpoKo/LinkCleaner/blob/main/LICENSE

Source code: https://github.com/UrpoKo/LinkCleaner

Not affiliated with or endorsed by Proofpoint, Inc. or Microsoft Corporation.
```

**Search terms** (max 7 terms, 21 words in total, 30 characters each)

```
proofpoint
urldefense
safe links
link cleaner
remove tracking
utm remover
unwrap url
```

**Images**

| Field | File |
|---|---|
| Extension logo (300×300) | `store/logo-300.png` |
| Screenshot 1 (1280×800) | `store/screenshot-1280x800.png` |
| Small promotional tile (440×280, optional) | `store/promo-440x280.png` |

---

## Notes for certification

```
No account or sign-in is needed.

Test steps:
1. Copy this test link (a Proofpoint URL Defense v3 link):
   https://urldefense.com/v3/__https://www.example.com/report?id=1&name=Smith*Co&utm_source=newsletter__;Kw!!AbCd!eFgH$
2. Click the extension's toolbar icon. The popup fills the link in from the clipboard and shows:
   https://www.example.com/report?id=1&name=Smith+Co
   with the labels "unwrapped: Proofpoint v3" and "tracking removed".
3. Alternatively, paste the link into the box with Ctrl+V, or click "Paste from clipboard".
4. "Copy clean link" copies the result. "Open" opens it in a new tab.

clipboardRead is used only to read the clipboard once when the popup opens or when the user clicks "Paste from clipboard". The extension makes no network requests and has no background script. All decoding is local JavaScript included in the package (decode.js, links.js, tracking.js). Source code: https://github.com/UrpoKo/LinkCleaner
```
