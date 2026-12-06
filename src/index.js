import { app } from "./app.js";

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`TaskFlow running at http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});