# Secure VOIP room proxy

VOIP clients call this service instead of sending MediaSFU API credentials from
the application bundle. Copy `.env.example` to the ignored `.env`, set the two
server-only credential variables, install dependencies, and run `npm start`.

The sample deliberately exposes only room create/join. Production deployments
must additionally authenticate application users, authorize room access,
rate-limit both routes, restrict CORS, use HTTPS, and keep secrets in a managed
secret store. Do not log authorization headers or raw upstream responses.

See [the repository quick start](../QUICKSTART.md) for client URLs and checks.
