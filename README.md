## Inventory Movement Dashboard

### Run Backend
1. Open a terminal in `backend`
2. Run:
   ```bash
   mvn spring-boot:run
   ```
3. The backend will start on `http://localhost:8080`

### Run Frontend
1. Open a terminal in `frontend`
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the React app:
   ```bash
   npm start
   ```
4. The frontend will run on `http://localhost:3000`

### Features
- `GET /api/movements` supports optional query parameters:
  - `from=YYYY-MM-DD`
  - `to=YYYY-MM-DD`
  - `type=IN|OUT`
  - `warehouse=...`
- `POST /api/verify-file` accepts a `file` upload and a `sha` value.
- SHA-256 is recomputed on the backend, and the file is saved only if the digest matches.
- React UI provides filter controls, paginated table, pie chart, time-series chart, and upload validation.

### Notes
- The backend stores movements in `backend/data/movements.json`.
- A sample dataset is shipped with the project.
- After a successful upload, the frontend refreshes chart and table data automatically.

