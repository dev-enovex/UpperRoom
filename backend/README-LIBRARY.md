# Library API and seed import

- `GET /api/library/books` lists published catalogue entries.
- `GET /api/library/books/:id/download` downloads a stored PDF or redirects to an existing external reading URL.
- `POST /api/library/books` requires an administrator Bearer token and accepts multipart form data. PDF field name: `bookFile`; maximum size: 60 MB.
- `DELETE /api/library/books/:id` requires an administrator Bearer token and removes the catalogue record and its stored PDF.

## Install and import

1. Run `npm install` to install Multer and the backend dependencies.
2. Extract all seven `UpperRoom-Books-*.zip` archives into `backend/uploads/books/` (the folder containing this README's parent `backend` folder).
3. Configure `.env` with `MONGODB_URI` and `JWT_SECRET`.
4. Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` of at least 12 characters, then run `npm run create:admin` to create or promote the administrator account.
5. Run `npm run seed:library` to import the 60 PDFs into MongoDB.

The seed script expects the PDF filenames listed in `src/data/library-seed.json` to exist in `BOOK_UPLOAD_DIR` (by default `backend/uploads/books`). The seed operation is idempotent. Set `BOOK_UPLOAD_DIR` to a persistent folder when deploying.
