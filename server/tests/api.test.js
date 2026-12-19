import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";

test("GET / reports the API is running", async () => {
  const res = await request(app).get("/");
  assert.equal(res.status, 200);
  assert.equal(res.body.message, "API is running");
});

test("register rejects missing fields", async () => {
  const res = await request(app).post("/api/auth/register").send({});
  assert.equal(res.status, 400);
});

test("register rejects an invalid email", async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "A", email: "not-an-email", password: "123456" });
  assert.equal(res.status, 400);
});

test("register rejects a short password", async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "A", email: "a@b.com", password: "123" });
  assert.equal(res.status, 400);
});

test("login rejects an object instead of an email (NoSQL injection)", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: { $gt: "" }, password: { $gt: "" } });
  assert.equal(res.status, 400);
});

test("boards route needs a token", async () => {
  const res = await request(app).get("/api/boards");
  assert.equal(res.status, 401);
});

test("boards route rejects a fake token", async () => {
  const res = await request(app)
    .get("/api/boards")
    .set("Authorization", "Bearer abc.def.ghi");
  assert.equal(res.status, 401);
});

test("cards route needs a token", async () => {
  const res = await request(app).post("/api/cards").send({ title: "x" });
  assert.equal(res.status, 401);
});

test("malformed JSON returns 400", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send("{bad json");
  assert.equal(res.status, 400);
});

test("unknown route returns 404 JSON", async () => {
  const res = await request(app).get("/api/does-not-exist");
  assert.equal(res.status, 404);
  assert.ok(res.body.message);
});