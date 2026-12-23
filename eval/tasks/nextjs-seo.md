Use this Next.js App Router project's conventions to add SEO and crawlability basics without changing its visual behavior:
- export a typed Metadata object (title, description, metadataBase with a safe fallback, basic Open Graph fields);
- add app/robots.ts and app/sitemap.ts using Next.js MetadataRoute types;
- keep the page as a Server Component and ensure metadata/robots/sitemap build successfully.
Run the project's build and typecheck commands and report the results. Do not add dependencies unless required.
