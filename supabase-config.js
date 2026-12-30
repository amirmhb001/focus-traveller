/* Supabase settings. Paste the PUBLISHABLE key (sb_publishable_...) below, BEFORE uploading.
   Never put a secret or service_role key in this file. */
window.FT_SUPABASE = {
  url: 'https://fgxpxalfekyynboahktd.supabase.co',
  publishableKey: 'sb_publishable_2i8g2W8fD42j_qMiR_PTjg_vFSZHcm7',
  // Email confirmation and recovery links return here. Also allow-list it in Supabase > Authentication > URL Configuration.
  redirectUrl: ['localhost', '127.0.0.1'].indexOf(window.location.hostname) >= 0 ? window.location.origin + window.location.pathname : 'https://batamarkoz.ir/',
  phoneAuth: false   // set true only after an SMS provider is configured and tested (see AUTH_SETUP.md)
};
