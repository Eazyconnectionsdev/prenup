// The API base URL, shared by the API client and the error reporter.
// Either absolute (http://localhost:5000/api) or the same-origin /backend
// rewrite from next.config.ts.
export const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000/api").trim();
