# RUN.md

To run the exposure service:

1. Build the container:
   `docker build -t exposure-service .`

2. Run the container:
   `docker run -p 3000:3000 exposure-service`

3. Endpoints:
   - `GET /health` -> 200 OK
   - `POST /_test/reset` -> 204 No Content
   - `POST /tokens` -> 201 Created (returns token)
   - `POST /releases` -> 201 Created (returns id)
   - `POST /advisories` -> 201 Created (returns id)
   - `POST /advisories/{advisory_id}/exploited` -> 204 No Content
   - `POST /deployments/{deployment_id}/scans` -> 204 No Content
   - `GET /deployments/{deployment_id}` -> 200 OK (with `as_of` filter)
   - `POST /deployments/{deployment_id}/changes` -> 204 No Content
   - `GET /exposures` -> 200 OK (with `as_of` filter)
   - `POST /plans` -> 201 Created (returns id)
   - `GET /summary` -> 200 OK (with `as_of` filter)
   - `POST /yanks` -> 204 No Content
   - `POST /freezes` -> 204 No Content
