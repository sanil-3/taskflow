import fs from "node:fs";
import path from "node:path";

const file = process.env.DATA_FILE || path.join(process.cwd(), "data", "db.json");
const isTest = process.env.NODE_ENV === "test";
let db = { users: [], tasks: [], nextId: 1 };

if (!isTest && fs.existsSync(file)) db = JSON.parse(fs.readFileSync(file, "utf8"));

export const store = {
  get db() {
    return db;
  },
  nextId() {
    return db.nextId++;
  },
  save() {
    if (isTest) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2));
  },
};