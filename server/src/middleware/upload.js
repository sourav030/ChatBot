import { uploadPdf } from "../config/multer.js";

/**
 * Middleware that parses a single uploaded PDF (`pdf` form field)
 * and converts Multer or missing-file errors into clean JSON 400 responses.
 */
export function uploadPdfMiddleware(req, res, next) {
  uploadPdf.single("pdf")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || "File upload error" });
    }
    if (!req.file) {
      return res
        .status(400)
        .json({ error: "PDF file is required (field name: 'pdf')" });
    }
    return next();
  });
}
