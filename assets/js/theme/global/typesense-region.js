// Which sales region the visitor is in (US, EU, ASIA, ROW), for limiting what search shows.
//
// Source: BigCommerce itself. base.html writes {{settings.country_code}} ("The country code
// corresponding to the IP", Stencil settings object) onto <html data-country-code>. It is worked
// out on BigCommerce's server and arrives with the page, so there is no cookie, no third-party
// script and no extra request that can be blocked, cleared or fail separately from the page.
// If the country is missing or not a real code we return UNKNOWN, and UNKNOWN only ever sees
// items with no region limit. We never guess towards showing more.
//
// The region lists are copied from the Geotargetly rules (bisco-page-redirects.md, Location
// Rules). Where they differ from Geotargetly, Geotargetly is the source of truth: update here too.
// No jQuery or stencil-utils in here, so it can be tested with plain node.

// "EU" is Geotargetly's Europe list (so it includes the UK, Switzerland, Norway, Russia, Turkey).
const EU = 'AX AL AD AT BY BE BA BG HR CZ DK EE FO FI FR DE GI GR GG VA HU IS IE IM IT JE LV LI LT LU MK MT MD MC ME NL NO PL PT RO RU SM RS SK SI ES SJ SE CH TR UA GB'.split(' ');
const ASIA = 'AF AM AZ BH BD BT IO BN KH CN CX CC CY GE HK IN ID IR IQ IL JP JO KZ KP KR KW KG LA LB MO MY MV MN MM NP OM PK PS PH QA SA SG LK SY TW TJ TH TL TM AE UZ VN YE'.split(' ');
const US = ['US'];

export function regionForCountry(country) {
    const code = String(country || '').trim().toUpperCase();
    // XX = Cloudflare could not tell, T1 = Tor. Anything that is not a real country code is unknown.
    if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') return 'UNKNOWN';
    if (US.includes(code)) return 'US';
    if (EU.includes(code)) return 'EU';
    if (ASIA.includes(code)) return 'ASIA';
    return 'ROW';
}

const REGIONS = ['US', 'EU', 'ASIA', 'ROW', 'UNKNOWN'];

// Testing: ?ts_region=EU forces a region, but only off the live domain (local stencil start,
// sandbox preview), so it can't be used to pick a region on bisco.com.
function overrideRegion() {
    try {
        if (/(^|\.)bisco\.com$/.test(window.location.hostname)) return null;
        const wanted = new URLSearchParams(window.location.search).get('ts_region');
        return wanted && REGIONS.includes(wanted.toUpperCase()) ? wanted.toUpperCase() : null;
    } catch (err) {
        return null;
    }
}

// Resolves to 'US' | 'EU' | 'ASIA' | 'ROW' | 'UNKNOWN'. Never rejects.
// Still returns a promise so callers don't care where the country comes from.
export function getRegion() {
    try {
        const forced = overrideRegion();
        if (forced) return Promise.resolve(forced);
        return Promise.resolve(regionForCountry(document.documentElement.getAttribute('data-country-code')));
    } catch (err) {
        return Promise.resolve('UNKNOWN');
    }
}
