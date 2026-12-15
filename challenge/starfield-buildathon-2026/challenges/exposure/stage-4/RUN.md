# RUN.md

To run the skeleton service:

1. Build the container:
   `docker build -t exposure-skeleton .`

2. Run the container:
   `docker run -p 3000:3000 exposure-skeleton`

3. Endpoints:
   - `GET /health` -> 200 OK
   - `POST /_test/reset` -> 204 No Content
