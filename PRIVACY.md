# Privacy policy: UrpoKo's LinkCleaner

*Last updated: 8 December 2026*

This policy covers the UrpoKo's LinkCleaner browser extension for Microsoft Edge and Chrome,
and the UrpoKo's LinkCleaner Outlook add-in.

## Summary

LinkCleaner does not collect, store, sell or share any data. Everything it does happens on your
own device. It sends nothing to the developer or to anyone else.

## What the extension reads

- **Links you paste or type into the popup.** They are decoded in the popup itself and shown back
  to you. They are not saved, and they disappear when the popup closes.
- **Your clipboard, only at two moments:** when you open the popup, and when you select
  **Paste from clipboard**. If the clipboard contains a web link, the popup fills it into its paste box.
  The extension doesn't read the clipboard at any other time, and it doesn't monitor it.
  This is why it asks for the `clipboardRead` permission.
- **Copy clean link** writes the cleaned link to your clipboard, because you asked it to.
- **Open** opens the cleaned link in a new tab, because you asked it to.

The extension has no access to your browsing history, the pages you visit, your tabs' contents,
cookies or any website. It has no background script and doesn't run when the popup is closed.

## What the Outlook add-in reads

When you select **Clean links** on an email, the add-in reads that email's body to find its links.
It needs Outlook's `ReadItem` permission for this. It shows the cleaned links in its side panel and
never changes the email. Nothing is saved or sent anywhere. The add-in's panel loads Microsoft's
`office.js` library, which every Outlook add-in uses.

## Network use, analytics and tracking

None. LinkCleaner makes no network requests of its own. It contains no analytics, advertising,
telemetry or third-party code (apart from Microsoft's `office.js` in the Outlook add-in), and it
uses no cookies.

## Children

LinkCleaner collects no data from anyone, including children.

## Changes

If this policy changes, the new version will be published at this address with a new date.
The full history is in the project's Git repository.

## Contact

Questions: open an issue at https://github.com/UrpoKo/LinkCleaner/issues
