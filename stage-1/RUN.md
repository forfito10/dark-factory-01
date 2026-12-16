# RUN.md

To run the skeleton service:

1. Build the container:
   `docker build -t exposure-skeleton .`

2. Run the container:
   `docker run -p 8080:8080 exposure-service`

3. Endpoints:
   - `GET /health` -> 200 OK
   - `POST /_test/reset` -> 204 No Content
