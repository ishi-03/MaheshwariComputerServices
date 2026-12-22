// Loads backend/.env into process.env whichever folder the server is started from
// (the npm scripts run from the project root, but the file lives in backend/).
// Variables already set by the host or the dev script (Render, a shell, nodemon) are never overridden.
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
