// Removes marketing and click-tracking parameters (utm_source, fbclid, mc_eid, ...) from a URL.
// Only the listed parameters are removed. Everything else in the address stays exactly as it was,
// including the order and encoding of the other parameters and the #fragment.
// Works as a browser <script> (exposes window.LinkTracking) and as a Node module.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LinkTracking = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Any parameter starting with one of these (case-insensitive).
  const PREFIXES = [
    'utm_',        // Google Analytics / generic campaign tags
    'mtm_',        // Matomo campaign tags
    'pk_',         // Piwik / Matomo campaign tags (pk_campaign, pk_kwd, ...)
    'elq',         // Oracle Eloqua (elqTrackId, elqTrack, elqaid, elqat, elqCampaignId)
    'ml_subscriber', // MailerLite
    'oly_',        // Omeda
    'hsa_',        // HubSpot ads
  ];

  // Exact parameter names (case-insensitive).
  const NAMES = new Set([
    // Ad-network click IDs
    'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid',
    'fbclid', 'msclkid', 'yclid', 'twclid', 'ttclid', 'li_fat_id', 'igshid', 'epik',
    'srsltid', 'rdt_cid', 'sccid',
    // Google Analytics cross-domain linker
    '_ga', '_gl',
    // Email marketing platforms
    'mc_cid', 'mc_eid',                                   // Mailchimp
    '_hsenc', '_hsmi', '__hstc', '__hssc', '__hsfp', 'hsctatracking', // HubSpot
    'mkt_tok',                                            // Marketo
    '_kx',                                                // Klaviyo
    'vero_id', 'vero_conv',                               // Vero
    'ss_source', 'ss_campaign_id', 'ss_campaign_name', 'ss_email_id', // SharpSpring
    'sc_cid', 's_cid',                                    // Adobe / Snapchat campaign IDs
    'wickedid', 'rb_clickid', '__s',
    // LinkedIn
    'trk', 'trkcampaign', 'trackingid', 'lipi', 'licu',
  ]);

  // Share/referral parameters that are only tracking on particular sites. Short names like
  // "si" or "s" mean something else elsewhere, so they are removed only on these hosts.
  const SITE_RULES = [
    { hosts: ['instagram.com'], names: ['igsh', 'igshid', 'gwpx', 'img_index'] },
    { hosts: ['youtube.com', 'youtu.be'], names: ['si', 'pp', 'feature'] },
    { hosts: ['spotify.com'], names: ['si', 'context', 'nd'] },
    { hosts: ['tiktok.com'], names: ['_t', '_r', 'is_from_webapp', 'sender_device', 'sender_web_id', 'is_copy_url', 'web_id', 'u_code', 'share_app_id', 'share_link_id', 'tt_from'] },
    { hosts: ['x.com', 'twitter.com'], names: ['s', 't', 'ref_src', 'ref_url'] },
    { hosts: ['facebook.com', 'fb.watch'], names: ['mibextid', 'rdid', 'sfnsn', 'ref', 'refsrc', 'hc_ref', '__tn__', '__cft__[0]'] },
    { hosts: ['linkedin.com'], names: ['refid', 'origin', 'midtoken', 'midsig', 'eid', 'otptoken'] },
    { hosts: ['amazon.com', 'amazon.de', 'amazon.co.uk', 'amazon.se', 'amazon.fi'], names: ['ref', 'ref_', 'pf_rd_p', 'pf_rd_r', 'pd_rd_w', 'pd_rd_wg', 'pd_rd_r', 'content-id', 'crid', 'sprefix', 'linkcode', 'tag'] },
  ];

  function siteNames(host) {
    const h = host.toLowerCase().replace(/\.$/, '');
    const names = new Set();
    for (const rule of SITE_RULES) {
      if (rule.hosts.some(d => h === d || h.endsWith('.' + d))) rule.names.forEach(n => names.add(n));
    }
    return names;
  }

  function isTrackingParam(name, host) {
    const n = name.toLowerCase();
    if (NAMES.has(n)) return true;
    if (PREFIXES.some(p => n.startsWith(p))) return true;
    return host ? siteNames(host).has(n) : false;
  }

  function paramName(piece) {
    const raw = piece.split('=')[0].replace(/\+/g, ' ');
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }

  // Returns { url, removed: [names] }. Non-http(s) addresses are returned unchanged.
  function stripTracking(url) {
    const m = /^(https?:\/\/[^?#]*)(\?[^#]*)?(#.*)?$/i.exec(url);
    if (!m || !m[2]) return { url, removed: [] };
    const host = (/^https?:\/\/(?:[^@/]*@)?([^:/]+)/i.exec(m[1]) || [])[1] || '';
    const removed = [];
    const kept = m[2].slice(1).split('&').filter(piece => {
      if (piece === '') return false;
      const name = paramName(piece);
      if (isTrackingParam(name, host)) { removed.push(name); return false; }
      return true;
    });
    if (!removed.length) return { url, removed };
    return { url: m[1] + (kept.length ? '?' + kept.join('&') : '') + (m[3] || ''), removed };
  }

  return { stripTracking, isTrackingParam };
});
