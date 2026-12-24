// =================================================================
// Supabase Public Configuration (SAFE for browser & Vercel hosting)
// Paste your Project URL and anon public key from:
//   Supabase Dashboard -> Project Settings -> API
//
// IMPORTANT:
// - ONLY put the "anon public" key here.
// - NEVER put the "service_role" secret key in frontend code!
// - While these are empty, the site automatically uses local
//   server.mjs (/api/content) or static data.js as fallback.
// =================================================================

window.SUPABASE_CONFIG = {
  url: "https://ctbdclgxdmamyufqymkb.supabase.co",       // Example: "https://abcdefghijklmno.supabase.co"
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN0YmRjbGd4ZG1hbXl1ZnF5bWtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NTc5MzEsImV4cCI6MjExMzMzMzkzMX0.OWPtX9qDvEiazeLmBBeN641Dp9qWnOSC3kYxrwUDf-o",   // Example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  bucket: "portfolio-media",
  table: "portfolio_content",
  rowId: "main",
};
