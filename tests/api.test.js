import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
const { app } = await import("../src/app.js");

test("health endpoint works", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "healthy");
});

test("tasks require authentication", async () => {
  const res = await request(app).get("/api/tasks");
  assert.equal(res.status, 401);
});

test("register, create task and read stats", async () => {
  const reg = await request(app)
    .post("/api/auth/register")
    .send({ name: "Admin", email: "a@test.com", password: "password123" });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.role, "admin");
  const auth = { Authorization: `Bearer ${reg.body.token}` };

  const task = await request(app).post("/api/tasks").set(auth).send({ title: "First task" });
  assert.equal(task.status, 201);

  const stats = await request(app).get("/api/stats").set(auth);
  assert.equal(stats.body.total, 1);
});

test("rejects short passwords", async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "B", email: "b@test.com", password: "123" });
  assert.equal(res.status, 400);
});