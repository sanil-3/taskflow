import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import client from "prom-client";
import { store } from "./store.js";

const SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === "production" ? null : "dev-only-secret");
if (!SECRET) throw new Error("JWT_SECRET must be set in production");
const __dirname = path.dirname(fileURLToPath(import.meta.url));

client.collectDefaultMetrics();
const httpDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration",
  labelNames: ["method", "route", "status"],
});

export const app = express();
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  const end = httpDuration.startTimer();
  res.on("finish", () => {
    end({
      method: req.method,
      route: req.route?.path || "other",
      status: res.statusCode,
    });
  });
  next();
});

app.use(express.static(path.join(__dirname, "..", "public")));

const bad = (res, parsed) =>
  res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join(", ") });

const sign = (u) =>
  jwt.sign({ id: u.id, email: u.email, name: u.name, role: u.role }, SECRET, {
    expiresIn: "8h",
  });

function auth(req, res, next) {
  const h = req.headers.authorization || "";
  try {
    req.user = jwt.verify(h.startsWith("Bearer ") ? h.slice(7) : "", SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
}

const canEdit = (user, task) => user.role === "admin" || task.createdBy === user.id;

app.get("/health", (req, res) => res.json({ status: "healthy" }));
app.get("/ready", (req, res) => res.json({ status: "ready" }));
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", client.register.contentType);
  res.end(await client.register.metrics());
});

const registerSchema = z.object({
  name: z.string().min(1).max(50),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

app.post("/api/auth/register", async (req, res) => {
  const p = registerSchema.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const email = p.data.email.toLowerCase();
  const { users } = store.db;
  if (users.some((u) => u.email === email))
    return res.status(409).json({ error: "Email already registered" });
  const user = {
    id: store.nextId(),
    name: p.data.name,
    email,
    passwordHash: await bcrypt.hash(p.data.password, 10),
    role: users.length === 0 ? "admin" : "member",
  };
  users.push(user);
  store.save();
  res.status(201).json({
    token: sign(user),
    user: { id: user.id, name: user.name, role: user.role },
  });
});

app.post("/api/auth/login", async (req, res) => {
  const p = z
    .object({ email: z.string().email(), password: z.string().min(1) })
    .safeParse(req.body);
  if (!p.success) return bad(res, p);
  const user = store.db.users.find((u) => u.email === p.data.email.toLowerCase());
  if (!user || !(await bcrypt.compare(p.data.password, user.passwordHash)))
    return res.status(401).json({ error: "Invalid email or password" });
  res.json({
    token: sign(user),
    user: { id: user.id, name: user.name, role: user.role },
  });
});

const taskSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  dueDate: z.string().optional(),
});

app.get("/api/tasks", auth, (req, res) => {
  const { status } = req.query;
  res.json(store.db.tasks.filter((t) => !status || t.status === status));
});

app.post("/api/tasks", auth, (req, res) => {
  const p = taskSchema.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const task = {
    id: store.nextId(),
    ...p.data,
    createdBy: req.user.id,
    createdByName: req.user.name,
    createdAt: new Date().toISOString(),
  };
  store.db.tasks.push(task);
  store.save();
  res.status(201).json(task);
});

app.patch("/api/tasks/:id", auth, (req, res) => {
  const task = store.db.tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: "Task not found" });
  if (!canEdit(req.user, task)) return res.status(403).json({ error: "Forbidden" });
  const p = taskSchema.partial().safeParse(req.body);
  if (!p.success) return bad(res, p);
  Object.assign(task, p.data);
  store.save();
  res.json(task);
});

app.delete("/api/tasks/:id", auth, (req, res) => {
  const i = store.db.tasks.findIndex((t) => t.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: "Task not found" });
  if (!canEdit(req.user, store.db.tasks[i]))
    return res.status(403).json({ error: "Forbidden" });
  store.db.tasks.splice(i, 1);
  store.save();
  res.status(204).end();
});

app.get("/api/stats", auth, (req, res) => {
  const tasks = store.db.tasks;
  res.json({
    total: tasks.length,
    todo: tasks.filter((t) => t.status === "todo").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    done: tasks.filter((t) => t.status === "done").length,
  });
});